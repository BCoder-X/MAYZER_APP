# MAYZER — Notas de versión

## Versión 2.1.1.0 — Persistencia reforzada, inicialización automática y superadministrador inicial
**Fecha:** 13 de diciembre de 2026 · Detalle completo en `CHANGELOG.md`.
- **Persistencia de datos:** los volúmenes `mayzer_db_data`, `mayzer_uploads` y `mayzer_backups` conservan la información al reiniciar, actualizar o redesplegar (no se renombraron: la base existente se reutiliza tal cual). Apagado ordenado de MySQL y guía de qué operaciones sí destruyen datos; nuevo `scripts/verificar_volumenes.sh` (solo lectura).
- **Superadministrador inicial:** al arrancar, el backend crea una cuenta con rol **SUPERVISOR** (el rol de máximo alcance; no existe un rol «SUPER_ADMIN» aparte) a partir de `SUPERADMIN_*`, **solo si no existe ningún SUPERVISOR**. Idempotente: nunca duplica ni sobrescribe credenciales.
- **Inicialización segura al arrancar:** carga los catálogos solo en una base nueva y avisa de migraciones pendientes (las aplica solo con `MAYZER_AUTOMIGRAR=true`).
- Sin cambios de esquema respecto de 2.1.0.x: no hay migración nueva.

## Versión 2.1.0.1 — Corrección del arranque en desarrollo (revisión)
**Fecha:** 13 de diciembre de 2026. Sin cambios en la aplicación ni en la base de datos respecto de 2.1.0.0.
- `npm run dev` (backend) vigilaba también `node_modules`: si una instalación o un sincronizador de archivos (OneDrive) tocaba esas carpetas, reiniciaba el servidor a mitad de la escritura y aparecían errores como `Cannot find module 'setprototypeof'`. Ahora solo vigila `src/` (`node --watch-path=./src`).
- Nueva guía «Solución de problemas en desarrollo (Windows / OneDrive)» en `README.md`.

## Versión 2.1.0.0 — Planes y paquetes editables, instituciones y reportes desde el panel
**Fecha:** 12 de diciembre de 2026 · Detalle completo en `CHANGELOG.md`.
- **Paquetes personalizados:** el Supervisor crea paquetes con la cantidad de cuentas que elija (6, 7, 8… o cualquier otra) además de los planes predeterminados.
- **Administración de planes:** el Supervisor edita precios, nombres y características desde el panel; la página principal, `/planes` y los menús desplegables los muestran de inmediato.
- **Tipo «Institución»:** reemplaza a «Grupo SENA» en el formulario público (Empresa, Institución e Independiente), con columna de tipo en Aspirantes y Empresas y un módulo nuevo «Instituciones» para administradores.
- **Reportar un problema** ya no está en la ventana de compra: lo hacen administradores e instructores desde su panel; solo eligen el tipo y escriben una nota, el sistema completa sus datos desde el perfil.
- **Migración obligatoria** (respaldo + `npm run db:migrar`); las solicitudes «Grupo SENA» se convierten en «Institución» sin perder datos.

## Versión 2.0.0.1 — Corrección del despliegue (revisión)
**Fecha:** 12 de diciembre de 2026. Sin cambios de código ni de base de datos respecto de 2.0.0.0.
- Corrige el **build del servicio de respaldos** en Dokploy: `microdnf install … coreutils` fallaba por conflicto con `coreutils-single` (ya incluido en `mysql:8.4`) y abortaba todo el despliegue. El Dockerfile ya no instala `coreutils` y verifica en el build que existan todas las herramientas que usa `backup.sh`.
- Si ya intentaste desplegar 2.0.0.0, no hay nada que revertir: el error ocurrió antes de levantar los servicios; vuelve a desplegar.

## Versión 2.0.0.0 — Relanzamiento comercial SaaS (B2C + B2B)
**Fecha:** 11 de diciembre de 2026 · Detalle completo en `CHANGELOG.md`.

- Modelo comercial: plan **Profesional** (B2C, 1 cuenta, hasta 2 instructores y 3 cursos activos) y planes **B2B** (Institucional 1, Empresarial 5, Empresarial Plus 10, Corporativo 20 cuentas). Precios de referencia; sin cobro automático.
- **Compañías** que agrupan cuentas institucionales (sedes) y nuevo rol **gerente empresarial** de solo lectura.
- Indicador **Profesional / Empresarial** en la aplicación, leído del backend.
- Sitio público comercial: landing, planes, Acerca de, contacto comercial y de soporte, nuevo footer.
- **Migración obligatoria** para bases 1.0.0.0: respaldo + `npm run db:migrar` (ver `database/README.md` y `DOKPLOY.md`).

## Versión 1.0.0.0 — Primera versión de lanzamiento
**Autor y responsable:** Bryan David López Campos · alias de GitHub: **BCoder-X**
**Fecha del paquete:** 27 de noviembre de 2026

> Las versiones 1.0.0, 2.0.0 … 11.0.0, 13, 14, 1.1.1, etc. que aparecen en `docs/historial-interno/` son **versiones internas de desarrollo**. **No** se publicaron. Esta es la **primera y única versión de lanzamiento**: `1.0.0.0`.

### Qué incluye
- Formulario público de solicitud de cursos (empresas, grupos SENA e independientes), sin cuenta.
- Revisión de solicitudes y aspirantes, asignación a grupos con control de cupos.
- Catálogo de cursos, grupos, instructores, lugares de clase y calendario, **por sede (multisede)**.
- Tres roles con permisos distintos: administrador, instructor y supervisor.
- Reportes y exportación en PDF, Excel y ZIP; correos de notificación; perfil y cambio de contraseña.
- Respaldos cifrados y verificados, gestionados desde la ventana «Respaldos» del supervisor.
- Página pública **Ayuda, contacto y legal** (`/ayuda`) y página «Acerca de» con versión y créditos.

