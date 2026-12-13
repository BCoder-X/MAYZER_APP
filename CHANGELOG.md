# Historial de cambios — MAYZER

Formato: versionamiento semántico adaptado del proyecto, `MAYOR.MENOR.PARCHE.REVISIÓN` (en `package.json`, `MAYOR.MENOR.PARCHE`).
MAYOR = cambios incompatibles o rediseños grandes · MENOR = funciones nuevas compatibles · PARCHE = correcciones.
El historial interno detallado de las fases de desarrollo (Beta 0.0.0 a 14) se conserva sin cambios en `docs/historial-interno/` y se resume al final de este archivo.

---

## 2.1.0.0 — Planes y paquetes editables, Instituciones y reportes desde el panel — 2026-12-12
**Versión anterior:** 2.0.0.1 · **Nueva versión:** 2.1.0.0 (`2.1.0` en `package.json`). MENOR: funciones nuevas y migración de BD compatible; la API de 2.0.x sigue funcionando (el formulario de soporte público se retira por diseño, ver abajo).

### Nuevas funcionalidades
1. **Paquetes personalizados.** El Supervisor crea paquetes B2B con cualquier cantidad de cuentas (1 a 1000: 6, 7, 8, 9, 11… 16, etc.), además de los predeterminados. Se asignan a compañías como cualquier plan y el cupo de cuentas contratadas respeta el número elegido. Al crear un paquete se sugiere un precio según el descuento por volumen de los planes base (editable).
2. **Administración de planes.** Nueva pantalla «Planes y paquetes» (Supervisor): editar nombre, precio de referencia, descripción, características, límites de instructores y cursos, «destacado» y visibilidad; ocultar y eliminar paquetes sin uso. Los cambios se ven **al instante** en la página principal, en `/planes`, en el menú desplegable de plan del formulario de contacto, en «Compañías» y en los perfiles (el catálogo se lee de la BD, sin caché). Los límites numéricos (p. ej. Profesional: 2 instructores y 3 cursos) se aplican en el servidor y los textos públicos se derivan de ellos, de modo que nunca se contradicen. Reglas: `PROFESIONAL` e `INSTITUCIONAL` no se ocultan ni eliminan; los predeterminados no se eliminan; un plan contratado no cambia de cantidad de cuentas ni se elimina; cambiar un precio no altera lo ya contratado.
3. **Tipo de solicitante «Institución».** El formulario público ofrece Empresa, Institución e Independiente; «Grupo SENA» desaparece de etiquetas y nombres (y un formulario en caché que aún lo envíe se acepta como Institución). Columna **Tipo** en Aspirantes y en el directorio de Empresas (Solicitudes ya la tenía), filtros y reportes con la etiqueta legible. Nuevo módulo **«Instituciones»** para administradores, equivalente al de Empresas (directorio con filtros, detalle, solicitudes y aspirantes por institución); «Empresas» pasa a listar empresas e independientes.
4. **Reporte de problemas desde el panel.** Se **mueve** el formulario de la ventana pública de compra (`/contacto`) al panel de **administradores e instructores** («Reportar problema»). La persona solo elige el tipo y escribe una nota; el servidor completa nombre, correo, rol, tipo de cuenta, cuenta institucional, compañía, plan, versión y navegador desde su sesión y perfil (lo que el cliente envíe de más se ignora). Incluye «Mis reportes» con su estado y una bandeja del Supervisor («Contactos» → «Reportes de problemas») con los datos del reportante. Límite de 10 reportes por usuario y hora (`REPORTES_LIMITE_HORA`).

### Cambios en frontend
- Nuevas páginas: `GestionPlanes`, `ReportarProblema`, `Instituciones`; `DirectorioEntidades` compartido por Empresas e Instituciones. `Planes` público dinámico (cualquier número de planes, características por plan, destacado). `Contacto` queda solo comercial, con «Plan de interés» (completa tipo de cliente y cuentas); los enlaces antiguos `?tipo=soporte` muestran un aviso. `Contactos` (Supervisor) con pestañas Comerciales / Reportes de problemas (y «Soporte público (anterior)» solo si existen datos). Footer sin el canal público de soporte («Reportar un problema» apunta al panel). `Companias` elige plan del catálogo. Navegación: «Planes y paquetes» (Supervisor), «Instituciones» y «Reportar problema» (Administrador), «Reportar problema» (Instructor).

