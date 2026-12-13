# Desplegar MAYZER con Dokploy

Stack: `db` (MySQL 8.4) · `backend` (Node 22) · `backup` (respaldos cifrados) · `frontend` (nginx + SPA, proxy a `/api`).
Dokploy (Traefik) publica solo el `frontend`; la base y la API quedan en la red interna.

## Qué cambia respecto al compose de demostración
| Cambio | Motivo |
|---|---|
| `frontend` usa `expose: 80` en vez de `ports: 80:80` | Traefik ya ocupa 80/443 en el servidor; el dominio se asigna en la pestaña *Domains*. |
| `TRUST_PROXY: 2` | Hay dos proxies (Traefik → nginx). Con `1`, todos los usuarios compartirían IP y los límites de intentos de login los bloquearían juntos. |
| Sin `container_name` | Dokploy gestiona los nombres; evita colisiones entre despliegues. |
| Sin `seed.sql` en la inicialización de MySQL | Producción: solo `schema.sql`; los catálogos se cargan con el paso 5, sin cuentas ni datos de demostración. |
| HSTS activo en `frontend/security-headers.conf` | El sitio se sirve siempre por HTTPS. |
| `.dockerignore` en `backend/` y `frontend/` | Builds más rápidos y sin archivos sensibles en la imagen. |
| `backend/src/scripts/crear_supervisor.js` (`npm run db:supervisor`) | El proyecto no traía forma de crear la primera cuenta real. |

## Requisitos
- Servidor con Dokploy instalado y un dominio con registro **A** apuntando a su IP.
- El proyecto en un repositorio Git (GitHub privado, por ejemplo) con `docker-compose.yml` en la raíz. **Usa Git, no «Raw»**: el compose monta `./database`.

## Pasos
1. **Project → Create Service → Compose.** Source: Git, tu repo y rama; *Compose Path* `./docker-compose.yml`; tipo *Docker Compose*.
2. En **Advanced**, activa **Isolated Deployment** (evita que `backend` y `db` se mezclen con servicios de otros proyectos en la red compartida de Dokploy).
3. Pestaña **Environment**: pega las variables de `.env.docker.example` con tus valores. Genera los secretos con `openssl rand -base64 48`.
4. Pestaña **Domains**: servicio `frontend`, puerto `80`, tu host, HTTPS activado, certificado *Let's Encrypt*. Pulsa **Deploy**.
5. **Catálogos (solo la primera vez).** Abre una terminal en el contenedor `backend` (Dokploy, o por SSH: `docker exec -it <contenedor_backend> sh`) y ejecuta:
   ```bash
   node src/scripts/db_init.js --solo-seed --sin-demo
   ```
   Es idempotente: se puede repetir sin duplicar datos.
6. **Primer SUPERVISOR.** En la misma terminal:
   ```bash
   SUP_USUARIO=supervisor SUP_EMAIL=correo@tudominio.com SUP_NOMBRE="Nombre Apellido" \
   SUP_PASSWORD='UnaClave-Fuerte-2026' node src/scripts/crear_supervisor.js
   ```
   Política de clave: 8–72 caracteres con al menos una letra y un número. Después entra a `https://tu-dominio`, cambia la clave desde el perfil y crea los administradores de cada sede.
7. Verifica `https://tu-dominio/api/health` (debe mostrar la versión 2.1.0.0).

## Actualizar una instalación existente (1.0.0.0 o 2.0.x) a 2.1.0.0 (sin perder datos)
El volumen de MySQL ya existe, por lo que `schema.sql` **no** se vuelve a ejecutar: la base se migra con scripts aditivos e idempotentes. `npm run db:migrar` aplica, en orden, solo los que falten (1.0.0.0 → 2.0.0 → 2.1.0; desde 2.0.x solo aplica la 2.1.0).
1. **Respaldo.** Desde la ventana «Respaldos» del SUPERVISOR (o `backup.sh`) y, además, un volcado SQL: `docker exec <contenedor-mysql> mysqldump --single-transaction --routines --triggers -u root -p mayzer_db > respaldo_antes_2.0.0.sql`. Guarda copia fuera del servidor y prueba la restauración.
2. **Variables.** No cambian las obligatorias. Opcionales: `CONTACTO_LIMITE_HORA` (por defecto 8 solicitudes de contacto comercial por hora y por IP) y `REPORTES_LIMITE_HORA` (por defecto 10 reportes de problemas por hora y por usuario).
3. **Redespliega** (rama/ZIP 2.1.0.0). El backend arranca con el esquema anterior hasta migrar: haz el paso 4 de inmediato (mejor en ventana corta de mantenimiento).
4. **Migra** en la terminal del contenedor del backend: `npm run db:migrar -- --verificar` y luego `npm run db:migrar`. Ejecútalo de nuevo si quieres confirmar que no queda nada pendiente.
5. **Verifica:** `https://tu-dominio/api/health` (versión 2.1.0.0), inicia sesión como SUPERVISOR, revisa «Planes y paquetes» (los 5 planes quedaron en el catálogo con sus precios), «Compañías» y confirma que los datos anteriores siguen ahí. Las solicitudes que eran «Grupo SENA» ahora figuran como «Institución» (se convirtieron, no se perdieron).
6. **Reagrupa** las cuentas por cliente («Administradores» → «Compañía») y crea los gerentes («Compañías» → «Crear gerente») cuando corresponda.
Reversa: restaura el respaldo y redespliega la versión anterior.

## Importante
- **Guarda `ENCRYPTION_KEY` y `BACKUP_PASSPHRASE` fuera del servidor.** Sin la primera no se descifran los datos de aspirantes; sin la segunda no se abren los respaldos. No cambies `ENCRYPTION_KEY` una vez hay datos.
- MySQL solo ejecuta `schema.sql` con el volumen `mayzer_db_data` **vacío**. Si algo salió mal en el primer arranque, borra ese volumen (se pierden los datos) y redespliega.
- Los respaldos (`mayzer_backups`) viven en el mismo servidor. Copia los archivos `.tar.gz.enc` a otro lugar (o usa los backups de volúmenes de Dokploy hacia S3).
- Mantén `NODE_ENV=production`. En producción el backend rechaza la clave de demostración y las cuentas `@mayzer.test`, y marca las cookies como `secure` (requieren HTTPS).

## Problemas frecuentes
| Síntoma | Causa probable |
|---|---|
| `Define DB_PASSWORD…` al desplegar | Falta una variable en *Environment*. |
| 502/504 en el dominio | El dominio no apunta al servicio `frontend` puerto `80`, o el `backend` no arrancó (revisa sus logs). |
| El login no se mantiene | Se accede por HTTP o `FRONTEND_URL` no coincide con el dominio real. |
| El backend se niega a arrancar | Clave de demostración o cuentas `@mayzer.test` en producción. |
| `host not found in upstream "backend"` | Falta *Isolated Deployment* o el servicio `backend` no está en el mismo compose. |
