#!/bin/bash
# ══════════════════════════════════════════════════════════════════════════════
#  MAYZER — servicio de respaldos
#
#  Qué hace:
#   · Un respaldo automático al día (a BACKUP_HORA) y uno inicial si no hay ninguno.
#   · Respaldos manuales: el backend deja un archivo en $DIR/solicitudes/ cuando el
#     Supervisor pulsa «Respaldar ahora».
#   · Cada respaldo = base de datos (mysqldump) + documentos subidos, en un .tar.gz,
#     cifrado con AES-256 si hay BACKUP_PASSPHRASE.
#   · VERIFICA cada respaldo: lo abre, comprueba que el volcado esté completo y lo
#     restaura en una base temporal para confirmar que realmente sirve.
#   · Conserva BACKUP_RETENCION_DIAS días, pero nunca menos de BACKUP_MINIMO respaldos buenos.
#   · Escribe un latido en $DIR/estado.json: si se detiene, la ventana de respaldos avisa.
#
#  Variables: ver docker-compose.yml y .env.docker.example. La contraseña de MySQL
#  llega en MYSQL_PWD (la leen mysql y mysqldump por sí solos; no va en la línea de comandos).
# ══════════════════════════════════════════════════════════════════════════════
set -uo pipefail

DIR="${BACKUP_DIR:-/backups}"
DOCS="${UPLOADS_DIR:-/uploads}"
DB_HOST="${DB_HOST:-db}"
DB_NAME="${DB_NAME:-mayzer_db}"
DB_USER="${DB_USER:-root}"
HORA="${BACKUP_HORA:-02:00}"
RETENCION="${BACKUP_RETENCION_DIAS:-14}"
MINIMO="${BACKUP_MINIMO:-3}"
SONDEO=10
VERIF_DB="mayzer_verificacion_tmp"
TRABAJO="$DIR/.trabajo"
TAREA="$TRABAJO/tarea"

log() { echo "[backup $(date '+%F %T')] $*"; }
die() { log "ERROR: $*"; exit 1; }

# ── Validación de la configuración ───────────────────────────────────────────
[ -n "${MYSQL_PWD:-}" ] || die "Falta la contraseña de MySQL (MYSQL_PWD)."
[[ "$HORA" =~ ^([01][0-9]|2[0-3]):[0-5][0-9]$ ]] || die "BACKUP_HORA inválida («$HORA»). Usa HH:MM, p. ej. 02:00."
[[ "$RETENCION" =~ ^[0-9]+$ && "$MINIMO" =~ ^[0-9]+$ ]] || die "BACKUP_RETENCION_DIAS y BACKUP_MINIMO deben ser números enteros."
CIFRADO=false
if [ -n "${BACKUP_PASSPHRASE:-}" ]; then
  CIFRADO=true
  export BACKUP_PASSPHRASE
else
  log "ADVERTENCIA: sin BACKUP_PASSPHRASE los respaldos NO se cifran (contienen datos personales y de salud)."
fi

# ── Utilidades ───────────────────────────────────────────────────────────────
# Escritura atómica: el backend nunca debe leer un JSON a medias.
escribir() { local destino="$1" tmp="$1.tmp.$$"; cat > "$tmp" && chmod 644 "$tmp" && mv -f "$tmp" "$destino"; }
# Texto seguro para JSON (sin comillas, barras ni saltos de línea) y de largo acotado.
limpiar() { printf '%s' "$1" | tr '\n\r\t' '   ' | tr -d '\000-\037"\\' | cut -c1-200; }
sql() { mysql -h "$DB_HOST" -u "$DB_USER" -N -B "$@"; }

escribir_estado() {
  local tarea ocupado=false
  tarea="$(cat "$TAREA" 2>/dev/null || true)"
  [ -n "$tarea" ] && ocupado=true
  printf '{"latido":"%s","ocupado":%s,"tarea":"%s","hora":"%s","retencion_dias":%s,"minimo_conservar":%s,"cifrado":%s}\n' \
    "$(date -u +%FT%TZ)" "$ocupado" "$(limpiar "$tarea")" "$HORA" "$RETENCION" "$MINIMO" "$CIFRADO" | escribir "$DIR/estado.json"
}

