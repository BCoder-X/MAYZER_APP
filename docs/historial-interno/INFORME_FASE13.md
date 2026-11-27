# MAYZER — Informe Fase 13.0.0: endurecimiento del esquema de base de datos

Alcance acotado, sin cambios de interfaz. Origen: revisión de `database/schema.sql` (normalización, crecimiento, facilidad de cambio). Se aplicaron solo los puntos de bajo riesgo. Entorno de prueba: MariaDB 10.11.14 + Node 22. **No** se probó en MySQL 8.4 ni con Docker.

## 1. Cambios

| # | Cambio | Dónde |
|---|---|---|
| 1 | La inscripción exige grupo de la **misma sede y del mismo curso** que pidió la solicitud del aspirante (la API ya lo exigía; ahora lo respalda la BD) | `trg_inscripcion_bi` |
| 2 | Nuevo trigger que revalida sede y curso al cambiar `aspirante_id` o `grupo_id` (cambiar solo el estado no revalida) | `trg_inscripcion_bu` |
| 3 | `CASCADE` → `RESTRICT` en `aspirante.solicitud_id`, `inscripcion.aspirante_id/grupo_id`, `evento.grupo_id`, `instructor_grupo_historial.instructor_id/grupo_id`. El detalle del aspirante (médico, contacto, laboral) sigue en `CASCADE` | `schema.sql` |
| 4 | `correo_log.destinatario` enmascarado (`m***@dominio.com`); `error_msg` sin direcciones completas (también en consola) | `correo.service.js`, `formato.utils.js` |
| 5 | Filtro `redactarSensibles` en `auditoria_log` (contraseñas, hashes, tokens, documento, datos médicos) | `auditoria.utils.js`, `audit.middleware.js` |
| 6 | `auditoria_log.registro_id` → `BIGINT UNSIGNED` | `schema.sql` |
| 7 | 8 índices redundantes eliminados; índices explícitos `(curso_id, sede_id)` y `(lugar_id, sede_id)` para las FK compuestas | `schema.sql` |
| 8 | Eliminada `instructor.activo` (valor constante, un solo lector, sin uso en el frontend) | `schema.sql`, `instructor.controller.js` |
| 9 | Seed de demostración con `correo_log` enmascarado | `seed.sql`, `generar_seed.js` |

Correcciones a mi revisión inicial: el cupo ya está protegido por la API (transacción + `FOR UPDATE`), por eso no se añadió trigger; y `correo_log.cuerpo` solo guardaba un resumen, la fuga real era `destinatario` y `error_msg`.

## 2. Resultados de pruebas

| Suite | Antes | Después |
|---|---|---|
| Unitarias | 38 | 44 |
| Base de datos | 11 | 16 |
| Multisede | 292 | 292 |
| Perfil | 77 | 77 |
| Correo | 60 | 63 |
| Seguridad | 124 | 124 |
| Frontend (Vitest) | — | 95/95 |

- Las 6 pruebas de BD relevantes **fallan** contra el esquema anterior (verificado) y pasan con el nuevo.
- Se ajustó la limpieza de `seguridad.test.js` (borra aspirantes antes de su solicitud, por el `RESTRICT`) y el SMTP simulado ahora nombra la dirección en el rechazo 550.

## 3. Actualización de instalaciones existentes

Procedimiento en `database/README.md` («Actualizar a la versión 13»). Probado sobre una base creada con el esquema anterior y datos de demostración: sin pérdida de datos (mismos conteos), diagnóstico previo con 0 filas, triggers idénticos y estructura equivalente a una instalación nueva. Diferencias esperadas: nombre de tres índices (`fk_*` vs `idx_*`) y un comentario de columna.

**Riesgo detectado:** ejecutar el SQL con el cliente `mysql` en un charset distinto de UTF-8 daña los acentos; el README lo advierte (`--default-character-set=utf8mb4`).

## 4. Reservas

- Sin MySQL 8.4 ni Docker real; sin migraciones (decisión vigente del proyecto desde 3.0.1, verificada por prueba).
- `GET /api/instructores` ya no devuelve `activo`.
- `seed.sql` y su generador se editaron a mano (no se regeneró, para no alterar valores cifrados).
- Los triggers nuevos solo revisan filas nuevas o modificadas; el README incluye una consulta para detectar inscripciones antiguas que ya incumplan la regla.

## 5. Pendiente (no incluido)

Entidad `persona` separada de `aspirante`; historial de instructores con vigencia y varios instructores por grupo; `ciudad.pais` por texto y `departamento` sin tabla; teléfonos repetidos del contacto de emergencia; catálogos para valores de texto libre; `activo`/`deleted_at` duplicados en `empresa` y `curso`; UNIQUE de `grupo.codigo` y de NIT con borrado lógico; `TIMESTAMP` vs `DATETIME`; retención de `auditoria_log` y `refresh_tokens`.
