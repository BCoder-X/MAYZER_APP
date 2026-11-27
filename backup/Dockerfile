# Servicio de respaldos de MAYZER. Parte de la imagen oficial de MySQL para tener
# mysqldump/mysql de la MISMA versión que el servidor (no existe en el backend, que es Alpine).
FROM mysql:8.4
USER root
RUN microdnf install -y tar gzip openssl findutils coreutils && microdnf clean all
COPY backup.sh /backup.sh
RUN chmod 755 /backup.sh
# Sobrescribir ENTRYPOINT también anula el CMD ("mysqld") de la imagen base.
ENTRYPOINT ["/bin/bash", "/backup.sh"]