# Descifra (si hace falta) y entrega el .tar.gz por stdout.
abrir() { if [ "$CIFRADO" = true ]; then openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_PASSPHRASE -in "$1"; else cat "$1"; fi; }

limpiar_verificacion() { sql -e "DROP DATABASE IF EXISTS \`$VERIF_DB\`" >/dev/null 2>&1 || true; }

# ── Un respaldo completo ─────────────────────────────────────────────────────
# Devuelve 0 solo si el respaldo quedó creado Y verificado.
hacer_respaldo() {
  local origen="$1" por="${2:-0}"
  local id inicio w archivo final err="" verificado=false verificacion="" tablas=0 filas=0 docs=0 tam=0 sha=""
  id="$(date -u +%Y%m%d_%H%M%S)"
  inicio="$(date +%s)"
  w="$TRABAJO/$id"
  rm -rf "$w"; mkdir -p "$w/paquete"
  log "Respaldo $id ($origen): iniciando…"

  # 1) Base de datos (instantánea consistente, sin bloquear la aplicación).
  echo "Copiando la base de datos" > "$TAREA"
  if ! timeout 3600 mysqldump -h "$DB_HOST" -u "$DB_USER" --single-transaction --routines --triggers --events \
        --hex-blob --default-character-set=utf8mb4 --set-gtid-purged=OFF "$DB_NAME" \
        > "$w/paquete/base_de_datos.sql" 2> "$w/dump.err"; then
    err="mysqldump falló: $(tail -n 1 "$w/dump.err")"
  fi

  # 2) Empaquetar volcado + documentos subidos (sin seguir enlaces simbólicos: tar NO usa -h).
  if [ -z "$err" ]; then
    echo "Empaquetando" > "$TAREA"
    cat > "$w/paquete/LEEME.txt" <<TXT
Respaldo MAYZER $id (origen: $origen)
Contenido: base_de_datos.sql (volcado completo de $DB_NAME) y uploads/ (archivos subidos; misma estructura que /app/uploads del backend).
Restaurar: ver database/README.md → «Restaurar un respaldo».
TXT
    # Los documentos se añaden desde su carpeta real con el nombre «uploads/». Los enlaces simbólicos que
    # hubiera dentro NO se siguen (se guardan como enlaces), para que un enlace plantado no filtre archivos
    # del contenedor al respaldo (riesgo residual R-2 del informe de seguridad).
    docs=0
    partes=(-C "$w/paquete" base_de_datos.sql LEEME.txt)
    if [ -d "$DOCS" ]; then
      docs="$(find "$DOCS" -type f 2>/dev/null | wc -l)"
      partes+=(--transform='s,^\.,uploads,' -C "$DOCS" .)
    fi
    tar -czf "$w/paquete.tar.gz" "${partes[@]}" 2> "$w/tar.err"
    # tar sale con 1 si un documento cambió mientras se leía: es normal en un sistema en uso.
    [ $? -le 1 ] || err="tar falló: $(tail -n 1 "$w/tar.err")"
  fi

  # 3) Cifrar y publicar el archivo.
  if [ -z "$err" ]; then
    if [ "$CIFRADO" = true ]; then
      archivo="mayzer_$id.tar.gz.enc"
      openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:BACKUP_PASSPHRASE \
        -in "$w/paquete.tar.gz" -out "$w/$archivo" 2> "$w/openssl.err" || err="No se pudo cifrar: $(tail -n 1 "$w/openssl.err")"
    else
      archivo="mayzer_$id.tar.gz"; mv "$w/paquete.tar.gz" "$w/$archivo"
    fi
  fi
  if [ -z "$err" ]; then
    chmod 644 "$w/$archivo"
    mv -f "$w/$archivo" "$DIR/$archivo"
    final="$DIR/$archivo"
    tam="$(stat -c %s "$final")"
    sha="$(sha256sum "$final" | cut -d' ' -f1)"
  fi

  # 4) Verificación: lo que se guardó tiene que poder abrirse y restaurarse.
  if [ -z "$err" ]; then
    echo "Verificando el respaldo" > "$TAREA"
    limpiar_verificacion
    local falla=""
    if ! abrir "$final" 2>"$w/abrir.err" | tar -tzf - > "$w/lista.txt" 2>>"$w/abrir.err"; then
      falla="no se pudo abrir el archivo (¿clave de cifrado distinta o archivo dañado?)"
    elif ! grep -qx './base_de_datos.sql' "$w/lista.txt"; then
      falla="el archivo no contiene base_de_datos.sql"
    elif ! abrir "$final" 2>/dev/null | tar -xzOf - ./base_de_datos.sql > "$w/verif.sql" 2>/dev/null; then
      falla="no se pudo extraer el volcado"
    elif ! tail -n 1 "$w/verif.sql" | grep -q 'Dump completed'; then
      falla="el volcado está incompleto"
    elif ! sql -e "CREATE DATABASE \`$VERIF_DB\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci" 2>"$w/verif.err"; then
      falla="no se pudo crear la base de prueba: $(tail -n 1 "$w/verif.err")"
    elif ! mysql -h "$DB_HOST" -u "$DB_USER" "$VERIF_DB" < "$w/verif.sql" 2>"$w/verif.err"; then
      falla="la restauración de prueba falló: $(tail -n 1 "$w/verif.err")"
    else
      local t esperadas
      tablas="$(sql -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$VERIF_DB' AND table_type='BASE TABLE'")"
      esperadas="$(sql -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$DB_NAME' AND table_type='BASE TABLE'")"
      if [ "$tablas" != "$esperadas" ]; then
        falla="la copia restaurada tiene $tablas tablas y la base original $esperadas"
      else
        filas="$(for t in $(sql -e "SELECT table_name FROM information_schema.tables WHERE table_schema='$VERIF_DB' AND table_type='BASE TABLE'"); do
                   sql -e "SELECT COUNT(*) FROM \`$VERIF_DB\`.\`$t\`"; done | awk '{s+=$1} END {print s+0}')"
      fi
    fi
    limpiar_verificacion
    if [ -n "$falla" ]; then verificacion="Falló la verificación: $falla"; log "$verificacion"
    else verificado=true; verificacion="Archivo íntegro y restauración de prueba correcta ($tablas tablas, $filas filas)"; fi
  fi

  # 5) Metadatos (se escriben al final: el backend nunca lista un respaldo a medias).
  local estado=ok
  [ -n "$err" ] && { estado=error; log "$err"; }
  printf '{"id":"%s","creado":"%s","origen":"%s","solicitado_por":%s,"estado":"%s","verificado":%s,"verificacion":"%s","archivo":"%s","tam_bytes":%s,"sha256":"%s","tablas":%s,"filas":%s,"documentos":%s,"cifrado":%s,"duracion_seg":%s,"error":%s}\n' \
    "$id" "$(date -u +%FT%TZ)" "$origen" "${por:-0}" "$estado" "$verificado" "$(limpiar "$verificacion")" \
    "${archivo:-}" "${tam:-0}" "$sha" "${tablas:-0}" "${filas:-0}" "${docs:-0}" "$CIFRADO" "$(( $(date +%s) - inicio ))" \
    "$([ -n "$err" ] && echo "\"$(limpiar "$err")\"" || echo null)" | escribir "$DIR/mayzer_$id.json"

  rm -rf "$w"
  : > "$TAREA"
  if [ "$estado" = ok ] && [ "$verificado" = true ]; then
    log "Respaldo $id listo y verificado ($tam bytes)."
    aplicar_retencion
    return 0
  fi
  return 1
}

