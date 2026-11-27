# MAYZER — Historial de cambios

> **Versiones internas vs. versión de lanzamiento.** Los números de este historial (Beta 0.0.0, 1.0.0 … 11.0.0, 13, 14, 1.1.1, etc.) son **versiones internas de desarrollo**: sirvieron para ordenar el trabajo por fases y **no son versiones publicadas**. La única versión de lanzamiento es **1.0.0.0** (ver `NOTAS_DE_VERSION.md`).

Versionado: **Beta 0.0.0** es la línea base (`MAYZER-main`); cada fase entregada incrementa el número mayor (`1.0.0` … `11.0.0`) y las correcciones intermedias usan el formato `fase.sub.parche` (por ejemplo `2.1.0`, `6.0.3`, `9.0.1`). La versión que muestra la aplicación («Acerca de» y `/api/health`) sale de `package.json` y hoy es **11.0.0**.

> **Qué tan firme es cada entrada.** Las fases **6.0.2–6.0.4, 7, 8, 9, 9.0.1 y 10** se documentan con los informes de resultados que entregó cada una. Las fases **1 a 5 y 6, 6.0.1** solo conservan el *alcance solicitado* (el prompt de trabajo), no su informe de resultados; se indica «alcance solicitado» y lo que el código actual confirma. La **Fase 11** se documenta con evidencia reproducible propia (ver `INFORME_FASE11.md`).

## Resumen

| Versión | Tema | Tipo | Evidencia disponible |
|---|---|---|---|
| Beta 0.0.0 | Base `MAYZER-main` | Línea base | Código |
| 1.0.0 | Optimización inicial | Calidad | Alcance solicitado |
| 2.0.0 | Multiusuario / multisede | Arquitectura | Alcance solicitado + pruebas multisede |
| 2.1.0 | Corrección del flujo de login y formulario público | Corrección | Alcance solicitado |
| 2.2.0 | Administrador + sede en un solo formulario | Funcionalidad | Alcance solicitado |
| 3.0.0 | Auditoría de sede y sistema de correos | Funcionalidad | Alcance solicitado + `correo.test.js` |
| 3.0.1 | Cifrado, codificación, dependencias, solo `schema.sql`/`seed.sql` | Estabilización | Alcance solicitado + `crypto`/`db` |
| 4.0.0 | Perfil y cambio de contraseña | Seguridad/UX | Alcance solicitado + `perfil.test.js` |
| 4.0.1 | Navegación: perfil/cerrar sesión en la topbar | UX | Alcance solicitado |
| 4.0.2 | Roles ADMIN / INSTRUCTOR / SUPERVISOR y permisos | Seguridad | Alcance solicitado |
| 5.0.0 | Lugares recientes para eventos | Funcionalidad | Alcance solicitado + `lugar.test.js` |
| 6.0.0 | Sistema visual responsivo de listados y desplegables | UI | Alcance solicitado |
| 6.0.1 | Responsividad móvil del formulario público | Corrección | Alcance solicitado |
| 6.0.2 | Error `contains(window)` en `Select.jsx` | Corrección | Informe de resultados |
| 6.0.3 | `<select>` nativo en móvil, espacio inferior, `100dvh` | Corrección | Informe de resultados |
| 6.0.4 | Espacio inferior móvil 120 → 200 px | Corrección | Informe de resultados |
| 7.0.0 | Página de inicio y «Acerca de» | Funcionalidad | Informe de resultados |
| 8.0.0 | Accesibilidad por teclado del formulario público | Accesibilidad | Informe de resultados |
| 9.0.0 | Reportes simplificados y respaldos del Supervisor | Funcionalidad | Informe de resultados |
| 9.0.1 | Exportación PDF colgada (`ECONNRESET`) | Corrección | Informe de resultados |
| 10.0.0 | Auditoría y refactorización estructural | Mantenibilidad | Informe de resultados |
| **11.0.0** | **Auditoría de seguridad, pruebas de penetración y endurecimiento** | **Seguridad** | **`INFORME_FASE11.md` + `backend/tests/seguridad`** |
| 12.0.1 (sin cambio de versión en `package.json`) | Gestión de países y ciudades (solo SUPERVISOR); país y ciudad en desplegables al crear administradores | Funcionalidad | Pruebas multisede, unitarias y Vitest |
| 13.0.0 (sin cambio de versión en `package.json`) | Endurecimiento del esquema de BD: integridad de inscripciones, historial protegido, privacidad de registros, índices | Integridad / Seguridad | Pruebas db, unitarias, correo y seguridad; actualización probada sobre una base antigua |
| 14.0.0 (sin cambio de versión en `package.json`) | Esqueletos de carga (skeleton screens) en listados, panel, reportes y modales | UX / Accesibilidad | Vitest (+9), build y revisión visual en Chromium |

---

## Beta 0.0.0 — Línea base (`MAYZER-main`)
Sistema de gestión de formación del SENA Centro Industrial de Palmira. Frontend React + Vite; backend Node/Express con MySQL. Roles `ADMIN`, `INSTRUCTOR` y `SUPERUSUARIO` (este último se renombra en 4.0.2). Entidades: ciudad, usuario, empresa, instructor, curso, solicitud, aspirante (con datos médicos, de contacto y laborales), grupo, inscripción, evento, lugar, `correo_log` y `auditoria_log`. Datos sensibles cifrados con AES-256-CBC. Esquema evolucionado mediante migraciones.

