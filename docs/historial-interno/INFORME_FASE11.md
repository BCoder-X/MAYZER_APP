# Informe Fase 11 — Auditoría de seguridad, pruebas de penetración controlada y endurecimiento de MAYZER

Fecha de ejecución: 17-oct-2026 · Base: `MAYZER_FASE10_1.ZIP` · Resultado: **versión 11.0.0**.
Entorno de pruebas: Node 22.22, MariaDB 10.11 local con una base desechable (`mayzer_db` de demostración), API en `127.0.0.1:3001` con `NODE_ENV=development`, `nginx 1.24` real para validar cabeceras y CSP, Chromium con Playwright. **Ningún dato de producción.** Los ataques los ejecuta una suite propia reproducible (`backend/tests/seguridad/seguridad.test.js`); no se usaron escáneres externos (ver sección 7).

## 1. Método
**Auditar → atacar → detectar → corregir → probar → verificar.** (1) Línea base con el código de la Fase 10 sin tocar. (2) Lectura del código real de autenticación, autorización, controladores, utilidades, `docker-compose`, `nginx` y respaldo (el código prevaleció sobre la documentación). (3) Suite de ataques contra la API real. (4) Corrección por causa raíz. (5) Repetición de **los mismos ataques** y de toda la regresión.

## 2. Línea base (Fase 10, sin modificar)
| Comprobación | Resultado |
|---|---|
| Backend `npm test` (unitarias + BD) | 39/39 |
| Frontend Vitest / build | 83/83 · OK |
| Integración multisede / perfil / correo | 192 / 77 / 60 correctas, 0 fallidas |
| `npm audit` (backend y frontend) | 0 vulnerabilidades |

**Primera ejecución de la suite de ataques sobre ese código: 93 correctas, 32 fallidas.** De las 32, **4 eran defectos del propio arnés** (un patrón `exec(` que confundía `RegExp.exec`, una variante de ruta con `/` final que apunta al mismo recurso autorizado, un usuario de prueba cuya contraseña habían cambiado otras suites y la detección de un `.env` local de pruebas) y **28 corresponden a los hallazgos de abajo**. Dos aserciones iniciales del arnés estaban mal planteadas (CORS con origen fijo no *refleja* el origen; `fetch` no soporta `TRACE`) y se corrigieron antes de esa corrida.

## 3. Inventario de hallazgos
Severidad según impacto en el contexto real de MAYZER (datos personales de aspirantes, sedes aisladas). CWE orientativo.

| ID | Severidad | Componente | Hallazgo | Estado |
|---|---|---|---|---|
| F-06 | **Alta** (solo Docker) | `docker-compose.yml` + `TRUST_PROXY` | El puerto 3001 del backend estaba publicado. Con `TRUST_PROXY=1`, quien llega directo falsea `X-Forwarded-For` y **evade todos los límites de intentos** (CWE-307/290). | Corregido |
| F-07 | Media | `POST /api/auth/login` | Fuerza bruta distribuida: 35 intentos desde IP distintas contra una cuenta → 35 × 401, 0 × 429 (CWE-307). | Corregido |
| F-01 | Media | `POST /api/auth/refresh` | El refresh token no rotaba: reutilizable durante 7 días (CWE-613). | Corregido |
| F-02 | Media-baja | `POST /api/auth/refresh` | Se aceptaba también por el cuerpo JSON, es decir, utilizable desde JavaScript fuera de la cookie `httpOnly` (CWE-1004). | Corregido |
| F-10 | Media-baja | `PATCH /api/aspirantes/:id/pre-aprobar` | 8 peticiones simultáneas: **7 procedieron** (lectura y escritura no atómicas) → correos duplicados (CWE-362). | Corregido |
| F-08 | Media | `POST/PUT /api/grupos` | `cupo_maximo` aceptaba −5, 0, 2.5 y 10⁹; fechas incoherentes devolvían 500 (CWE-20, lógica de negocio). | Corregido |
| F-05 | Media | formulario público, contraseñas, instructores | 23 variantes de tipo/valor inesperado (`data=null`, `empresa=5`, `nit={}`, campo de 100 KB…) → error 500 y **PDF huérfanos en disco** (9 residuos en la prueba): erosión de disco por usuario anónimo (CWE-20/400). | Corregido |
| F-13 | Media-baja | `nginx` | Sin CSP ni Permissions-Policy; los `add_header` de cada `location` **anulaban** los del `server` (nginx no los hereda), de modo que ni `X-Frame-Options` llegaba a las páginas de la SPA; versión de nginx visible. | Corregido |
| F-03 | Baja-media | API | Respuestas con datos personales sin `Cache-Control` (CWE-525). | Corregido |
| F-11 | Baja | `POST/PUT /api/instructores` | Correo `no-es-un-correo` y usuario `x y` aceptados (201); política de contraseña inferior a la del perfil (CWE-20/521). | Corregido |
| F-14 | Baja | `POST /api/auth/login` | Aceptaba arreglos como credenciales (`["usuario"]` → 200) por `String()` sin validar el tipo. No era evasión (hacía falta la clave real). | Corregido |
| F-04 | Baja | listados | `limit=abc`, `page=1.5`, `estado=a&estado=b`, `curso_id=x` → 500 y `NaN` en SQL (`Unknown column 'NaN'`). **No es inyección** (un número no transporta una carga), pero sí error 500 con ruido en el servidor. | Corregido |
| F-15 | Informativa | `GET /api/reportes/resumen` | Devolvía el texto recibido en `anio`/`mes` (reflejado). JSON con `nosniff`, sin XSS. | Corregido |
| F-12 | Baja | `GET /api/reportes/exportar/*` | 45 exportaciones seguidas (Excel/PDF/ZIP, costosas) sin límite. | Corregido |
| F-09 | — (no reproducido) | `PATCH /api/aspirantes/:id/asignar` | Revisión de código: cupo comprobado y luego insertado sin transacción. **8 asignaciones simultáneas a un cupo de 2 no superaron el cupo en la prueba**, así que no se confirmó como explotable. Se endureció igualmente (transacción con `SELECT … FOR UPDATE`) porque la ausencia de la carrera dependía del orden de ejecución, no de una garantía. | Endurecido |

