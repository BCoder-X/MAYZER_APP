# Historial de cambios — MAYZER

Formato: versionamiento semántico adaptado del proyecto, `MAYOR.MENOR.PARCHE.REVISIÓN` (en `package.json`, `MAYOR.MENOR.PARCHE`).
MAYOR = cambios incompatibles o rediseños grandes · MENOR = funciones nuevas compatibles · PARCHE = correcciones.
El historial interno detallado de las fases de desarrollo (Beta 0.0.0 a 14) se conserva sin cambios en `docs/historial-interno/` y se resume al final de este archivo.

---

## 2.0.0.0 — Relanzamiento comercial SaaS (B2C + B2B) — 2026-12-11
**Versión anterior:** 1.0.0.0 (27-nov-2026) · **Nueva versión:** 2.0.0.0 (`2.0.0` en `package.json`)
**Por qué MAYOR:** cambia el modelo de datos (toda sede pertenece ahora a una compañía), añade un rol y exige una migración de base de datos para las instalaciones existentes. La API existente sigue funcionando.

### Nuevas funcionalidades
- **Modelo comercial B2C + B2B.** Planes: Profesional ($79.900/mes, 1 cuenta, hasta 2 instructores y 3 cursos activos), Institucional ($179.900, 1 cuenta), Empresarial ($799.500, 5), Empresarial Plus ($1.499.000, 10) y Corporativo ($2.798.000, 20). Son **valores de referencia**; no hay cobro automático ni pasarela de pagos.
- **Compañías y gerente empresarial.** Una compañía agrupa cuentas institucionales (sedes). Nuevo rol **GERENTE** de solo lectura: ve las cuentas de su compañía, sus administradores, instructores y estado operativo, con un consolidado. No modifica la operación de las sedes y no ve otras compañías.
- **Perfil visible Profesional / Empresarial** (insignia en la barra superior, perfil, vista del gerente y listados), obtenido del backend (login y `GET /api/perfil`) y reconfirmado al entrar.
- **Sitio público comercial:** landing, planes y precios (leídos del backend), Acerca de, Contacto con dos canales separados (comercial y soporte técnico) y nuevo footer.
- **Bandeja de contactos** y **gestión de compañías** para el SUPERVISOR.

### Cambios en frontend
- Nuevo layout público (`PublicLayout`, `PublicFooter`) distinto del layout autenticado. Nuevas páginas: `/` (reescrita), `/planes`, `/acerca`, `/contacto`; `/ayuda` pasa al layout público. `/solicitud` y `/login` no cambian.
- Panel: `InicioGerente` (supervisión), `Companias`, `Contactos`; «Administradores» permite elegir la compañía al crear una cuenta y cambiarla después. Componente `PerfilBadge`, utilidades `perfilCuenta`, `planes`, `contacto`.
- Se retiró `Landing.module.css` (sustituido por `components/public/Publico.module.css`).

### Cambios en backend
- Nuevos endpoints: `GET/POST/PATCH /api/companias…` (SUPERVISOR: crear, plan, activar/desactivar, mover cuenta, gerente), `GET /api/mi-compania/resumen` y `/cuentas/:id` (GERENTE), `GET/PATCH /api/contactos` (SUPERVISOR), `GET /api/public/planes`, `POST /api/public/contacto/comercial|soporte` (límite por IP, configurable con `CONTACTO_LIMITE_HORA`, 8/h por defecto).
- Límites del plan Profesional aplicados en el servidor, con bloqueo transaccional (altas simultáneas no superan el tope; reactivar un curso también cuenta).
- Cupo de cuentas por plan al crear/mover una cuenta. Si no se indica compañía al crear un administrador, se crea una compañía Institucional con el nombre de la sede (compatibilidad con clientes 1.x).
- Seguridad: la compañía se lee de la BD en cada petición (no va en el JWT); una compañía desactivada bloquea al instante a sus usuarios; `alcanceSede` ya no devuelve «sin filtro» para un usuario sin sede (defensa en profundidad); el formulario público y el listado de sedes ignoran compañías inactivas.
- `config/planes.js` como fuente única de planes, precios de referencia y límites.

### Cambios en base de datos (ver `database/README.md`)
- Tablas nuevas: `compania`, `contacto_solicitud` (correo y teléfono cifrados).
- Columnas nuevas: `sede.compania_id` (NOT NULL, FK), `usuario.compania_id`, `usuario.gerente_compania_id` (generada, UNIQUE).
- Restricciones: `chk_usuario_sede` ampliada para el rol 4 y `chk_usuario_gerente`; `chk_compania_tipo_plan`.
- Catálogo: rol `GERENTE` (id 4). `schema.sql` y `seed.sql` actualizados (seed de demostración con dos compañías y `gerente_valle`).

### Compatibilidad y migración
- **Bases nuevas:** `schema.sql` + catálogos, sin pasos extra.
- **Bases 1.0.0.0:** respaldo y `npm run db:migrar` (idempotente, aditivo; cada sede queda en una compañía Institucional propia, sin límites de uso). Ver `DOKPLOY.md` y `database/README.md`. Reversa: restaurar el respaldo.
- Los roles ADMINISTRADOR, INSTRUCTOR y SUPERVISOR, las rutas y los datos existentes no cambian.

### Pruebas
- Backend: 49 unitarias, 16 de base de datos y suites de integración multisede (292), perfil (77), correo (63), seguridad (124) sin cambios y en verde, más la nueva suite `compania` (127 verificaciones: aislamiento entre compañías, gerente, límites, contacto, integridad).
- Frontend: pruebas actualizadas y ampliadas; build de producción correcto.
- Las pruebas de integración se ejecutaron sobre MariaDB 10.11; MySQL 8.4 sigue siendo la versión objetivo.

### Configuración
- Variable opcional `CONTACTO_LIMITE_HORA`. Sin cambios en variables obligatorias ni en Docker/Nginx/Dokploy.

### Pendiente / limitaciones
- Los textos legales siguen sin validación jurídica. No hay envío de correo al recibir un contacto (se guarda y el SUPERVISOR lo atiende en la bandeja). Los pendientes de esquema de la fase 13 (entidad persona, historial de instructores con vigencia, retención de auditoría) siguen abiertos.

---

## 1.0.0.0 — Primera versión de lanzamiento — 2026-11-27
Versión pública inicial: solicitud pública de cursos, revisión de aspirantes, grupos, instructores, calendario, multisede, tres roles, reportes (PDF/Excel/ZIP), respaldos cifrados, auditoría de seguridad (fase 11), `/ayuda`, `LICENSE`, `SECURITY.md`. Variante de despliegue para Dokploy (frontend `expose 80`, `TRUST_PROXY 2`, HSTS, `DOKPLOY.md`, `crear_supervisor.js`). Detalle: `NOTAS_DE_VERSION.md`.

## Versiones internas anteriores (no publicadas)
Resumen; el detalle está en `docs/historial-interno/HISTORIAL_CAMBIOS.md`.
- Beta 0.0.0 → 1 → 2 (2.1.0 flujo de login multisede, 2.2.0 administrador + sede en un formulario) → 3 (correos, cifrado, utf8mb4) → 4 (perfil y contraseña; roles ADMINISTRADOR/INSTRUCTOR/SUPERVISOR) → 5 (lugares recientes) → 6 (sistema visual responsivo) → 7 (portada y «Acerca de») → 8 (accesibilidad por teclado) → 9 (reportes y respaldos cifrados) → 10 (refactorización estructural) → 11 (auditoría de seguridad y pentesting) → 12 (países y ciudades) → 13 (endurecimiento del esquema) → 14 (esqueletos de carga) → 1.0.0.0.