## 1.0.0 — Optimización inicial *(alcance solicitado)*
Auditoría de estructura, dependencias, rutas, controladores, consultas SQL y duplicación; mejoras de bajo riesgo con beneficio verificable, sin cambiar arquitectura, tecnologías, diseño ni funcionalidades; distinguir problemas confirmados de oportunidades.

## 2.0.0 — Multiusuario / multisede *(alcance solicitado; el código actual lo confirma)*
- **Sede** como entidad propia (distinta de ciudad, empresa, usuario y aspirante); una ciudad tiene varias sedes; usuarios y solicitudes pertenecen a una sede; el aspirante hereda la sede por su solicitud.
- Formulario público: Ciudad → Sede → formulario → enviar. El login sigue siendo solo usuario + contraseña.
- Aislamiento por sede **en el backend** (protección frente a IDOR/BOLA y manipulación de `sede_id`).
- Seeds con varias sedes para probar el aislamiento.

### 2.1.0 — Corrección del flujo de navegación *(alcance solicitado)*
Quitar la selección de ciudad/sede del login; el formulario público empieza por ciudad y luego sede; el backend valida que la sede pertenezca a la ciudad.

### 2.2.0 — Administradores y sedes *(alcance solicitado)*
El supervisor crea **sede + administrador en un único formulario**; regla de **un administrador por sede** validada en backend; desactivar al administrador deja la sede sin recibir solicitudes, sin borrar nada.

## 3.0.0 — Sede y sistema de correos *(alcance solicitado)*
Auditoría de la tabla `sede` y del servicio de correo (SMTP, plantillas, registro). Nuevo correo de **curso finalizado**: solo cuando el grupo termina realmente, sin duplicados y respetando la sede.

### 3.0.1 — Auditoría y modernización *(alcance solicitado)*
Errores de `descifrar: formato inválido` (formato versionado, AES-GCM para datos nuevos y compatibilidad con el CBC heredado); texto dañado (`rodrÃguez`) y `utf8mb4`; dependencias estables de 2026; **eliminación de las migraciones**: la base se define solo con `schema.sql` + `seed.sql`; auditoría general de seguridad.

## 4.0.0 — Perfil y contraseña *(alcance solicitado; detalle técnico en el anexo)*
Icono de perfil en la topbar → editar nombre, teléfono y correo; cambio de contraseña con política de sesiones y refresh tokens; el backend identifica al usuario por el token y no permite tocar rol ni sede.
### 4.0.1 — Limpieza de navegación *(alcance solicitado)*
«Perfil» e «Información» salen del navbar lateral y quedan en la topbar; el botón de cerrar sesión pasa a la topbar; «Administradores» sale del menú del ADMIN.
### 4.0.2 — Menús, roles y permisos *(alcance solicitado)*
Roles oficiales: **ADMINISTRADOR, INSTRUCTOR y SUPERVISOR** (SUPERUSUARIO no existe). El SUPERVISOR solo gestiona administradores; el ADMIN no accede a esa gestión ni por URL ni por API. Separación real en rutas del frontend y middleware del backend.

## 5.0.0 — Lugares recientes para eventos *(alcance solicitado; detalle técnico en el anexo)*
Seleccionar o crear un lugar desde el formulario del evento sin perder datos; lugares recientes según eventos reales; sin duplicados por normalización; los lugares usados en eventos históricos no se borran (se desactivan o se bloquea la eliminación); aislamiento por sede.

## 6.0.0 — Diseño responsivo de listados y desplegables *(alcance solicitado; detalle en el anexo)*
Sistema de estilos propio y centralizado para tablas, listados y selectores (`Select.jsx`), responsivo en teléfono, tableta y escritorio.
### 6.0.1 — Responsividad móvil del formulario público *(alcance solicitado)*
Desplegables de ciudad/sede que atenuaban la pantalla sin mostrar opciones; scroll que no llegaba al botón «Siguiente»; topbar que no se adaptaba a pantallas pequeñas.
### 6.0.2
**Causa:** el listener `reubicar` llamaba `contains()` con `window` en eventos `resize` (TypeError, introducido en 6.0.1). **Corrección:** solo se llama a `contains()` si el origen es un `Node`; prueba de regresión. 41 pruebas y build OK. El usuario reportó que **seguía igual**.
### 6.0.3
Sin causa reproducible, ciudad y sede usan el `<select>` **nativo** en pantallas ≤ 640 px; espacio bajo el último botón 56 → 120 px; `100dvh`; animación de la hoja inferior solo de opacidad. 42 pruebas OK. Quedó pendiente validar en un celular real.
### 6.0.4
Un solo cambio de CSS: el espacio inferior en móvil sube de 120 a 200 px más el margen seguro. No se re-ejecutaron build ni pruebas.

## 7.0.0 — Página de inicio y «Acerca de»
Ruta `/` pública («Iniciar sesión» y «Solicitar curso»); ruta `/acerca-de` solo para el administrador (información, tecnologías, privacidad, contacto); rutas desconocidas redirigen a `/`. 55 pruebas OK; sin tocar backend, BD ni login. Pendientes de datos oficiales (marcados «Pendiente de confirmar» en `frontend/src/config/acercaDe.js`) y validación jurídica de los textos legales.

