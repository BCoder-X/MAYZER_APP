# MAYZER — Contexto técnico (estado real tras la Fase 11, versión 11.0.0)

> Versiones internas (11, 13, 14…) ≠ versión de lanzamiento, que es **1.0.0.0**.

Documento para retomar el proyecto sin releer todo el historial. **Si algo aquí contradice el código, manda el código.** Detalle de cambios: `HISTORIAL_CAMBIOS.md`; última auditoría: `INFORME_FASE11.md`.

## Qué es
Sistema de gestión de formación del SENA Centro Industrial de Palmira, **multisede**: solicitudes públicas de cursos → revisión de aspirantes → grupos, instructores, eventos/calendario → correos, reportes y respaldos. Autoría: Bryan David López Campos.

## Arquitectura
- **Backend** (`backend/`): Node 22 + Express 5, MySQL (`mysql2/promise`, consultas parametrizadas). Capas: `routes/` → `middleware/` (`auth.middleware.js` autenticación/roles, `audit.middleware.js`) → `controllers/` → `services/` (correo en 3 módulos: transporte SMTP, plantillas, envío; reportes Excel/PDF/ZIP) y `utils/` (`sede.utils` alcance por sede, `crypto.utils` cifrado, `db.utils` paginación/periodo, `validacion.reglas` validaciones compartidas, `respaldo.utils`, `lugar.utils`…). Entrada: `src/index.js`.
- **Frontend** (`frontend/`): React 19 + Vite; `pages/{admin,auth,public}`, `components/`, `services/` (axios + `auth.interceptor.js` que renueva con un solo vuelo), `config/acercaDe.js`. En producción lo sirve **nginx** (`nginx.conf` + `security-headers.conf`), que también hace proxy de `/api/` al backend.
- **BD**: solo `database/schema.sql` + `database/seed.sql` (sin migraciones). `utf8mb4`. Triggers de sede incluidos.
- **Respaldos**: contenedor `backup` (`backup/backup.sh`), único con la clave root de MySQL; el backend solo lista/solicita/entrega archivos por un volumen compartido.
- **Docker**: `db`, `backend` (usuario `node`, **sin puerto publicado**), `frontend` (nginx, puerto 80), `backup`.

## Roles (oficiales: tres)
`ADMIN` (alcance = su sede), `INSTRUCTOR` (solo sus grupos/eventos), `SUPERVISOR` (solo administradores y respaldos; alcance global; es el usuario `superadmin` de la demo). No existe `SUPERUSUARIO`. Los permisos se validan **en el backend**; el frontend solo oculta opciones.

## Modelo de negocio (resumen)
`ciudad` 1—N `sede`; `usuario` pertenece a una `sede` (SUPERVISOR: ninguna); regla **un administrador por sede** (el estado de la sede sigue al de su administrador). `empresa` (global) solicita un `curso` a una `sede` → `solicitud` → N `aspirante` (con datos médicos, de contacto y laborales, cifrados los sensibles; la sede del aspirante es la de su solicitud) → `inscripcion` en un `grupo` (instructor, lugar, cupo, estado) → `evento`s del calendario. `correo_log` (correo del destinatario enmascarado) y `auditoria_log` (claves sensibles redactadas) registran envíos y operaciones. Desde la v13 la inscripción exige grupo de la misma sede y del mismo curso (triggers) y el historial (solicitud→aspirante→inscripción, grupo→evento/historial) está en `RESTRICT`.

## Autenticación y sesiones
Login usuario + contraseña (bcrypt 12), solo texto. Access JWT HS256 de 15 min (claims: id, rol, sede, instructor, huella de contraseña `pv`); refresh token opaco en cookie `httpOnly` (path `/api/auth`) con hash SHA-256 en `refresh_tokens`, **rotación** en cada renovación (el usado caduca a los 30 s), revocación al cerrar sesión y al cambiar contraseña. Refresh **solo por cookie**. Límites: login por IP (10 fallos/15 min) y por cuenta (30 fallos/15 min), refresh, formulario público (10/h por IP), exportaciones (40/10 min por usuario), respaldos.

## Controles de seguridad vigentes (verificados en la Fase 11)
SQL parametrizado (id y paginación coercionados a enteros); alcance por sede con `alcanceSede`/`filtroSede`; validación de forma y tamaño de la solicitud pública (`validarFormaSolicitud`); política de contraseñas nuevas 8–72 bytes con letra y número; PDF validados por firma real y servidos con control de sede, `no-store` y `nosniff`; transiciones de estado atómicas (pre-aprobar, rechazar, asignar con cupo en transacción); `Cache-Control: no-store` en `/api`; nginx con CSP, `X-Frame-Options`, `Permissions-Policy`, `Referrer-Policy`, `nosniff`, `server_tokens off`; AES-256-GCM para datos sensibles (CBC heredado legible); en producción se exigen secretos propios.

## Pruebas (ver `README.md`)
`backend/tests/{unit,integracion,seguridad}/`, orquestador `npm run test:integracion` (destructivo: solo BD de pruebas). Referencia (v13): unitarias 44 · BD 16 · multisede 292 · perfil 77 · correo 63 · seguridad 124 · frontend Vitest 104 · E2E de teclado 202.

## Estado real de la Fase 11
Completada con las reservas de `INFORME_FASE11.md` §7. Probado en MariaDB 10.11 + nginx 1.24 + Chromium; **no** con Docker real ni MySQL 8.4; sin escáneres externos; sin celular real ni lectores de pantalla.

## Pendiente / decisiones abiertas
- Nombre de marca: el código usa **MAYZER**; el texto de algunos prompts dice «MySer» (sin decidir).
- Datos oficiales en `frontend/src/config/acercaDe.js` aún «Pendiente de confirmar»: entidad titular, año, licencia, contacto, plazos de conservación, terceros que traten datos; textos legales sin validación jurídica.
- Verificar `docker compose up` completo y la hora del contenedor `backup` (respaldo diario 02:00).
- `backup.sh`: empaquetar `uploads` sin seguir enlaces simbólicos (riesgo residual R-2 del informe).
- Dividir `FormPublico.jsx` (761 líneas), `aspirante.controller.js`, `Calendario.jsx`, `Aspirantes.jsx`, `reporte.controller.js` (idealmente tras añadir pruebas); prueba del reintento SMTP transitorio.
- HTTPS en el despliegue real y activar HSTS.
