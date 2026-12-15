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
5. **Superadministrador inicial.** En *Environment* define `SUPERADMIN_USUARIO`, `SUPERADMIN_EMAIL`, `SUPERADMIN_NOMBRE` y `SUPERADMIN_PASSWORD` (8–72 caracteres con letras y números; sin correos `@mayzer.test`). Al arrancar, el `backend` carga los catálogos (roles, estados, planes, ciudades) si la base es nueva y crea esa cuenta con rol **SUPERVISOR** (el rol de máximo alcance; no existe un rol «SUPER_ADMIN» aparte). Es **idempotente**: si ya existe un SUPERVISOR no crea ni modifica nada, aunque cambies las variables. Revisa los logs del `backend`: verás `[init] Superadministrador (SUPERVISOR) «…» creado`.
6. Entra a `https://tu-dominio`, **cambia la contraseña** desde tu perfil, **borra `SUPERADMIN_PASSWORD` de *Environment*** (ya no se usa) y crea los administradores de cada sede.
7. Verifica `https://tu-dominio/api/health` (debe mostrar la versión 2.1.1.0).

> Alternativa manual (equivale a los pasos anteriores): en la terminal del `backend`, `node src/scripts/db_init.js --solo-seed --sin-demo` (catálogos) y `SUP_USUARIO=… SUP_EMAIL=… SUP_NOMBRE="…" SUP_PASSWORD='…' node src/scripts/crear_supervisor.js`. También sirve para crear **otros** SUPERVISORES más adelante.

## Persistencia de datos (volúmenes)
Los datos viven en **volúmenes con nombre** de Docker, no dentro de los contenedores:

| Volumen | Contenido | Se conserva al reiniciar / actualizar / redesplegar |
|---|---|---|
| `mayzer_db_data` | Base de datos MySQL (`/var/lib/mysql`) | Sí |
| `mayzer_uploads` | Documentos PDF de los aspirantes | Sí |
| `mayzer_backups` | Respaldos cifrados | Sí |

- **No eliminan los datos:** *Redeploy*, *Restart*, *Stop*, cambiar de versión o de rama, reconstruir las imágenes.
- **Sí los eliminan:** `docker compose down -v`, `docker volume rm`/`prune`, o borrar la aplicación en Dokploy marcando «eliminar volúmenes».
- **No renombres** las claves de los volúmenes en `docker-compose.yml` **ni el nombre de la aplicación** en Dokploy: Docker antepone el nombre del proyecto al del volumen, y un nombre distinto crea un volumen **nuevo y vacío** (tus datos seguirían en el anterior, pero la aplicación «parecería» vacía). Si pasa, **no borres nada** y ejecuta `bash scripts/verificar_volumenes.sh` (solo lectura) para ver qué volumen tiene los datos.
- `schema.sql` solo se ejecuta cuando `mayzer_db_data` está **vacío**; con datos existentes MySQL lo ignora. Las variables `DB_ROOT_PASSWORD` y `DB_PASSWORD` solo se aplican **al crear** la base: cambiarlas después no cambia las contraseñas de MySQL ya guardadas en el volumen (hay que usar `ALTER USER`), y el backend dejaría de conectarse.
- MySQL se apaga con 60 s de gracia para cerrar limpio en cada redespliegue.
- Aun así, los volúmenes están en **un solo servidor**: copia los respaldos (`.tar.gz.enc`) fuera de él o activa los backups de volúmenes de Dokploy.

## Inicialización automática al arrancar
El `backend` ejecuta `src/scripts/arranque.js`: primero la inicialización y luego la aplicación. **Nunca borra ni sobrescribe datos** y un fallo no impide que la aplicación arranque. En cada arranque, solo si hace falta:
1. Espera a MySQL y toma un cerrojo (varias réplicas a la vez no chocan).
2. Comprueba que exista el esquema y avisa si faltan migraciones (las aplica solo con `MAYZER_AUTOMIGRAR=true`; haz respaldo antes).
3. Carga los catálogos **solo si la base es nueva** (faltan los roles). Una base con información no se vuelve a sembrar.
4. Crea el superadministrador **solo si no existe ningún SUPERVISOR**; nunca cambia el usuario ni la contraseña de uno existente. Si el usuario o correo pedido ya pertenecen a otro rol, no lo modifica y lo avisa.
Variables: `SUPERADMIN_*`, `MAYZER_AUTOMIGRAR` (por defecto `false`), `MAYZER_SALTAR_INIT=true` (omite todo). También se puede ejecutar a mano: `npm run db:inicializar`.