## 8.0.0 — Accesibilidad por teclado del formulario público
Flechas, Enter, Tab, Shift+Tab y Escape en todo el formulario. Corregidos: tarjetas de aspirantes (`div` → botón), etiquetas sin asociar, foco perdido al cambiar de paso. Añadidos: foco visible, errores anunciados, «Saltar al contenido», nombres accesibles en botones de solo ícono. 202 verificaciones E2E en Chromium y 66/66 en Vitest. Límite: sin lectores de pantalla, Safari ni Firefox.

## 9.0.0 — Reportes y respaldos
**Reportes:** un menú «Exportar» reemplaza 8 botones (dos descargaban algo distinto de su tarjeta); atajos de periodo, variación frente al periodo anterior, ocupación de cupos, gráficos en pestañas y «Reintentar». **Respaldos (solo Supervisor):** contenedor `backup` aparte (único con la clave root de MySQL), base + documentos cifrados con AES-256, al arrancar / diario 02:00 / manual, verificación por restauración en base temporal, retención 14 días con mínimo de 3 buenos, semáforo de estado, descarga con contraseña y auditoría. Variable obligatoria `BACKUP_PASSPHRASE`. 83/83 en Vitest. No se probó el Dockerfile ni MySQL 8.4.
### 9.0.1 — Exportación PDF
El PDF se enviaba mientras se generaba: si la BD fallaba, la conexión quedaba colgada. Ahora se arma completo antes de enviarse (500 limpio si falla); keep-alive más largo; causa visible en errores no capturados. Prueba `reporte.pdf.test.js`.

## 10.0.0 — Auditoría y refactorización estructural
`correo.service.js` (479 líneas) se separó en transporte SMTP, plantillas y servicio de envío. Código muerto eliminado: `ROL_LABEL`, `EST_SECCION`, `estadisticas`, el parámetro `colorAcento`, un import sin uso y CSS sin uso en 14 módulos. Un error propio detectado por ESLint (`_transporter`) se corrigió con `reiniciarTransporte()`. Línea base y resultado final: backend 39/39, frontend 83/83, integración 192/77/60. No se dividieron los archivos grandes.

---

## 11.0.0 — Auditoría de seguridad, pruebas de penetración y endurecimiento

Ciclo aplicado: **auditar → atacar → detectar → corregir → probar → verificar.** Primero se ejecutó la suite de ataques (`backend/tests/seguridad/seguridad.test.js`) contra el código de la Fase 10 sin tocar (**93 correctas, 32 fallidas**); después de las correcciones, la misma suite pasa **124/124** y la regresión (multisede 192, perfil 77, correo 60, unitarias 34, BD 11, frontend 83, E2E de teclado 202) se mantiene. El detalle de cada hallazgo (pasos, impacto, causa raíz, corrección y evidencia) está en **`INFORME_FASE11.md`**.

**Vulnerabilidades y defectos corregidos**
- **F-06 (alta, solo despliegue Docker):** el puerto 3001 del backend estaba publicado con `TRUST_PROXY=1`; quien llegara directo podía falsear `X-Forwarded-For` y saltarse los límites de intentos. Ahora el backend solo se expone dentro de la red de Docker.
- **F-07:** fuerza bruta distribuida (IP rotativas) contra una misma cuenta no se frenaba. Nuevo límite por cuenta (30 fallos / 15 min).
- **F-01 / F-02:** el refresh token no rotaba y se aceptaba también por el cuerpo. Ahora solo por cookie httpOnly y con rotación (el token usado caduca a los 30 s).
- **F-14:** el login aceptaba arreglos como credenciales (`["usuario"]`). Ahora exige texto.
- **F-05:** entradas con tipo inesperado en el formulario público, contraseñas y campos de instructor producían errores 500 y dejaban PDF huérfanos en disco. Validación de forma y tamaño antes de las reglas de negocio y limpieza de archivos ante cualquier excepción.
- **F-10:** pre-aprobaciones simultáneas del mismo aspirante procedían todas (7 de 8) y duplicaban correos. Transición atómica.
- **F-09:** asignación a grupo ahora en una transacción con el grupo bloqueado (no se reprodujo el exceso de cupo en la prueba; se endureció de forma preventiva).
- **F-08:** el cupo del grupo aceptaba negativos, cero, decimales o 10⁹, y fechas incoherentes devolvían 500. Validación en backend.
- **F-11 / política de contraseñas:** cuentas de instructor con correo/usuario inválidos; contraseñas de administradores e instructores ahora con la política del perfil (8–72 bytes, letra y número).
- **F-04 / F-15:** parámetros inválidos (`limit=abc`, `estado=a&estado=b`, ids no numéricos) provocaban 500 y `NaN` en SQL; el resumen reflejaba el periodo recibido. Normalización y validación.
- **F-03:** la API ahora responde `Cache-Control: no-store`.
- **F-12:** límite por usuario en las exportaciones (40 / 10 min).
- **F-13:** nginx sin CSP, Permissions-Policy ni `server_tokens off`; además, los `add_header` de los `location` anulaban los del `server`. Cabeceras centralizadas e incluidas en cada bloque; CSP verificada con 0 violaciones en el flujo de la aplicación y descargas Excel/PDF.