# Borra lo viejo, pero nunca deja menos de $MINIMO respaldos buenos (verificados).
aplicar_retencion() {
  local limite buenos=0 meta id bueno
  limite="$(date -u -d "$RETENCION days ago" +%Y%m%d_%H%M%S)"
  for meta in $(ls -1 "$DIR"/mayzer_*.json 2>/dev/null | sort -r); do
    id="$(basename "$meta" .json)"; id="${id#mayzer_}"
    bueno=false
    if grep -q '"estado":"ok"' "$meta" && grep -q '"verificado":true' "$meta"; then bueno=true; buenos=$((buenos + 1)); fi
    if [ "$id" \< "$limite" ] && { [ "$bueno" = false ] || [ "$buenos" -gt "$MINIMO" ]; }; then
      rm -f "$DIR/mayzer_$id.json" "$DIR/mayzer_$id.tar.gz" "$DIR/mayzer_$id.tar.gz.enc"
      log "Retención: eliminado el respaldo $id (más de $RETENCION días)."
    fi
  done
}

# ¿Toca el respaldo automático? Una vez al día, desde BACKUP_HORA; si falla, reintenta
# cada 30 min hasta 4 veces ese día.
programado_pendiente() {
  local hoy fecha="" n=0 prox=0
  hoy="$(date +%F)"
  [ "$(cat "$DIR/.auto_ok" 2>/dev/null)" = "$hoy" ] && return 1
  [[ "$(date +%H:%M)" < "$HORA" ]] && return 1
  [ -f "$DIR/.auto_fallos" ] && read -r fecha n prox < "$DIR/.auto_fallos"
  if [ "$fecha" = "$hoy" ]; then
    [ "${n:-0}" -ge 4 ] && return 1
    [ "$(date +%s)" -lt "${prox:-0}" ] && return 1
  fi
  return 0
}

