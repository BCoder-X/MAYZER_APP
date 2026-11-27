#!/usr/bin/env bash
# Genera la suma SHA-256 y la firma separada (GPG) de la entrega, con TU clave privada.
# La clave privada NUNCA se sube al repositorio ni se comparte. Ejecútalo en tu equipo.
# Uso: bash scripts/firmar_entrega.sh MAYZER_version_final_de_lanzamiento.zip [ID_DE_TU_CLAVE_GPG]
set -euo pipefail
zip="${1:?Indica el archivo ZIP}"
clave="${2:-}"
sha256sum "$zip" > "$zip.sha256"
echo "Creado $zip.sha256"
if command -v gpg >/dev/null; then
  if [ -n "$clave" ]; then gpg --armor --detach-sign --local-user "$clave" "$zip"
  else gpg --armor --detach-sign "$zip"; fi
  echo "Creada firma $zip.asc"
else
  echo "gpg no está instalado: solo se creó la suma SHA-256 (sin firma)."
fi