**Organización de pruebas.** `backend/tests/` se reordena en `unit/`, `integracion/` y `seguridad/`, con el orquestador `tests/ejecutar_integracion.sh` (`npm run test:integracion`). Nueva `unit/validaciones.test.js`.

**Metadatos.** Versión `11.0.0` en `backend` y `frontend`; autoría «Bryan David López Campos» en `package.json` y en «Acerca de» (identificación textual: **no es una firma digital**). Se añaden `MAYZER_CONTEXT.md`, `INFORME_FASE11.md` y este historial.

**Cambios de comportamiento a tener en cuenta:** el refresh token ahora rota (la sesión se renueva 7 días desde cada renovación en lugar de 7 días fijos desde el login); las contraseñas nuevas de instructores y administradores deben tener letra y número; cupo y fechas de grupo se validan; el backend de Docker ya no responde en el puerto 3001 del anfitrión (usa el puerto 80 de nginx).

---

## Anexo — Detalle técnico por fase (conservado del README anterior)

#### Perfil y contraseña (Fase 4)
El icono de perfil de la barra superior abre **Mi perfil**: datos personales y cambio de contraseña.

| Endpoint | Qué hace |
|---|---|
| `GET /api/perfil` | Datos del usuario autenticado (la identidad sale del token; nunca se envía un id). |
| `PATCH /api/perfil` | Edita `nombre_completo`, `email` y, solo INSTRUCTOR, `telefono`. Lista blanca estricta: cualquier otro campo (rol, sede, estado, usuario, id…) responde 400. |
| `POST /api/perfil/password` | Requiere contraseña actual, nueva y confirmación. Máx. 8 intentos con la actual incorrecta cada 15 min por cuenta. |

**Política de sesiones al cambiar la contraseña** (también aplica cuando la cambia un administrador): se revocan todos los refresh tokens del usuario; los access tokens emitidos antes dejan de valer de inmediato (el JWT lleva una huella de la contraseña vigente, claim `pv`); el dispositivo desde el que se cambia recibe una sesión nueva y sigue conectado. Los access tokens anteriores a esta política (sin `pv`) valen hasta expirar (15 min como máximo).
El teléfono solo existe en el modelo de instructores (`instructor.telefono`); ADMIN y SUPERVISOR no tienen teléfono. El correo no se usa para iniciar sesión (se entra con el usuario) y no hay recuperación de contraseña por correo.

#### Lugares de eventos (Fase 5)

Catálogo de lugares por sede, gestionado desde el formulario de crear/editar clases (Calendario). Sin cambios de esquema: usa `lugar.activo` y las claves/triggers de sede existentes.

| Endpoint (solo ADMIN, alcance = su sede) | Descripción |
|---|---|
| `GET /api/lugares?todos=1&q=` | Catálogo (por defecto solo activos) con `total_eventos`, `total_grupos`, `ultimo_uso` |
| `GET /api/lugares/recientes?limit=5` | Lugares activos usados en eventos de los últimos 90 días o futuros, ordenados por el evento programado/modificado más reciente |
| `POST /api/lugares` | Crea un lugar en la sede de la sesión; duplicados (sin tildes/mayúsculas/espacios) → 409 |
| `PATCH /api/lugares/:id/activar` · `/desactivar` | Un lugar desactivado no se ofrece para eventos nuevos; los eventos históricos lo conservan |
| `DELETE /api/lugares/:id` | Solo si no tiene eventos ni grupos; si los tiene, 409 y se sugiere desactivar |

Al crear un evento el lugar debe ser de la sede del grupo y estar activo; al editar, el evento puede conservar su lugar aunque se haya desactivado.

#### Sistema visual de listados y menús (Fase 6)

Estilos y componentes compartidos; ninguna página define su propio `<select>` ni su propio scroll de tabla.

| Pieza | Ubicación | Qué hace |
|---|---|---|
| `Select` | `components/common/Select.jsx` + `styles/ui-select.css` | Reemplaza al `<select>` nativo con la misma API (`<option>`, `<optgroup>`, `name`, `value`, `onChange(e)`, `disabled`). Escritorio/tablet: lista flotante que se abre hacia arriba si abajo no cabe y nunca sale de la pantalla. Móvil (≤ 640 px): hoja inferior con áreas táctiles de 44 px. Teclado completo y ARIA (`combobox`/`listbox`). |
| `ResponsiveTable` | `components/common/ResponsiveTable.jsx` + `styles/tables.css` | Envuelve cualquier `<table>`. `mode="stack"` (defecto): scroll horizontal controlado con sombras en tablet y tarjetas con etiquetas en móvil. `mode="scroll"`: siempre tabla con scroll. `minWidth` ajusta el ancho mínimo de la tabla. |
| Variables de campo | `--ui-field-bg`, `--ui-field-border`, `--ui-field-radius`, `--ui-field-h`… | Permiten adaptar el aspecto por contexto (p. ej. formulario público en `formpublico.css`). |

Para una tabla nueva: `<ResponsiveTable minWidth={800}><table>…</table></ResponsiveTable>`. Para un selector nuevo: `<Select …>` con `<option>` como hijos.