## Actualizar una instalación existente (1.0.0.0 o 2.0.x) a 2.1.x (sin perder datos)
El volumen de MySQL ya existe, por lo que `schema.sql` **no** se vuelve a ejecutar: la base se migra con scripts aditivos e idempotentes. `npm run db:migrar` aplica, en orden, solo los que falten (1.0.0.0 → 2.0.0 → 2.1.0; desde 2.0.x solo aplica la 2.1.0).
1. **Respaldo.** Desde la ventana «Respaldos» del SUPERVISOR (o `backup.sh`) y, además, un volcado SQL: `docker exec <contenedor-mysql> mysqldump --single-transaction --routines --triggers -u root -p mayzer_db > respaldo_antes_2.0.0.sql`. Guarda copia fuera del servidor y prueba la restauración.
2. **Variables.** No cambian las obligatorias. Opcionales: `CONTACTO_LIMITE_HORA` (por defecto 8 solicitudes de contacto comercial por hora y por IP) y `REPORTES_LIMITE_HORA` (por defecto 10 reportes de problemas por hora y por usuario).
3. **Redespliega** (rama/ZIP 2.1.1.0). El backend arranca con el esquema anterior hasta migrar: haz el paso 4 de inmediato (mejor en ventana corta de mantenimiento).
4. **Migra** en la terminal del contenedor del backend: `npm run db:migrar -- --verificar` y luego `npm run db:migrar`. Ejecútalo de nuevo si quieres confirmar que no queda nada pendiente.
5. **Verifica:** `https://tu-dominio/api/health` (versión 2.1.1.0), inicia sesión como SUPERVISOR, revisa «Planes y paquetes» (los 5 planes quedaron en el catálogo con sus precios), «Compañías» y confirma que los datos anteriores siguen ahí. Las solicitudes que eran «Grupo SENA» ahora figuran como «Institución» (se convirtieron, no se perdieron).
6. **Reagrupa** las cuentas por cliente («Administradores» → «Compañía») y crea los gerentes («Compañías» → «Crear gerente») cuando corresponda.
Reversa: restaura el respaldo y redespliega la versión anterior.

## Importante
- **Guarda `ENCRYPTION_KEY` y `BACKUP_PASSPHRASE` fuera del servidor.** Sin la primera no se descifran los datos de aspirantes; sin la segunda no se abren los respaldos. No cambies `ENCRYPTION_KEY` una vez hay datos.
- MySQL solo ejecuta `schema.sql` con el volumen `mayzer_db_data` **vacío**. Si algo salió mal en el **primer** arranque (todavía sin datos que conservar), puedes borrar ese volumen y redesplegar; con datos reales **nunca** lo hagas sin un respaldo verificado (ver «Persistencia de datos»).
- Los respaldos (`mayzer_backups`) viven en el mismo servidor. Copia los archivos `.tar.gz.enc` a otro lugar (o usa los backups de volúmenes de Dokploy hacia S3).
- Mantén `NODE_ENV=production`. En producción el backend rechaza la clave de demostración y las cuentas `@mayzer.test`, y marca las cookies como `secure` (requieren HTTPS).

## Problemas frecuentes
| Síntoma | Causa probable |
|---|---|
| `Define DB_PASSWORD…` al desplegar | Falta una variable en *Environment*. |
| 502/504 en el dominio | El dominio no apunta al servicio `frontend` puerto `80`, o el `backend` no arrancó (revisa sus logs). |
| El login no se mantiene | Se accede por HTTP o `FRONTEND_URL` no coincide con el dominio real. |
| El backend se niega a arrancar | Clave de demostración o cuentas `@mayzer.test` en producción. |
| La aplicación aparece «vacía» tras un redeploy | Se renombró la aplicación/proyecto y Docker creó volúmenes nuevos. No borres nada: `bash scripts/verificar_volumenes.sh` (solo lectura). |
| `Access denied for user 'mayzer_user'` tras cambiar `DB_PASSWORD` | Esa variable solo rige al crear la base; la contraseña guardada en el volumen no cambió. Restituye el valor anterior o usa `ALTER USER`. |
| `[init] ⚠️ No hay ningún SUPERVISOR…` en los logs | No definiste `SUPERADMIN_*` (o son inválidas: el log dice cuál). Defínelas y reinicia el `backend`, o usa `crear_supervisor.js`. |
| `host not found in upstream "backend"` | Falta *Isolated Deployment* o el servicio `backend` no está en el mismo compose. |
