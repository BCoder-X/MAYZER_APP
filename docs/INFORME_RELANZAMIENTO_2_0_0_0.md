# Informe del relanzamiento comercial — MAYZER 2.0.0.0 (11-dic-2026)

Partida: `mayzer_doploy.zip` (1.0.0.0 con corrección para Dokploy). Resultado: 2.0.0.0, corregido en 2.0.0.1 (build del servicio de respaldos; ver `CHANGELOG.md`). **Estado del deploy: NO desplegado** (este trabajo no tiene acceso al VPS ni a Dokploy); queda el procedimiento verificado en `DOKPLOY.md`.

## 1. Diagnóstico inicial
- **Stack:** React 19 + Vite (frontend), Node/Express (backend, JWT corto + refresh en cookie), MySQL 8.4; Docker Compose + Nginx; Dokploy.
- **Backend:** capas rutas → controladores → utils; aislamiento **por sede** (`alcanceSede`/`filtroSede`) aplicado en servidor; roles ADMIN, INSTRUCTOR y SUPERVISOR (global, sin sede); auditoría con datos sensibles redactados; datos de aspirantes cifrados (AES-256-GCM).
- **Frontend:** rutas públicas (`/`, `/solicitud`, `/ayuda`, `/login`) y panel protegido con layout propio; CSS Modules + tokens (naranja `#FF6719`, Inter autoalojada); 109 pruebas.
- **BD (15 tablas, 1 trigger set):** `sede` ya era el ámbito de aislamiento de usuarios, cursos, lugares, solicitudes y grupos.
- **No existía** estructura multiempresa: no había «compañía», ni agrupación de sedes, ni rol de gerente, ni planes, ni mecanismo de contacto (el correo existente solo notifica aspirantes). `empresa` es otra cosa: la entidad externa que solicita un curso.
- **Línea base:** backend 44 unitarias + 16 BD + 292/77/63/124 de integración, frontend 109, build OK (sobre MariaDB 10.11).

## 2. Decisiones técnicas
1. **Cuenta institucional = `sede`** (no se creó otra tabla de tenant). Nueva tabla `compania` que agrupa sedes.
2. **Gerente = rol nuevo (id 4)**, sin sede, con `compania_id`; solo lectura; uno por compañía (el PDF dejaba abierto cuántos gerentes: se eligió uno, ampliable).
3. **Compañía fuera del JWT:** se lee de la BD en cada petición → reasignar una cuenta o suspender una compañía surte efecto al instante.
4. **Planes en `config/planes.js`** (fuente única; la web los lee por API). La BD guarda solo `plan` y cuentas contratadas.
5. **Migración de datos existentes:** cada sede actual queda en **su propia** compañía Institucional (no se agrupan solas: eso daría a un gerente visibilidad sobre sedes que quizá no le corresponden). El SUPERVISOR las reagrupa. Esos planes no limitan instructores ni cursos, por lo que nada deja de funcionar.
6. **Contacto:** se guarda en BD (correo/teléfono cifrados) y lo atiende el SUPERVISOR; **no se envía correo** ni se simula un envío.
7. **Perfil comercial del SUPERVISOR:** ninguno (opera la plataforma; no es Profesional ni Empresarial).
8. **Bajar de plan** no borra nada: los límites rigen para altas nuevas.

## 3–9. Cambios (resumen; detalle en `CHANGELOG.md`)
- **Backend:** `compania.controller`, `empresarial.controller`, `contacto.controller`, rutas `/api/companias`, `/api/mi-compania`, `/api/contactos`, `/api/public/planes` y `/api/public/contacto/*`; límites B2C con bloqueo transaccional; cupo de cuentas; perfil comercial en login/refresh/`/perfil`; `alcanceSede` endurecido; público ignora compañías inactivas.
- **Frontend:** `PublicLayout`+`PublicFooter`; landing, `/planes`, `/acerca`, `/contacto`; `PerfilBadge` (topbar, perfil, panel del gerente, listados); `InicioGerente`, `Companias`, `Contactos`; selector y cambio de compañía en «Administradores».
- **BD:** tablas `compania` y `contacto_solicitud`; columnas `sede.compania_id`, `usuario.compania_id`, `usuario.gerente_compania_id`; CHECK/UNIQUE/FK nuevos; rol GERENTE. Migración: `npm run db:migrar` (idempotente, aditiva). Verificado: base 1.0.0.0 con datos → migrada = idéntica a instalación nueva; sin pérdida de filas.
- **Planes:** Profesional $79.900 (1 cuenta, 2 instructores, 3 cursos) · Institucional $179.900 (1) · Empresarial $799.500 (5) · Empresarial Plus $1.499.000 (10) · Corporativo $2.798.000 (20). Valores de referencia; sin pasarela.
- **Footer:** MAYZER · Plataforma · Empresa · Ayuda y soporte · Contacto comercial (Comprar MAYZER / Reportar un problema, separados) · Legal. Todos los enlaces llevan a páginas/anclas existentes; «Preguntas frecuentes» se omitió porque no existen.