#### Página de inicio y «Acerca de» (Fase 7)

Rama de trabajo prevista: `feature/fase-7-inicio-acerca-de`. Solo frontend; no hay cambios en backend, base de datos ni API.

| Ruta | Acceso | Qué es |
|---|---|---|
| `/` | Pública | Página de inicio (`pages/public/Landing.jsx`). Botones **Iniciar sesión** → `/login` y **Solicitar curso** → `/solicitud`. Si ya hay sesión, muestra además «Ir a mi panel» (`/inicio`). |
| `/acerca-de` | Solo ADMIN (el resto vuelve a `/inicio`) | Información general, tecnologías, versión, autoría, privacidad, condiciones, derechos y contacto (`pages/admin/AcercaDe.jsx`). Enlace «Acerca de» en la navbar del administrador (grupo INFORMACIÓN). |
| `/login`, `/solicitud`, `/inicio` y demás | Sin cambios | — |

Cambios de comportamiento: antes `/` redirigía a `/inicio` (y de ahí a `/login` sin sesión); ahora `/` es la página pública y las rutas desconocidas (`*`) redirigen a `/`. El layout protegido pasó a ser una ruta sin `path` (las URL de los módulos no cambian).

**Datos institucionales:** se editan en un solo archivo, `frontend/src/config/acercaDe.js`. Todo valor `null` se muestra como «Pendiente de confirmar»; la lista `PENDIENTES` resume lo que falta validar. La versión sale de `frontend/package.json`.

**Pendiente de confirmar antes de publicar:** entidad titular/responsable de datos, canales de contacto (correo, teléfono, dirección, horario, plazos), plazos de conservación, terceros/encargados, texto definitivo de política y condiciones (validación jurídica), desarrollador/año/licencia y esquema de versionado.

**Pruebas añadidas** (`frontend/tests`): `paginasFase7.test.jsx` (contenido, botones, sin contactos inventados), `rutasFase7.test.jsx` (rutas y permisos por rol con la `App` real) y ampliación de `navRoles.test.jsx`.

#### Accesibilidad con teclado del formulario público (Fase 8)

Rama de trabajo prevista: `feature/fase-8-accesibilidad-teclado`. Solo frontend; sin cambios en backend, API, rutas, validaciones ni en el contenido enviado.

**Problemas encontrados y corregidos**

| Problema | Corrección |
|---|---|
| La cabecera de cada aspirante era un `div` con `onClick`: no recibía foco ni se activaba con teclado (el aspirante 2 en adelante era inalcanzable). | Ahora es un `<button>` con `aria-expanded`/`aria-controls`; Enter y Espacio pliegan/despliegan. |
| Las `<label>` no estaban asociadas a sus campos. | `htmlFor`/`id` en todos los campos; `aria-required` en los obligatorios (el `*` queda oculto a lectores). |
| «Tipo de perfil» eran botones sueltos. | `radiogroup`: Tab entra/sale del grupo; ↑ ↓ ← → mueven y seleccionan (con vuelta), Inicio/Fin, Espacio selecciona, **Enter confirma y avanza**. |
| Al cambiar de paso el foco caía al `<body>`. | El foco pasa al título de la nueva pantalla; en el éxito, al mensaje «¡Solicitud enviada!». |
| Los errores no se anunciaban ni llevaban al campo. | `role="alert"`; el foco va al primer campo con error (`aria-invalid` + `aria-describedby`), desplegando la tarjeta del aspirante si estaba plegada. Errores de servidor: foco al mensaje. |
| Enter en el paso 2 no hacía nada. | El paso 2 es un `<form>`: Enter en un campo = «Siguiente» (valida y avanza). |
| Alta/baja de aspirantes perdía el foco. | El foco pasa a la nueva tarjeta / a la anterior; aviso `aria-live`. |
| Botones solo-icono sin nombre («X», papelera). | `aria-label` descriptivos. |
| Foco poco visible (halo al 12 %). | Anillo naranja oscuro `#c2410c` (contraste ≥ 5:1) en botones, enlaces, opciones, campos, desplegables y cabeceras; opción activa de las listas con marca lateral. |
| El aviso «Certificado SENA» no se podía descartar. | Escape lo descarta (WCAG 1.4.13). |
| — | Enlace «Saltar al contenido» y `role="main"`; indicador «Paso N de 3» para lectores de pantalla. |

**Teclas del desplegable (`Select`)**: ↑/↓ abren y recorren · Inicio/Fin · Enter/Espacio abren y confirman · Escape cierra sin cambiar y devuelve el foco · **Tab/Shift+Tab confirman la opción resaltada y siguen** (patrón select-only combobox de WAI-ARIA) · letras buscan. ←/→ no hacen nada a propósito (en una lista vertical no tienen significado y cambiarían el valor sin que se note). En móvil, ciudad y sede siguen usando el selector nativo del sistema.

