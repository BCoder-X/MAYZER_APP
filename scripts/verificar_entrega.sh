#!/usr/bin/env bash
# Verifica una entrega de MAYZER: suma SHA-256 y (si existe) firma GPG.
# Uso: bash scripts/verificar_entrega.sh MAYZER_version_final_de_lanzamiento.zip
set -euo pipefail
zip="${1:?Indica el archivo ZIP}"
[ -f "$zip.sha256" ] || { echo "Falta $zip.sha256"; exit 1; }
sha256sum -c "$zip.sha256"
if [ -f "$zip.asc" ]; then
  gpg --verify "$zip.asc" "$zip" && echo "Firma GPG válida (comprueba que la huella sea la del autor)."
else
  echo "Aviso: no hay firma ($zip.asc). Solo se verificó la suma SHA-256."
fi