registrar_auto() {   # $1 = 0 si salió bien
  local hoy fecha="" n=0 prox=0
  hoy="$(date +%F)"
  if [ "$1" -eq 0 ]; then echo "$hoy" > "$DIR/.auto_ok"; rm -f "$DIR/.auto_fallos"; return; fi
  [ -f "$DIR/.auto_fallos" ] && read -r fecha n prox < "$DIR/.auto_fallos"
  [ "$fecha" = "$hoy" ] || n=0
  echo "$hoy $((n + 1)) $(( $(date +%s) + 1800 ))" > "$DIR/.auto_fallos"
}

# ── Arranque ─────────────────────────────────────────────────────────────────
mkdir -p "$DIR/solicitudes" "$TRABAJO"
chmod 755 "$DIR"
chmod 1777 "$DIR/solicitudes"     # el backend (usuario no-root) deja solicitudes aquí
chmod 700 "$TRABAJO"
rm -rf "${TRABAJO:?}"/* "$DIR"/*.tmp.* "$DIR"/solicitudes/*.tmp 2>/dev/null
: > "$TAREA"

HILO_LATIDO=""
terminar() { log "Deteniendo el servicio…"; [ -n "$HILO_LATIDO" ] && kill "$HILO_LATIDO" 2>/dev/null; exit 0; }
trap terminar TERM INT

# El latido corre aparte para seguir vivo mientras un respaldo largo está en curso.
( while true; do escribir_estado; sleep 10; done ) &
HILO_LATIDO=$!

log "Servicio iniciado. Base: $DB_NAME@$DB_HOST · automático a las $HORA · conserva $RETENCION días (mín. $MINIMO) · cifrado: $CIFRADO"

for _ in $(seq 1 60); do mysqladmin -h "$DB_HOST" -u "$DB_USER" ping --silent 2>/dev/null && break; sleep 2; done
limpiar_verificacion

# Primer respaldo inmediato si aún no hay ninguno (para no esperar hasta la madrugada).
if ! ls "$DIR"/mayzer_*.json >/dev/null 2>&1; then hacer_respaldo inicial 0; fi

while true; do
  sol="$(ls -1 "$DIR"/solicitudes/*.solicitud 2>/dev/null | sort | head -n 1)"
  if [ -n "$sol" ]; then
    por="$(grep -m1 '^solicitado_por=' "$sol" | cut -d= -f2 | tr -cd '0-9')"
    rm -f "$DIR"/solicitudes/*.solicitud      # un respaldo cubre todas las solicitudes pendientes
    hacer_respaldo manual "${por:-0}"
  elif programado_pendiente; then
    hacer_respaldo automatico 0
    registrar_auto $?
  fi
  sleep "$SONDEO" & wait $!
done