**Descartado tras probarlo (el ataque no funciona):** inyección SQL en 110 combinaciones de parámetros × 10 cargas (incluidas `SLEEP(4)`, `UNION`, `DROP`) y en parámetros de ruta; `alg=none`, secreto falso, HS512, payload alterado, token vencido, `pv` falso; token por URL o cookie; contaminación de prototipos; asignación masiva en el perfil; IDOR/BOLA con ids de otra sede en 13 operaciones de escritura y 6 flujos de creación/edición; grupos y ZIP de otro instructor; módulos del SUPERVISOR; PDF falso, HTML/ELF con mimetype PDF, >10 MB, 51 archivos, nombres con `../`; `path traversal` en `/api/documentos`; CORS desde un origen ajeno; fugas de trazas en errores; cuerpo >1 MB; JSON anidado a 20 000 niveles; inyección de fórmulas en el Excel (las celdas se escriben como texto).

## 4. Reproducción y causa raíz (resumen)
- **F-06.** `docker compose up` → `curl -H "X-Forwarded-For: 1.2.3.4" localhost:3001/api/auth/login` repetido > 10 veces con un `X-Forwarded-For` distinto cada vez: nunca llega el 429. *Causa:* con `trust proxy` activo, Express toma la IP del último salto declarado en esa cabecera, que el cliente controla si alcanza el puerto directamente. *Corrección:* `expose: 3001` en lugar de `ports` (solo nginx llega al backend).
- **F-07.** 35 logins con contraseña errónea contra `ins_norte2` desde IP rotativas: 35 × 401. *Causa:* el limitador existente cuenta por IP. *Corrección:* segundo limitador por nombre de usuario (30 fallos / 15 min, solo fallos).
- **F-01/F-02.** Dos `POST /api/auth/refresh` con la misma cookie → 200 los dos; también con `{"refreshToken": "<valor>"}` en el cuerpo. *Corrección:* solo cookie; en cada renovación se emite un token nuevo y el usado caduca a los **30 s** (ventana de gracia para dos pestañas que renuevan a la vez, sin cambiar el esquema de la BD).
- **F-10.** 8 × `PATCH …/pre-aprobar` simultáneos: 7 × 200. *Corrección:* `UPDATE … WHERE estado_id = PENDIENTE` y comprobación de filas afectadas (igual para rechazar y asignar).
- **F-05.** Formulario público con `data = null`, `empresa = 5`, etc. → 500 y archivos que quedaban en `uploads/documentos`. *Corrección:* `validarFormaSolicitud` antes de las reglas de negocio (tipos, longitudes, y topes en **bytes** acordes con las columnas `VARBINARY` de los campos cifrados) y borrado de los archivos ante cualquier excepción.
- **F-13.** Inspección con `nginx` real: las cabeceras del `server` no aparecían en `/index.html` porque su `location` define `add_header`. *Corrección:* `frontend/security-headers.conf` incluido en cada bloque y duplicados con helmet descartados en `/api/`.

