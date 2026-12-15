#!/usr/bin/env bash
# Ejecuta, en orden, TODAS las pruebas que necesitan base de datos y API:
#   1) unitarias  2) base de datos  3) integración (multisede, compañías/planes, perfil, correo)  4) seguridad / penetración
# Antes de cada suite de integración recrea la base de PRUEBAS desde schema.sql + seed.sql (así no se
# contaminan entre sí) y reinicia la API (los limitadores de intentos viven en memoria).
#
# ⚠ DESTRUCTIVO: elimina y recrea la base indicada en backend/.env (DB_NAME). Úsalo SOLO con una base de pruebas.
# Requisitos: backend/.env apuntando a una MySQL/MariaDB de pruebas con un usuario con permisos de administración.
#
#   cd backend && npm run test:integracion
set -u
cd "$(dirname "$0")/.."
set -a; . ./.env; set +a
PUERTO="${PORT:-3001}"; BASE="http://127.0.0.1:${PUERTO}"
LOG="$(mktemp -d)"; RES=0
echo "Base de pruebas: ${DB_NAME}  ·  API: ${BASE}  ·  registros en ${LOG}"

reiniciar_bd()  { npm run db:init -- --archivos-demo --recrear --confirmar="${DB_NAME}" >"$LOG/init.log" 2>&1 || { echo "No se pudo recrear la base (ver $LOG/init.log)"; exit 2; }; }
detener_api()   { [ -n "${API_PID:-}" ] && kill "$API_PID" 2>/dev/null && wait "$API_PID" 2>/dev/null; API_PID=""; }
iniciar_api()   {
  detener_api
  # TRUST_PROXY=1 como en Docker detrás de nginx: la suite de seguridad simula clientes con X-Forwarded-For.
  env TRUST_PROXY=1 "$@" node src/index.js >"$LOG/api.log" 2>&1 & API_PID=$!
  for _ in $(seq 1 40); do curl -fs "$BASE/api/health" >/dev/null 2>&1 && return 0; sleep 0.5; done
  echo "La API no arrancó (ver $LOG/api.log)"; exit 2
}
trap detener_api EXIT

correr() { # nombre comando...
  local nombre="$1"; shift
  if "$@" >"$LOG/$nombre.log" 2>&1; then echo "✔ $nombre  $(grep -hE 'correctas|# pass' "$LOG/$nombre.log" | tail -1)"
  else echo "✘ $nombre  (ver $LOG/$nombre.log)"; RES=1; fi
}

correr "unitarias"      npm test --silent
reiniciar_bd; correr "base_de_datos" npm run test:db --silent
reiniciar_bd; iniciar_api;                      correr "multisede"  node tests/integracion/multisede.test.js
reiniciar_bd; iniciar_api CONTACTO_LIMITE_HORA=25; correr "compania"   node tests/integracion/compania.test.js
reiniciar_bd; iniciar_api;                      correr "planes"     node tests/integracion/planes.test.js
correr "inicializacion" node tests/integracion/inicializacion.test.js   # usa bases temporales propias; no necesita la API
reiniciar_bd; iniciar_api;                      correr "perfil"     node tests/integracion/perfil.test.js
reiniciar_bd
iniciar_api MAIL_HOST=127.0.0.1 MAIL_PORT=2525 MAIL_USER=notificaciones@mayzer.test MAIL_PASS=x MAIL_RETRY_DELAY_MS=40 MAIL_MAX_INTENTOS=3
                                               correr "correo"     node tests/integracion/correo.test.js
reiniciar_bd; iniciar_api;                      correr "seguridad"  node tests/seguridad/seguridad.test.js
exit $RES