## 10–11. Versión e historial
`2.0.0.0` (npm `2.0.0`) en `VERSION`, ambos `package.json` (+lock), documentación y notas. `CHANGELOG.md` nuevo; el historial previo (`NOTAS_DE_VERSION.md`, `docs/historial-interno/`) se conserva.

## 12. Pruebas ejecutadas (todas en verde)
| Suite | Resultado |
|---|---|
| Backend unitarias | 49/49 |
| Backend base de datos | 16/16 |
| Integración multisede / perfil / correo / seguridad (sin cambios) | 292 / 77 / 63 / 124 correctas |
| **Integración nueva «compania»** | **127 correctas** (aislamiento entre compañías y cuentas, gerente, límites B2C incl. concurrencia, cupos, plan, desactivación, planes públicos, contacto y su limitador, restricciones de BD) |
| Frontend (Vitest) | 135/135 (26 nuevas) |
| Build de producción | OK |
| Migración 1.0.0.0 → 2.0.0.0 | OK, idempotente, esquema idéntico a instalación nueva |
| Verificación visual (Chromium, escritorio y móvil, backend real) | sin errores de consola |
Una prueba de concurrencia detectó que 6 altas simultáneas superaban el límite del plan Profesional; se corrigió (bloqueo de la compañía + conteo bloqueante) y ahora pasa.

## 13–14. Archivos y migraciones
Nuevos: `backend/src/{config/planes.js, utils/compania.utils.js, controllers/{compania,empresarial,contacto}.controller.js, routes/{compania,empresarial,contacto}.routes.js, scripts/migrar_2_0_0.js}`, `backend/tests/{unit/planes.test.js, integracion/compania.test.js}`, `frontend/src/{components/public/*, components/common/PerfilBadge.*, pages/public/{Planes,Acerca,Contacto}.jsx, pages/admin/{InicioGerente,Companias,Contactos}.*, services/{compania,contacto}.service.js, utils/{perfilCuenta,planes,contacto}.js}`, `frontend/tests/{comercial,rutasComerciales}.test.jsx`, `CHANGELOG.md`, este informe. Modificados: esquema/seed/generador, auth, perfil, sede.utils, instructor/curso/adminUsuario/public controllers, App, Layout, Topbar, Sidebar, ModalPerfil, Landing, Ayuda, Administradores, pruebas afectadas, documentación y versiones. Eliminado: `Landing.module.css`. Migración: `backend/src/scripts/migrar_2_0_0.js`.

## 15. Deploy (pendiente, a ejecutar por ti)
Seguir `DOKPLOY.md` § «Actualizar una instalación 1.0.0.0 a 2.0.0.0»: respaldo (+ `mysqldump`) → redeploy → `npm run db:migrar -- --verificar` y `npm run db:migrar` → verificar `/api/health` (2.0.0.0), login y datos → reagrupar cuentas y crear gerentes. Reversa: restaurar respaldo. Sin cambios de proveedor, Nginx, dominio ni variables obligatorias.

## 16. Pendientes y recomendaciones
- **Probar en MySQL 8.4** (las pruebas corrieron en MariaDB 10.11) antes de producción, y hacer un ensayo de migración con una copia real.
- Reagrupar las sedes existentes por cliente y crear gerentes tras migrar.
- Textos legales siguen **sin validación jurídica**; no hay correo electrónico de contacto confirmado (la web no inventa uno).
- Las condiciones del servicio que el propio PDF pide definir antes de vender (límite de estudiantes/almacenamiento en B2C, uso razonable en B2B, soporte, cancelación) **no se aplican en código**; solo se enuncian.
- Los precios son de referencia (el PDF indica que no son definitivos).
- Notificación por correo al recibir un contacto: no implementada (ver bandeja del SUPERVISOR); conviene definir un buzón comercial.
- `/solicitud` conserva su propio diseño (no usa el layout público nuevo).
- Pendientes de esquema de la fase 13 siguen abiertos.