**Pruebas**
- `frontend/tests/tecladoFormulario.test.jsx` (Vitest, 11 pruebas): radiogroup, acordeón, etiquetas, Select y un recorrido completo del formulario solo con teclado.
- `frontend/tests/e2e/formulario_teclado.e2e.py` (Playwright + Chromium, 202 verificaciones en 3 escenarios: escritorio, escritorio con error de servidor y móvil 375 px): recorrido completo sin un solo clic. Uso: `npm run build && npx vite preview --port 4173` y luego `python3 tests/e2e/formulario_teclado.e2e.py` (requiere `pip install playwright && playwright install chromium`; no se añadió ninguna dependencia al proyecto).
- Resultado: 66/66 en Vitest (55 previas + 11 nuevas), 202/202 en el E2E (3 corridas seguidas) y compilación correcta.

**Límites conocidos**: no se probó con un lector de pantalla real (NVDA/JAWS/VoiceOver) ni en Safari/Firefox; el selector de archivos es el diálogo nativo del sistema (se abre con Enter pero su interior depende del sistema operativo). Con teclado virtual móvil no se verificó.

#### Reportes más simples y respaldos del Supervisor (Fase 9)

#### Reportes (`/reportes`, ADMIN)
| Antes | Ahora |
|---|---|
| 8 puntos de descarga repartidos por la pantalla; dos descargaban algo distinto de lo que mostraba su tarjeta («Cursos más solicitados» bajaba solicitudes; «Empresas con más aspirantes» bajaba todos los aspirantes). | **Un solo menú «Exportar»** (Aspirantes, Solicitudes, Grupos en PDF/Excel; Empresas en Excel; todo en ZIP). Ya no hay botones sueltos. |
| Periodo solo con año + mes. | Atajos **Este mes · Mes pasado · Este año** (además de año/mes). |
| Cifras sueltas. | Cada indicador muestra la **variación frente al periodo anterior** (mes previo o año previo) y se añade la **ocupación de cupos**. Se muestran también solicitudes «en revisión» y grupos «programados» (la API ya los devolvía y no se usaban). |
| Tres tarjetas de gráficos (dos casi iguales de empresas). | Un bloque con pestañas **Cursos / Empresas** (empresas por solicitudes o por aspirantes) junto a la tabla de estados. |
| Un fallo de carga solo decía «no se pudieron cargar». | Mensaje con **Reintentar**; si el usuario cambia de periodo rápido, gana siempre la última respuesta. |

Backend: `GET /api/reportes/resumen` añade `ocupacion` y `anterior` (los campos existentes no cambian). La función pura `periodoAnterior` está en `utils/reporte.validacion.js`.

#### Respaldos (`/respaldos`, solo SUPERVISOR)
Los respaldos **no** los hace el backend: los hace un contenedor aparte, `backup` (`/backup`), basado en `mysql:8.4` para tener `mysqldump` de la misma versión del servidor. Solo ese contenedor conoce la clave root de MySQL.

- **Qué guarda:** volcado completo de la BD (`--single-transaction`, rutinas, triggers, eventos) **y** los documentos subidos (`/app/uploads`), en un `.tar.gz` cifrado con AES-256 (`BACKUP_PASSPHRASE`).
- **Cuándo:** uno al arrancar si no hay ninguno, uno diario a `BACKUP_HORA` (por defecto 02:00, zona `America/Bogota`; si falla reintenta cada 30 min hasta 4 veces) y los que pida el Supervisor con «Respaldar ahora».
- **Cómo se asegura que sirve:** tras crear cada respaldo, el servicio lo **abre con la clave**, comprueba que el volcado esté completo, lo **restaura en una base temporal**, compara el número de tablas con la base real y la borra. Solo un respaldo que pasa todo eso cuenta como «verificado».
- **Retención:** `BACKUP_RETENCION_DIAS` (14) pero **nunca menos de `BACKUP_MINIMO` (3) respaldos buenos**, aunque sean viejos. La limpieza ocurre solo después de un respaldo nuevo y verificado.
- **La ventana** muestra un semáforo (verde/ámbar/rojo) con el último respaldo verificado, el estado del servicio (latido cada 10 s; si deja de latir se pone en rojo), programación, cifrado, espacio libre e historial. El panel de inicio del Supervisor repite el aviso. Descargar exige **volver a escribir la contraseña** (límite de 8 intentos fallidos por 15 min) y toda acción queda en `auditoria_log` (`respaldo`: `SOLICITAR`, `DESCARGAR`, `DESCARGA_DENEGADA`).
- **Lo que la ventana NO hace a propósito:** restaurar. Es un procedimiento manual (ver `database/README.md` → «Restaurar un respaldo»), porque restaurar reemplaza todos los datos actuales.
- **Lo que debes hacer tú:** guardar `BACKUP_PASSPHRASE` y `ENCRYPTION_KEY` fuera del servidor, y **descargar un respaldo cada semana a otro equipo**: los archivos del volumen `mayzer_backups` viven en el mismo disco que la base de datos.

Archivos nuevos: `backup/Dockerfile`, `backup/backup.sh`, `backend/src/{utils/respaldo.utils.js, controllers/respaldo.controller.js, routes/respaldo.routes.js}`, `frontend/src/{pages/admin/Respaldos.jsx, services/respaldo.service.js, utils/respaldo.js}`. Variables nuevas: `BACKUP_PASSPHRASE` (obligatoria), `BACKUP_HORA`, `BACKUP_RETENCION_DIAS`, `BACKUP_MINIMO`, `BACKUP_TZ` (ver `.env.docker.example`).