### Cambios de preparación del lanzamiento
- **Versión única `1.0.0.0`** en la aplicación (pie de la portada, «Acerca de», `/ayuda`), `GET /api/health`, `VERSION`, campo `mayzerVersion` de ambos `package.json`, documentación y estas notas. (npm solo admite tres números en el campo estándar `version`, que queda en `1.0.0`.)
- **Créditos corregidos:** «Bryan David López Campos», alias «BCoder-X».
- **Dependencias:** actualizadas `multer` 2.5.0, `nodemailer` 10.6.1, `axios` 1.21.1 y `vite` 8.4.0; `npm audit` queda en **0 vulnerabilidades** en backend y frontend (producción y desarrollo).
- **Sin servicios de terceros en el navegador:** la fuente Inter se sirve desde el propio sitio (se eliminó Google Fonts) y la política CSP ya no autoriza dominios externos.
- **Respaldo:** `backup.sh` ya no sigue enlaces simbólicos al empaquetar los documentos (riesgo residual R-2 cerrado).
- **Ayuda, contacto y privacidad públicas** en `/ayuda`, enlazadas desde la portada y desde el aviso del formulario.
- **Documentos añadidos:** `LICENSE`, `SECURITY.md`, `THIRD_PARTY_LICENSES.md`, `scripts/firmar_entrega.sh` y `scripts/verificar_entrega.sh`.
- **Limpieza:** el historial y los informes internos pasaron a `docs/historial-interno/`; el icono grande no usado (`ICON_MAYZER.png`) pasó a `docs/recursos/`; se eliminó un `package-lock.json` vacío de la raíz.

### Requisitos
- Node.js **22.12 o superior** (solo para desarrollo o ejecución sin Docker).
- MySQL **8.4** (probado en MariaDB 10.11).
- Docker y Docker Compose para el despliegue incluido (`docker-compose.yml`).
- **HTTPS** delante de nginx (balanceador o certificado propio; plantilla en `docs/https/`).
- Variables de entorno propias: `DB_ROOT_PASSWORD`, `DB_PASSWORD`, `JWT_SECRET`, `ENCRYPTION_KEY`, `BACKUP_PASSPHRASE` (ver `.env.docker.example`).

### Limitaciones conocidas
1. **Textos legales sin validación jurídica.** Faltan por confirmar la entidad titular, el correo/teléfono/dirección/horario oficiales, los plazos de conservación de datos, si hay encargados externos y el texto definitivo de privacidad y condiciones. «Acerca de» y `/ayuda` los marcan como «Pendiente de confirmar». El único canal de contacto confirmado es el del desarrollador (GitHub BCoder-X).
2. **Licencia:** `LICENSE` está como «Todos los derechos reservados». Si el titular decide otra licencia, hay que cambiarla en `LICENSE`, en los `package.json` y en `acercaDe.js`.
3. **No se probó con Docker real ni con MySQL 8.4** (la base de pruebas fue MariaDB 10.11). Haz `docker compose up` completo y una restauración de respaldo antes de abrir al público.
4. **Pruebas de integración y de seguridad del backend** (BD, multisede, perfil, correo, ataques OWASP) necesitan MySQL y la API en marcha: su última corrida completa fue la de la versión interna 13. En esta preparación se ejecutaron las unitarias del backend (44) y todas las del frontend (108) y la compilación; **conviene repetir la suite completa** en el entorno de despliegue.
5. **Sin pruebas con celular real ni lectores de pantalla**, y sin escáneres externos (ZAP, nmap, sqlmap).
6. **Firma digital:** el paquete trae suma SHA-256 y scripts para firmar con tu clave GPG, pero **la firma la debe generar el autor con su propia clave privada**; este paquete no incluye ninguna clave.
7. **HTTPS/HSTS** no se pueden imponer desde el repositorio: dependen del despliegue (HSTS está comentado en `frontend/security-headers.conf`).
8. Un cliente anónimo puede subir hasta 10 solicitudes por hora por IP: monitorea el espacio en disco. Otros riesgos residuales: `docs/historial-interno/INFORME_FASE11.md` §7.
9. `seed.sql` incluye cuentas y clave de **demostración**; el backend las rechaza en producción, pero **no cargues el seed completo** en producción (ver README → «Producción con Docker»).
10. La CSP conserva `style-src 'unsafe-inline'` porque React usa estilos en línea.

### Cómo cambia la versión (acuerdo para futuras publicaciones)
Formato `MAYOR.MENOR.PARCHE.REVISIÓN`:
- **MAYOR:** cambios incompatibles o rediseños grandes.
- **MENOR:** funciones nuevas compatibles.
- **PARCHE:** correcciones de errores y de seguridad.
- **REVISIÓN:** reconstrucciones sin cambios de código (por ejemplo, empaquetar de nuevo).

Para publicar una versión nueva se actualizan **a la vez**: `VERSION`, `mayzerVersion` (y `version` con los tres primeros números) en `backend/package.json` y `frontend/package.json`, estas notas y el nombre del ZIP. La prueba `frontend/tests/lanzamiento.test.jsx` falla si esos valores no coinciden entre sí. Los números internos de fase **no** se publican.

### Cómo corregir fallos y publicar actualizaciones
Reporta fallos según `SECURITY.md`; se corrige, se ejecutan las pruebas, se sube la versión de PARCHE, se firma la entrega y se actualizan estas notas. Guarda siempre una copia del ZIP exacto publicado, su `.sha256` y su firma.
