# Política de seguridad — MAYZER

Versión cubierta: **2.1.1.0**

## Cómo reportar una vulnerabilidad
1. **No publiques los detalles** en un issue, foro o red social.
2. Escribe en privado al responsable del proyecto, **Bryan David López Campos (alias de GitHub: [BCoder-X](https://github.com/BCoder-X))**. Si el repositorio oficial tiene activado el reporte privado de GitHub, usa *Security → Report a vulnerability*; si no, contáctalo por el perfil de GitHub.
3. Incluye: versión (`2.1.1.0`), qué ocurre, pasos para reproducirlo, impacto y, si puedes, una propuesta de solución. **No incluyas datos personales reales.**
4. No accedas a datos de terceros, no degrades el servicio y no hagas pruebas contra sistemas en producción sin autorización.

## Qué ocurre después
- Se confirma la recepción, se reproduce el fallo y se evalúa su gravedad.
- Se corrige, se prueba con la suite de pruebas del proyecto y se publica una nueva versión de parche (ver `NOTAS_DE_VERSION.md`, «Cómo cambia la versión»).
- Se da crédito a quien reporta, si lo desea.

## Versiones con soporte
Solo la última versión publicada recibe correcciones de seguridad.

| Versión | Soporte |
|---|---|
| 2.1.1.0 (actual) | Sí |
| 2.1.0.x | Solo actualización a 2.1.1.0 |
| 2.0.x | Solo actualización a 2.1.0.0 (ver `CHANGELOG.md`) |
| 1.0.0.0 | Solo actualización a 2.1.0.0 (ver `CHANGELOG.md`) |

## Alcance y límites
La firma y la suma de verificación de la entrega identifican la publicación e indican que no se alteró; **no sustituyen** las revisiones de seguridad. Ningún sistema es invulnerable: los riesgos residuales conocidos están en `NOTAS_DE_VERSION.md` y en `docs/historial-interno/INFORME_FASE11.md` (§7).

## Buenas prácticas para quien despliega
- Usa secretos propios y fuertes (`JWT_SECRET`, `ENCRYPTION_KEY`, `BACKUP_PASSPHRASE`, contraseñas de BD) y guárdalos **fuera del repositorio y del servidor**.
- Sirve el sitio **solo por HTTPS** y activa HSTS (ver README → «HTTPS en producción»).
- No cargues `seed.sql` de demostración en producción.
- Mantén las dependencias al día: `npm audit` en `backend/` y `frontend/` antes de cada publicación.

## Cuenta inicial de superadministrador (2.1.1)
- Se crea al arrancar el contenedor a partir de `SUPERADMIN_*`, **solo si no existe ningún SUPERVISOR**; jamás modifica un usuario existente ni sus credenciales. La contraseña se guarda con bcrypt y no se escribe en los logs.
- `SUPERADMIN_PASSWORD` queda visible en *Environment* de Dokploy: **cámbiala desde el perfil tras el primer ingreso y bórrala del entorno**; ya no se vuelve a leer.
- Se rechazan contraseñas débiles y correos `@mayzer.test` (demostración). Si el usuario o el correo ya pertenecen a otro rol no se eleva ni se toca esa cuenta.
