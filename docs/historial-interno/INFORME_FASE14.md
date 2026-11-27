# MAYZER — Informe Fase 14.0.0: esqueletos de carga

Solo frontend. Backend, base de datos y API sin cambios.

## Cambios
| # | Cambio | Dónde |
|---|---|---|
| 1 | Componentes `SkeletonTabla`, `SkeletonLineas`, `SkeletonPanel`, `SkeletonPagina` y estilos | `components/common/Skeleton.jsx`, `styles/skeleton.css`, `styles/global.css` |
| 2 | Tablas: Aspirantes, Solicitudes, Grupos, Administradores, Ubicaciones, Respaldos | `pages/admin/*` |
| 3 | Paneles: Inicio y primer render de Reportes | `Inicio.jsx`, `Reportes.jsx` |
| 4 | Modales: detalle de aspirante, historial de instructor, solicitud, perfil | `components/*` |
| 5 | Respaldo de carga diferida de rutas | `App.jsx` |
| 6 | Eliminadas 4 reglas CSS `.cargando` sin uso | `*.module.css` |

Comportamiento: aparecen a los 150 ms (sin parpadeo si la respuesta es rápida), animación de brillo, sin animación con `prefers-reduced-motion`, `role="status"` + `aria-busy` con etiqueta para lectores de pantalla. Spinner se mantiene en acciones puntuales y en la carga inicial de sesión.

## Pruebas
| Suite | Antes | Después |
|---|---|---|
| Vitest | 95 (11 archivos) | **104 (12 archivos)** |
| `vite build` | OK | OK |

Verificación visual en Chromium: retardo (opacidad 0 a los 50 ms, 1 a los 600 ms), animación `sk-brillo` activa y desactivada con `reduced-motion`.

## Reservas
- Sin pruebas en celular real ni con lectores de pantalla.
- Backend y BD no se re-ejecutaron: no se tocaron (la última corrida completa es la de la Fase 13).
- Quedan sin esqueleto, a propósito: el spinner de sesión inicial (`RutaProtegida`), `SelectorLugar` (su propia carga interna) y los botones de acción.