### Cambios en backend
- Nuevos endpoints: `GET/POST/PATCH/DELETE /api/planes…` (SUPERVISOR); `POST /api/reportes-problema`, `GET /api/reportes-problema/mios` (ADMIN, INSTRUCTOR); `GET /api/reportes-problema`, `PATCH …/:id/estado` (SUPERVISOR); `GET /api/empresas?tipo_entidad=` (lista separada por comas). `GET /api/public/planes` lee la BD y responde `Cache-Control: no-cache`. **Retirado:** `POST /api/public/contacto/soporte` (responde 404). `POST /api/public/contacto/comercial` acepta `plan`.
- `config/planes.js` pasa a ser solo la semilla de los predeterminados; límites, cupos, perfil y supervisión leen la tabla `plan`.
- El tipo `grupo SENA` se normaliza a `institucion` en el formulario público y en los filtros.

### Cambios en base de datos (migración `migrar_2_1_0.js`, ver `database/README.md`)
- Tabla nueva `plan` (con los 5 predeterminados) y `reporte_problema`; `compania.plan` de ENUM a VARCHAR(40) con FK a `plan.codigo`; `contacto_solicitud.plan_interes`; `empresa.tipo_entidad`: `grupo SENA` → `institucion` (las filas se convierten).
- `npm run db:migrar` ahora ejecuta todas las migraciones pendientes en orden (nuevo `migrar.js`); `--verificar` informa sin cambiar nada.

### Compatibilidad y migración
- Bases 1.0.0.0 o 2.0.x: respaldo + `npm run db:migrar` (aditiva e idempotente). Verificado: base 1.0.0.0 con datos → 2.1.0 queda idéntica a una instalación nueva y sin pérdida de filas. Reversa: restaurar el respaldo.
- Los datos y rutas existentes siguen funcionando. **Cambios de comportamiento a tener en cuenta:** las solicitudes «Grupo SENA» pasan a «Institución»; «Empresas» ya no incluye instituciones; el soporte público desaparece (quien no pueda iniciar sesión usa el centro de ayuda).

### Pruebas
- Backend: 54 unitarias, 16 de BD, integración multisede (292), compañías (127), **planes/instituciones/reportes (129, nueva)**, perfil (77), correo (63) y seguridad (124). Frontend: 167 pruebas (28 nuevas). Una prueba detectó que los campos del formulario de planes perdían el foco al escribir; corregido.

### Pendiente / limitaciones
- Sin envío de correo al recibir contactos o reportes (se guardan y el Supervisor los atiende en su bandeja). Quien no puede iniciar sesión no puede reportar desde el panel. Pruebas ejecutadas sobre MariaDB 10.11 (MySQL 8.4 es la versión objetivo).

---

## 2.0.0.1 — Corrección del build de respaldos — 2026-12-12
**Versión anterior:** 2.0.0.0 · **Nueva versión:** 2.0.0.1 (`2.0.0` en `package.json`). Revisión: sin cambios de código, de base de datos ni de migración.
- **Corregido (despliegue):** `backup/Dockerfile` ejecutaba `microdnf install -y tar gzip openssl findutils coreutils`; en `mysql:8.4` (Oracle Linux 9) ya existe `coreutils-single` y el solver aborta con «coreutils conflicts with coreutils-single», lo que hacía fallar `docker compose up --build` completo. Ahora se instalan solo `tar gzip openssl findutils gawk grep` (sin `coreutils` y sin dependencias opcionales; si ya están instalados, microdnf no hace nada) y el build comprueba que existan todas las herramientas de `backup.sh`; si faltara alguna falla en el build, no en el primer respaldo.
- El fallo ya existía en 1.0.0.0 (el servicio `backup` se construía igual); se hizo visible al redesplegar desde cero.
- Migración: la misma de 2.0.0.0 (`npm run db:migrar`); no hay pasos nuevos.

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