## 5. Verificación de las correcciones
| Prueba | Antes (Fase 10) | Después (Fase 11) |
|---|---|---|
| `tests/seguridad/seguridad.test.js` | 93 correctas / 32 fallidas | **124 correctas / 0 fallidas** |
| Integración multisede / perfil / correo | 192 / 77 / 60 | **192 / 77 / 60** (sin regresión) |
| Unitarias del backend (`npm test`) | 39 (incluía las de BD) | **34** (la BD pasó a `npm run test:db`; incluye 6 pruebas nuevas de validación) |
| BD (`npm run test:db`, aislada) | 11/11 | 11/11 |
| Frontend Vitest / build | 83/83 · OK | 83/83 · OK |
| E2E de teclado (Chromium, con PDF y 2 aspirantes) | 202 | **202, 0 fallos** (el envío real del formulario sigue funcionando con la validación nueva) |
| CSP en nginx real (`/`, `/solicitud`, `/login`, rutas de administrador, descargas Excel y PDF) | sin CSP | **0 violaciones** |
| `npm audit` | 0 | 0 |
| Runner `npm run test:integracion` de punta a punta | — | todo en verde |

Cada hallazgo tiene su aserción en la suite (identificada por `F-xx`), que **falla con el código anterior y pasa con el nuevo**: esa es la evidencia de que el ataque dejó de funcionar y la función legítima sigue operando.

## 6. Matriz de trazabilidad Beta 0 – 10
La Fase 1 se excluye de pruebas funcionales propias (como se indicó); sus optimizaciones se cubren con la regresión global. Las fases 1–5 y 6/6.0.1 solo conservan su alcance solicitado, por eso la columna «Requisito» cita ese alcance y no un informe de resultados.

| Fase | Funcionalidad | Prueba que la cubre | Resultado | Evidencia / corrección en F11 |
|---|---|---|---|---|
| Beta 0 | Multiusuario, aislamiento por sede/rol, concurrencia | `multisede.test.js` + sección D/E de `seguridad` | 192 + ataques IDOR/mass-assignment/carreras | F-05, F-08, F-09, F-10 |
| 1 | Optimización | Regresión global | sin regresión | — |
| 2 / 2.1 / 2.2 | Flujos Ciudad→Sede→formulario, login simple, admin+sede, un admin por sede | `multisede` (flujos), `seguridad` (6 creaciones simultáneas de la misma sede: 1 prospera) | OK | F-05 (validación de forma) |
| 3 / 3.0.1 | Correos y finalización de curso; cifrado, codificación, `schema.sql`/`seed.sql` | `correo.test.js` (60), `unit/crypto`, `integracion/db` (11) | OK | plantillas escapan HTML (comprobado en `seguridad`) |
| 4 / 4.0.1 / 4.0.2 | Perfil y contraseña; navegación; roles | `perfil.test.js` (77), `navRoles`, `useAuth`, `ModalPerfil` | OK | F-01, F-02, F-07, F-14, F-11 (sesiones y política de contraseñas) |
| 5 | Lugares recientes | `unit/lugar`, `SelectorLugar.test.jsx`, D2 de `seguridad` (lugar de otra sede) | OK | — |
| 6 / 6.0.x | Listados y desplegables responsivos | `Select.test.jsx`, build, E2E | OK (celular real sin verificar, arrastrado) | — |
| 7 | Inicio y «Acerca de» | `paginasFase7`, `rutasFase7` | OK | autoría actualizada |
| 8 | Teclado en el formulario público | `tecladoFormulario` + E2E 202 | OK | F-05 (el envío real sigue válido) |
| 9 / 9.0.1 | Reportes, respaldos, PDF | `reportes`, `respaldos`, `unit/respaldo.utils`, `unit/reporte.pdf`; descargas Excel/PDF en navegador bajo CSP | OK | F-03, F-12, F-15 |
| 10 | Refactorización | build + regresión completa | OK | — |

