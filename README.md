# MAYZER — Gestión Integral de Cursos (SENA, multisede)

**Versión 2.1.1.0** (SaaS B2C + B2B con planes y paquetes editables; historial en `CHANGELOG.md`) · Autoría: Bryan David López Campos (alias de GitHub: [BCoder-X](https://github.com/BCoder-X)) · [`NOTAS_DE_VERSION.md`](NOTAS_DE_VERSION.md) · [`SECURITY.md`](SECURITY.md) · [`LICENSE`](LICENSE) · [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md) · Historial interno: [`docs/historial-interno/`](docs/historial-interno/)

Stack: Node.js 22 · Express 5 · MySQL 8.4 LTS (probado en MariaDB 10.11) · React 19 + Vite · nginx (producción).

## Roles
| Rol | Qué hace |
|---|---|
| `ADMIN` (administrador) | Gestiona solicitudes, aspirantes, grupos, cursos, instructores, eventos, lugares y reportes **de su sede**. |
| `INSTRUCTOR` | Ve sus grupos y eventos y descarga el ZIP de sus propios grupos. |
| `SUPERVISOR` | Solo crea/gestiona administradores (cada uno con su sede) y los respaldos. |

El formulario público (`/solicitud`) no requiere sesión: Ciudad → Sede → formulario → enviar. El login es solo usuario + contraseña.

## Instalar y ejecutar desde cero
```bash
# 1) Base de datos y API (MySQL en marcha; usuario con permiso de crear BD, tablas y triggers)
cd backend
cp .env.example .env          # completa DB_*, JWT_SECRET y ENCRYPTION_KEY
npm ci
npm run db:init -- --archivos-demo   # schema.sql + seed.sql (con datos de demostración)
npm start                            # API en :3001   (desarrollo: npm run dev)

# 2) Frontend
cd ../frontend && npm ci && npm run dev   # http://localhost:5173
```
Demostración: usuarios `superadmin` (SUPERVISOR), `admin_centro1`, `ins_centro1`…, contraseña `Mayzer2026*`. **Nunca en producción**: el backend se niega a arrancar en producción con la clave o las cuentas de demostración.

## Pruebas
Todas las pruebas del backend viven en `backend/tests/`, separadas por tipo:

| Carpeta | Qué contiene | Necesita | Comando (en `backend/`) | Resultado de referencia |
|---|---|---|---|---|
| `tests/unit/` | cifrado, lugares, utilidades de respaldo, PDF, **validaciones**, **privacidad de registros** | nada | `npm test` | 44/44 |
| `tests/integracion/db.test.js` | `schema.sql` + `seed.sql` en una BD aislada y desechable | MySQL con usuario administrador | `npm run test:db` | 16/16 |
| `tests/integracion/multisede.test.js` | aislamiento entre sedes, roles, administrador+sede, flujos | API + BD de demostración | `npm run test:multisede` | 292 |
| `tests/integracion/perfil.test.js` | perfil, contraseña, sesiones y tokens | API + BD de demostración | `npm run test:perfil` | 77 |
| `tests/integracion/correo.test.js` | correos con un SMTP simulado (sink en :2525) | API con `MAIL_HOST=127.0.0.1 MAIL_PORT=2525 …` | `npm run test:correo` | 63 |
| `tests/seguridad/seguridad.test.js` | **ataques** OWASP Top 10 / API Top 10 (JWT, login, IDOR, inyección, subida de archivos, concurrencia, abuso, configuración) | API con `TRUST_PROXY=1` + BD de demostración | `npm run test:seguridad` | 124 |

**Todo de una vez** (recrea la BD de pruebas antes de cada suite y reinicia la API):
```bash
cd backend && npm run test:integracion      # ⚠ DESTRUCTIVO: borra y recrea DB_NAME de backend/.env. Solo una BD de pruebas.
```
Frontend: `cd frontend && npm test` (Vitest, 104 pruebas en 12 archivos) y `npm run build`. E2E de teclado del formulario público (Playwright, 202 verificaciones): `npm run build && npx vite preview --port 4173 &` y luego `python3 tests/e2e/formulario_teclado.e2e.py http://localhost:4173` (requiere `pip install playwright && playwright install chromium`; no se añade ninguna dependencia al proyecto).

> Las pruebas de seguridad y de integración **crean y modifican datos**: nunca las apuntes a una base de producción. La de seguridad agota a propósito el limitador de login de la IP de pruebas; reinicia la API después.

## Docker
> **Despliegue en Dokploy:** este paquete ya viene ajustado (ver [`DOKPLOY.md`](DOKPLOY.md)). Lo que sigue describe el uso con Docker «a mano»; con Dokploy no publiques el puerto 80 y usa `TRUST_PROXY=2`.

`cp .env.docker.example .env`, define los secretos (incluida `BACKUP_PASSPHRASE`) y `docker compose up -d --build`. La aplicación se sirve por **nginx en el puerto 80**; el backend **no se publica** en el anfitrión (solo es accesible dentro de la red de Docker, a propósito: ver F-06 en `docs/historial-interno/INFORME_FASE11.md`). Es un stack de **demostración** (carga `seed.sql` completo): para usar los datos de demo, `NODE_ENV=development` y `ENCRYPTION_KEY=mayzer-demo-key-solo-pruebas-0001`.

### Producción con Docker
1. Quita la línea `02-seed.sql` de los volúmenes de `db` (solo `01-schema.sql`).
2. Define secretos propios y fuertes (`DB_ROOT_PASSWORD`, `DB_PASSWORD`, `JWT_SECRET`, `ENCRYPTION_KEY`, `BACKUP_PASSPHRASE`). **Guarda `ENCRYPTION_KEY` y `BACKUP_PASSPHRASE` fuera del servidor**: sin la primera los datos no se pueden descifrar y sin la segunda los respaldos no se pueden abrir.
3. `docker compose run --rm backend node src/scripts/db_init.js --solo-seed --sin-demo` (solo catálogos) y crea el administrador real.
4. **HTTPS:** ver la sección siguiente.

### HTTPS en producción
La aplicación **debe** servirse solo por HTTPS (las cookies de sesión y los datos personales viajan por la red). Hay dos formas:
- **Balanceador o proxy con TLS** (recomendado): termina HTTPS y reenvía al puerto 80 de este stack. Configura el redireccionamiento 80 → 443 allí.
- **Certificado en el propio nginx:** usa la plantilla `docs/https/nginx-https.conf.example`, monta tus certificados como volumen de solo lectura y publica el puerto 443.

Después, descomenta `Strict-Transport-Security` en `frontend/security-headers.conf`, define `FRONTEND_URL=https://tu-dominio` en `.env` y verifica el dominio, el certificado y su renovación. **Prueba la plantilla antes de usarla** (`nginx -t`): se entrega como ejemplo, no se ejecutó con tus certificados.

## Base de datos
Solo `database/schema.sql` + `database/seed.sql`. Ver [`database/README.md`](database/README.md) (incluye cómo actualizar una instalación existente sin perder datos).

## Seguridad (resumen del estado actual)
- Contraseñas con bcrypt (coste 12); política de 8–72 bytes con letra y número para cuentas nuevas.
- JWT HS256 (algoritmo fijado) de 15 min + refresh token en cookie `httpOnly` (path `/api/auth`) con hash en BD, **rotación** en cada renovación (el token usado caduca a los 30 s) y revocación al cerrar sesión o cambiar la contraseña. El refresh **solo** se acepta por cookie.
- Roles y alcance por sede validados siempre en el backend; SQL parametrizado; validación de forma y tamaño de las entradas públicas.
- Límites de intentos: login por IP **y por cuenta**, formulario público por IP, exportaciones por usuario, respaldos.
- Datos sensibles cifrados con AES-256-GCM; PDF subidos validados por su firma real y servidos con control de sede.
- Cabeceras: `Cache-Control: no-store` en la API; en nginx, CSP, `X-Frame-Options`, `Permissions-Policy`, `Referrer-Policy`, `nosniff` y `server_tokens off`.
- En producción se exigen secretos propios (JWT de 32+ caracteres, `ENCRYPTION_KEY` propia) y no se aceptan cuentas de demostración.
- Riesgos residuales y límites de lo verificado: sección 7 de `docs/historial-interno/INFORME_FASE11.md`. **Ningún sistema es invulnerable**: esto reduce el riesgo de forma demostrable, no lo elimina.

## Autoría, versión y verificación de la entrega
- **Versión: 2.1.1.0**, definida en `VERSION` y en el campo `mayzerVersion` de `backend/package.json` y `frontend/package.json` (el campo estándar `version` lleva `2.1.1` porque npm solo admite tres números). Se muestra en la portada, en `/ayuda`, en «Acerca de» y en `GET /api/health`. Los números 11, 13, 14, 1.1.1… del historial son **versiones internas**.
- **Autor:** Bryan David López Campos · **alias:** BCoder-X. Es una **declaración textual**, no una firma criptográfica.
- **Integridad y firma:** junto al ZIP se entrega `<zip>.sha256`. Para firmar con **tu** clave GPG ejecuta `bash scripts/firmar_entrega.sh <zip> [ID_CLAVE]` (crea `.sha256` y `.asc`) y verifica con `bash scripts/verificar_entrega.sh <zip>`. La clave privada nunca se sube al repositorio. La firma identifica la publicación; **no reemplaza** las revisiones de seguridad.
- **Licencia:** ver `LICENSE` (todos los derechos reservados) y `THIRD_PARTY_LICENSES.md` para los componentes de terceros. El año y la licencia se muestran en `frontend/src/config/acercaDe.js`; los datos legales que siguen «Pendiente de confirmar» están allí mismo.

## Solución de problemas en desarrollo (Windows / OneDrive)
**`Error: Cannot find module 'setprototypeof'` (u otro paquete de `node_modules`) al ejecutar `npm run dev`.**
`node_modules` quedó incompleto o dañado. Suele pasar si el proyecto está en una carpeta sincronizada (OneDrive: `Desktop`, `Documentos`) porque el sincronizador bloquea y reescribe miles de archivos mientras `npm` los instala, o si se ejecuta `npm install` con el servidor en marcha. Solución:
1. Detén el servidor (`Ctrl + C`) y, de preferencia, **mueve el proyecto fuera de OneDrive** (p. ej. `C:\dev\MAYZER`) o pausa la sincronización mientras instalas.
2. Borra la carpeta dañada: en PowerShell, `cd backend` y `cmd /c rmdir /s /q node_modules` (si falla por rutas largas, cierra el editor y repite).
3. Reinstala exactamente lo bloqueado en `package-lock.json`: `npm ci`. Haz lo mismo en `frontend` si también falla.
4. Arranca de nuevo con `npm run dev`.
Usa **Node 22 LTS** (la misma versión que producción, `node:22-alpine`); versiones más nuevas (p. ej. 26) cumplen `engines` pero no se prueban aquí. Desde 2.1.0.1, `npm run dev` solo vigila `src/`, de modo que las instalaciones ya no reinician el servidor.
