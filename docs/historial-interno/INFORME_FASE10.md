# Informe Fase 10 — Auditoría y refactorización estructural de MAYZER

Base: `MAYZER_FASE9_0_1.ZIP` (246 archivos, 2 directorios de código: backend y frontend). Sin cambios de comportamiento, API, esquema de BD, textos ni diseño.

## Línea base (antes de tocar nada)
| Comprobación | Resultado |
|---|---|
| Backend `npm test` (con MariaDB 10.11 local) | 39/39 |
| Frontend `vitest` | 83/83 (10 archivos) |
| Frontend `vite build` | OK |
| Integración multisede / perfil / correo (BD limpia por prueba, SMTP simulado) | 192 / 77 / 60 correctas, 0 fallidas |

## Auditoría (hallazgos)
- Grafo de imports completo: **0 archivos de código huérfanos** y 0 imports rotos.
- ESLint (`no-unused-vars`, `no-undef`) sobre backend y frontend: solo 1 variable muerta real en `src`, más variables de prueba sin uso.
- Métodos de servicios del frontend: todos tienen consumidor. Dependencias de `package.json`: todas se usan.
- Exports sin consumidor externo: 2 constantes y 1 función totalmente sin uso (ver abajo); el resto se usa dentro de su propio módulo.
- Clases de CSS Modules sin uso en ningún JS: 14 módulos con reglas muertas.

## Cambios realizados
**Separación de responsabilidades (SRP)**
- `backend/src/services/correo.service.js` (479 líneas) → 3 módulos, moviendo bloques por líneas exactas (verificado: ninguna línea original se perdió ni cambió):
  - `correo.transporte.js`: transporte SMTP (`getTransporter`, `reiniciarTransporte`).
  - `correo.plantillas.js`: HTML, escape de datos, marcadores de sede, asuntos, `htmlATexto`, `esCorreoValido`.
  - `correo.service.js`: registro en `correo_log`, reintentos y envío. Exporta lo mismo que antes (`enviarCorreo`, `notificarFinalizacionGrupo`, `esCorreoValido`, `htmlATexto`).

**Código muerto eliminado (sin referencias en todo el repo)**
- `ROL_LABEL` (`navConfig.js`), `EST_SECCION` (`excelEstilos.js`), `estadisticas` y su export (`crypto.utils.js`), parámetro `colorAcento` de `wrapHTML` (nunca usado), import `cifrar` en `db.test.js`.
- Reglas CSS de clases que ningún JS referencia, en 14 `*.module.css` (se excluyó `Reportes.module.css` por clases dinámicas `variacion_*`).

## Incidencia detectada y corregida durante el trabajo
La separación de correo dejó una referencia a `_transporter` (reinicio de conexión entre reintentos) que ya no existía en ese archivo. Las pruebas no cubren esa rama; la detectó ESLint (`no-undef`). Se corrigió con `reiniciarTransporte()` conservando el comportamiento. Se recomienda añadir una prueba que fuerce un error SMTP transitorio.

## Verificación final
Backend 39/39 · frontend 83/83 · build OK · integración 192/77/60 sin fallos · ESLint `no-undef` sin hallazgos · 0 imports rotos. Se eliminaron los PDF de demo generados por las pruebas.

## Limitaciones pendientes (no declaradas como hechas)
- No se dividieron archivos grandes: `FormPublico.jsx` (761 líneas), `aspirante.controller.js` (529), `Calendario.jsx` (523), `Aspirantes.jsx` (518), `reporte.controller.js` (434). Requieren fases con pruebas adicionales.
- La limpieza de CSS se verificó de forma estática y con build/pruebas; no hubo revisión visual en navegador.
- Las pruebas de BD se ejecutaron en MariaDB 10.11, no en MySQL 8.4 (el de `docker-compose.yml`).
- Quedan 4 bloques `catch {}` vacíos intencionales y `next` sin uso en el manejador de errores de Express (necesario por su firma de 4 argumentos); se conservaron.
