#!/usr/bin/env bash
# Verifica (SOLO LECTURA) que los volúmenes de datos de MAYZER existen y tienen contenido.
# Úsalo en el servidor (SSH) después de un redeploy, o si la base «parece» vacía tras un cambio de nombre de proyecto.
#   bash scripts/verificar_volumenes.sh
# No borra, crea ni modifica nada.
set -u
if ! command -v docker >/dev/null 2>&1; then echo "ERROR: docker no está disponible en esta máquina."; exit 2; fi

estado=0
for v in mayzer_db_data mayzer_uploads mayzer_backups; do
  mapfile -t encontrados < <(docker volume ls -q | grep -E "(^|_)${v}$" || true)
  echo "── ${v}"
  if [ "${#encontrados[@]}" -eq 0 ]; then
    echo "   ✘ No existe ningún volumen con ese nombre (¿aún no se ha desplegado, o se eliminaron los volúmenes?)."
    estado=1; continue
  fi
  for vol in "${encontrados[@]}"; do
    tam=$(docker run --rm -v "${vol}:/datos:ro" alpine sh -c 'du -sh /datos 2>/dev/null | cut -f1' 2>/dev/null || echo "?")
    uso=$(docker ps -a --filter "volume=${vol}" --format '{{.Names}}' | paste -sd, - )
    echo "   • ${vol}  (tamaño: ${tam}; contenedores que lo usan: ${uso:-ninguno})"
  done
  if [ "${#encontrados[@]}" -gt 1 ]; then
    echo "   ⚠ Hay VARIOS volúmenes con este nombre (suele pasar al renombrar la aplicación/proyecto en Dokploy)."
    echo "     La aplicación usa el del proyecto actual; si ese está vacío y otro tiene datos, NO los borres:"
    echo "     restaura copiando los datos o vuelve al nombre de proyecto anterior. Pide ayuda antes de eliminar nada."
    estado=1
  fi
done
echo
echo "Recordatorio: «docker compose down -v», «docker volume prune» y borrar la app con «eliminar volúmenes» SÍ destruyen los datos."
exit $estado
