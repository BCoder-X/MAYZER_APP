# Servicio de respaldos de MAYZER. Parte de la imagen oficial de MySQL para tener
# mysqldump/mysql de la MISMA versión que el servidor (no existe en el backend, que es Alpine).
FROM mysql:8.4
USER root
# NO se instala `coreutils`: la imagen base ya trae `coreutils-single` (mismos comandos) y microdnf aborta con
# «coreutils conflicts with coreutils-single». Solo se agrega lo que falta, y el build verifica que TODAS las
# herramientas que usa backup.sh existan: si falta alguna, falla aquí y no en el primer respaldo nocturno.
RUN microdnf install -y --setopt=install_weak_deps=0 tar gzip openssl findutils gawk grep \
 && microdnf clean all \
 && for c in tar gzip openssl find grep awk sha256sum stat date sort tail cut tr wc basename mkdir mv rm ls cat chmod mysql mysqldump; do \
      command -v "$c" >/dev/null 2>&1 || { echo "ERROR: falta '$c' en la imagen de respaldo" >&2; exit 1; }; \
    done
COPY backup.sh /backup.sh
RUN chmod 755 /backup.sh
# Sobrescribir ENTRYPOINT también anula el CMD ("mysqld") de la imagen base.
ENTRYPOINT ["/bin/bash", "/backup.sh"]