## 7. Riesgos residuales y límites (sin eufemismos)
1. **No se probó con Docker real ni con MySQL 8.4**: la BD fue MariaDB 10.11; `docker-compose.yml` y los Dockerfiles se modificaron/validaron por lectura y por `nginx -t` y ejecución de nginx real, **no** levantando los contenedores. Verifica `docker compose up` antes de desplegar.
2. **Respaldo (`backup.sh`).** `tar -h` sigue enlaces simbólicos dentro de `uploads`; solo sería explotable por quien ya tuviera escritura en esa carpeta (backend comprometido). No se tocó porque no se puede probar el contenedor aquí. Recomendado: sustituirlo por un empaquetado que no dereferencie enlaces.
3. **HTTPS/HSTS** no se pueden imponer desde el repositorio (dependen de cómo se publique); HSTS queda comentado en `security-headers.conf`.
4. **Límite por cuenta (F-07).** Quien conozca un nombre de usuario puede mantener esa cuenta bloqueada 15 min; se eligió un umbral alto (30) para limitar el efecto.
5. **Espacio en disco.** Un cliente anónimo puede subir hasta 10 solicitudes/h por IP (hasta el tope de 100 MB de nginx por petición). Las rechazadas ya no dejan residuos; las válidas sí ocupan espacio. Conviene monitorear el volumen.
6. **Tokens de acceso antiguos sin `pv`** (anteriores a la política de la Fase 4) valen hasta 15 min; no se pueden emitir ya desde el servidor actual.
7. **Rotación del refresh:** ahora la sesión se prolonga 7 días desde cada renovación (antes 7 días fijos desde el login) y el token usado sigue valiendo 30 s.
8. **CSP con `style-src 'unsafe-inline'`** (React usa estilos en línea); los scripts son solo `'self'`.
9. **Sin escáneres externos** (ZAP, sqlmap, nmap) ni pruebas de red/infraestructura, ni lectores de pantalla, ni celular real. La cobertura es la de la suite propia.
10. Las cuentas de demostración y la clave pública de demo siguen en `seed.sql` por diseño; el backend las rechaza en producción.
11. No se verificó la integridad por firma digital: no hay mecanismo de firma en el proyecto. La autoría del desarrollador es una declaración textual.

## 8. Optimización de código (alcance real)
Se hizo solo lo que reducía riesgo con evidencia: normalización central de parámetros de consulta (`index.js`), paginación y filtros de periodo robustos (`db.utils.js`), validación compartida de contraseñas y de forma de la solicitud (`validacion.reglas.js`), transiciones de estado atómicas, y reorganización de las pruebas. **No** se hicieron reescrituras, ni nueva eliminación de código muerto (la Fase 10 ya lo auditó: 0 huérfanos), ni optimización de rendimiento: no hubo evidencia de un problema medido, y se priorizó no alterar comportamiento. Los archivos grandes pendientes de la Fase 10 (`FormPublico.jsx`, `aspirante.controller.js`…) siguen sin dividir.

## 9. Archivos modificados
**Backend:** `controllers/{auth,aspirante,grupo,instructor,adminUsuario,empresa,evento,public,reporte}.controller.js`, `routes/{auth,reporte}.routes.js`, `index.js`, `utils/{db,validacion.reglas,reporte.validacion}.js`; **pruebas** reorganizadas en `tests/{unit,integracion,seguridad}/` (+ `validaciones.test.js`, `seguridad.test.js`, `ejecutar_integracion.sh`); `package.json` (versión, autor, scripts). **Frontend:** `nginx.conf`, `security-headers.conf` (nuevo), `Dockerfile`, `src/config/acercaDe.js`, `package.json`. **Raíz:** `docker-compose.yml`, `README.md`, `HISTORIAL_CAMBIOS.md`, `MAYZER_CONTEXT.md`, este informe.

## 10. Criterios de aceptación
1. Pruebas críticas de autenticación, autorización y aislamiento: superadas (124 de seguridad + 192 + 77).
2. Vulnerabilidades críticas/altas sin resolver: ninguna conocida (F-06, la única alta, corregida; su verificación en Docker real queda pendiente, ver riesgo 1).
3. Correcciones verificadas con pruebas nuevas: sí.
4. Funcionalidades operativas: regresión completa verde.
5. Riesgos y limitaciones documentados: sección 7.
6. **No se afirma que la aplicación sea invulnerable.**