**Pruebas:** `backend/tests/respaldo.utils.test.js` (semáforo, ids, rutas manipuladas, cola), `frontend/tests/{reportes,respaldos}.test.jsx`; 83/83 en Vitest. `backup.sh` se probó de punta a punta contra una base real con el `schema.sql` y `seed.sql` del proyecto (respaldo inicial y manual, cifrado, clave incorrecta, fallo de `mysqldump`, retención con respaldos viejos, restauración), y el controlador contra la misma base (contraseña incorrecta, descarga byte a byte, 202/409/503, auditoría). **No se probó con Docker real** (ver «Primer arranque» abajo).

**Primer arranque:** `docker compose up -d --build`, luego `docker compose logs -f backup`: debe aparecer «Respaldo … listo y verificado» en pocos segundos y la ventana debe ponerse en verde. Comprueba la hora con `docker compose exec backup date` (si falta la zona horaria del contenedor, la hora programada será UTC).

**Cambio menor:** `frontend/tests/vitest.config.mjs` tenía una ruta absoluta fija (`/home/claude/f4/...`); ahora es relativa y las pruebas corren desde cualquier carpeta.

#### Fase 9.0.1 — corrección de `read ECONNRESET` al exportar el PDF
Síntoma: en la consola de Vite, `http proxy error: /api/reportes/exportar/pdf?...  Error: read ECONNRESET`.

- **Defecto encontrado y corregido** (`reporte.controller.js → exportarPDF`): el PDF se enviaba *mientras* se generaba (`doc.pipe(res)` antes de consultar la BD). Si una consulta fallaba a mitad de camino, el PDF ya había empezado a salir (cabeceras 200 ya enviadas), el `catch` no podía responder con un error y la conexión quedaba **abierta o cortada** — el navegador veía una descarga colgada. Ahora el PDF se arma completo en memoria y solo entonces se envía, con `Content-Length`; si algo falla, el cliente recibe un `500` JSON limpio. Los dos ZIP, si fallan cuando ya iban en camino, cortan la conexión de forma explícita en lugar de quedarse esperando.
- **Servidor** (`index.js`): `keepAliveTimeout` 65 s y `headersTimeout` 66 s (Node cierra por defecto a los 5 s las conexiones inactivas, y el proxy de Vite/nginx puede reutilizar una justo entonces); y un monitor `uncaughtExceptionMonitor` que imprime la traza completa si el proceso muere por un error no capturado.
- **Pruebas:** `backend/tests/reporte.pdf.test.js` (la 2.ª prueba falla con el código anterior: la respuesta nunca terminaba; pasa con el nuevo). Comprobado por HTTP contra la API real con los datos de demo: PDF de aspirantes, solicitudes y grupos (200, `Content-Length` correcto, terminan en `%%EOF`), Excel y ZIP, y 9 peticiones seguidas reutilizando la conexión con pausas de ~5 s, sin errores. `npm test` en `backend` ahora incluye `respaldo.utils` y `reporte.pdf`.
- **Importante:** con los datos de demo no logré reproducir el `ECONNRESET` por mí mismo; el defecto de arriba sí lo reproduje con una falla simulada de la BD. Otra causa posible es el modo `npm run dev` (`node --watch`): reinicia el backend al guardar o reemplazar cualquier archivo, y una petición en curso en ese instante se corta con ese mismo mensaje. Si vuelve a aparecer con el backend quieto, la consola del backend ahora mostrará el error real (`[reporte.exportarPDF …]` o `[FATAL …]`).
- Arreglo menor: el script `test:lugar` de `backend/package.json` ejecutaba por error otros archivos de prueba.

---

## Fase 12.0.1 — Listados de países y ciudades *(alcance acotado)*
- **Panel del SUPERVISOR:** nueva sección «Países y ciudades» (`/ubicaciones`) para crear, editar y eliminar países y ciudades. Cada ciudad pertenece a un país elegido de una lista. No se elimina una ciudad en uso por sedes o empresas ni un país con ciudades. **ADMIN e INSTRUCTOR no tienen acceso** (ni en la navegación ni en la API: 403).
- **Alta de administrador+sede (SUPERVISOR):** país y ciudad en desplegables dependientes. El backend exige `sede.ciudad_id` y rechaza texto libre.
- **API:** `/api/ubicaciones/{paises,ciudades}`, solo SUPERVISOR, con auditoría de altas, cambios y bajas.
- **BD:** tabla `pais` y clave foránea `ciudad.pais → pais.nombre` (`ON UPDATE CASCADE`, `ON DELETE RESTRICT`). Instalaciones existentes: ver `database/README.md`.
- **Sin cambios:** diseño general, respaldos, arquitectura y demás funcionalidades.

---

## Fase 13.0.0 — Endurecimiento del esquema de BD *(alcance acotado, sin cambios de interfaz)*
Origen: revisión de `schema.sql`. Se aplicaron solo los puntos de bajo riesgo; el resto queda pendiente (ver abajo).
- **Inscripciones:** `trg_inscripcion_bi` ahora exige además que el grupo sea del **mismo curso** que pidió la solicitud del aspirante (la API ya lo exigía; ahora lo respalda la BD), y el nuevo `trg_inscripcion_bu` revalida sede y curso al cambiar `aspirante_id` o `grupo_id`. El cupo no se tocó: la API ya lo valida con transacción y `FOR UPDATE`.
- **Historial protegido:** `ON DELETE CASCADE` → `RESTRICT` en `aspirante.solicitud_id`, `inscripcion.aspirante_id/grupo_id`, `evento.grupo_id` e `instructor_grupo_historial.instructor_id/grupo_id`. Solo el detalle del aspirante (médico, contacto, laboral) sigue cayendo con él.
- **Privacidad:** `correo_log.destinatario` se guarda enmascarado (`m***@dominio.com`) y `error_msg` sin direcciones completas (también en la consola del servidor); `correo_log.cuerpo` ya solo guardaba un resumen. `auditoria_log` pasa por `redactarSensibles` (contraseñas, hashes, tokens, documento, datos médicos); hoy los controladores ya no guardaban datos personales, esto lo vuelve una garantía. `auditoria_log.registro_id` ahora es `BIGINT UNSIGNED`.
- **Índices:** eliminados 8 redundantes (prefijos de otros) y nombrados explícitamente los índices de las FK compuestas de `grupo` y `solicitud`.
- **Estados duplicados:** eliminada `instructor.activo` (valor constante, un solo lector, sin uso en el frontend). La respuesta de `GET /api/instructores` ya no incluye ese campo. `empresa`, `curso` y `sede` conservan `activo` porque ahí sí se usa.
- **Seed:** los 3 registros de `correo_log` de demostración usan correo enmascarado (editados a mano en `seed.sql` y en `generar_seed.js`; no se regeneró el seed para no cambiar los valores cifrados).
- **Pruebas:** unitarias 44 (+6), BD 16 (+5), correo 63 (+3); multisede, perfil y seguridad sin cambios (la limpieza de seguridad ahora borra los aspirantes antes de su solicitud, por el `RESTRICT`). El SMTP simulado ahora nombra la dirección en el rechazo 550, como los servidores reales.
- **Instalaciones existentes:** procedimiento y consultas en `database/README.md` («Actualizar a la versión 13»), probado en MariaDB 10.11 sobre una base del esquema anterior con datos: sin pérdida de datos y estructura equivalente a una instalación nueva.
- **Pendiente (no incluido):** entidad `persona` separada de `aspirante`; historial de instructores con vigencia y varios instructores por grupo; `ciudad.pais` por texto y `departamento` sin tabla; teléfonos repetidos en el contacto de emergencia; catálogos para valores de texto libre; `activo`/`deleted_at` duplicados en `empresa` y `curso`; UNIQUE de `grupo.codigo` y de NIT con borrado lógico; `TIMESTAMP` vs `DATETIME`; retención de `auditoria_log` y `refresh_tokens`.

---

## Fase 14.0.0 — Esqueletos de carga *(solo frontend)*
- **Nuevo** `components/common/Skeleton.jsx` + `styles/skeleton.css`: `SkeletonTabla`, `SkeletonLineas`, `SkeletonPanel` y `SkeletonPagina`. Muestran la forma del contenido mientras llegan los datos.
- **Dónde:** tablas de Aspirantes, Solicitudes, Grupos, Administradores, Ubicaciones (países y ciudades) y Respaldos; panel de Inicio y primer render de Reportes; modales de detalle de aspirante, historial de instructor, solicitud y perfil; y el respaldo de carga diferida de rutas (`App.jsx`).
- **Sin parpadeo:** los esqueletos aparecen a los 150 ms (solo CSS); una respuesta rápida no muestra nada.
- **Accesibilidad:** contenedor `role="status"` + `aria-busy` con etiqueta para lectores de pantalla (los textos «Cargando …» se conservan); bloques `aria-hidden`; sin animación con `prefers-reduced-motion`.
- **Se conserva el spinner** en acciones puntuales (guardar, enviar) y en la carga inicial de sesión (`RutaProtegida`), donde aún no hay estructura de página que imitar.
- **Código muerto:** eliminadas 4 reglas CSS `.cargando` que ya nadie usaba.
- **Sin cambios:** backend, base de datos, API y lógica de las pantallas.
- **Pruebas:** Vitest 95 → 104 (12 archivos): estructura y accesibilidad de cada variante, esqueleto → contenido en dos páginas, contrato del CSS (150 ms y reduced-motion) y que las pantallas ya no usen el spinner para cargar datos. `vite build` correcto. Revisión visual en Chromium (brillo, retardo de 150 ms y reduced-motion verificados). **No** se probó en un celular real ni con lectores de pantalla.

## Preparación del lanzamiento — versión de lanzamiento 1.0.0.0
No es una fase de desarrollo: es el cierre para publicar. Versión pública única `1.0.0.0`; autoría y alias corregidos; dependencias actualizadas (0 vulnerabilidades en `npm audit`); Inter autoalojada (sin Google Fonts); página pública `/ayuda`; `backup.sh` sin seguir enlaces simbólicos (R-2); `LICENSE`, `SECURITY.md`, `THIRD_PARTY_LICENSES.md`, `NOTAS_DE_VERSION.md`, scripts de firma y verificación; documentos internos movidos a `docs/historial-interno/`. Detalle y limitaciones en `NOTAS_DE_VERSION.md`.
