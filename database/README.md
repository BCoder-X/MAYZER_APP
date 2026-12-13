# Base de datos MAYZER

La base de datos se define con **dos archivos SQL** (estado final) y, para actualizar bases que ya existen, **migraciones aditivas e idempotentes** (`backend/src/scripts/migrar_2_0_0.js` y `migrar_2_1_0.js`, que se ejecutan en orden con `npm run db:migrar`; ver «Actualizar a 2.x» más abajo):

| Archivo | Contenido |
|---|---|
| `schema.sql` | Estructura completa y definitiva: tablas, claves, índices, restricciones, triggers. **No destructivo** (`IF NOT EXISTS`, sin `DROP DATABASE`). |
| `seed.sql` | Bloque 1: catálogos obligatorios (roles, estados, tipos de correo, ciudades). Bloque 2 (tras `-- @@DEMO_INICIO@@`): datos ficticios de demostración. **Re-ejecutable** sin duplicar. |

`database/tools/generar_seed.js` es una herramienta de desarrollo que regenera `seed.sql` (valores cifrados con la clave de demostración); la instalación no la necesita.

## Instalación desde cero

```bash
# Con Node (portable, entiende DELIMITER):
cd backend && npm ci
npm run db:init -- --archivos-demo          # schema.sql + seed.sql completo (+ PDF ficticios)
npm run db:init -- --sin-demo               # PRODUCCIÓN: schema.sql + solo catálogos

# O con el cliente mysql:
mysql -u root -p < database/schema.sql
mysql -u root -p mayzer_db < database/seed.sql
```

Datos de demostración: contraseña de todos los usuarios `Mayzer2026*` (`superadmin`, `admin_centro1`, `admin_norte1`, `admin_cali1`, `ins_centro1`…). Sus campos cifrados usan la clave pública `ENCRYPTION_KEY=mayzer-demo-key-solo-pruebas-0001` (la que el backend usa en desarrollo si no defines otra). **Nunca uses esa clave ni esos usuarios en producción**: el backend se niega a arrancar en producción con esa clave o con cuentas `@mayzer.test` (salvo `MAYZER_PERMITIR_DEMO=true`).

Rehacer una base de PRUEBA desde cero: `npm run db:init -- --recrear --confirmar=mayzer_db` (borra la base; prohibido con `NODE_ENV=production`).

## Modelo multisede
- `ciudad` 1—N `sede` · `sede` 1—N `usuario` (el SUPERVISOR tiene `sede_id` NULL = global).
- `sede_id` directo en `usuario`, `curso`, `lugar`, `solicitud`, `grupo`, `auditoria_log`. Heredado: `instructor`, `aspirante*`, `evento`, `inscripcion`. Global: `empresa`, `ciudad`, catálogos.
- Integridad: claves foráneas compuestas `(curso_id, sede_id)` y `(lugar_id, sede_id)` + triggers que impiden mezclar sedes.
- Inscripciones (v13): `trg_inscripcion_bi/_bu` exigen que el grupo sea de la **misma sede y del mismo curso** que pidió la solicitud del aspirante (al insertar y al cambiar `aspirante_id`/`grupo_id`; cambiar solo el estado no revalida).
- Historial protegido (v13): `aspirante→solicitud`, `inscripcion→aspirante/grupo`, `evento→grupo` e `instructor_grupo_historial→instructor/grupo` son `RESTRICT`: no se puede borrar de golpe una solicitud, un aspirante o un grupo que ya tienen historial (se archivan con `deleted_at`). Solo el detalle del aspirante (`aspirante_medico`, `aspirante_contacto_emergencia`, `aspirante_laboral`) cae con él (`CASCADE`).
- Privacidad de registros (v13): `correo_log.destinatario` guarda el correo **enmascarado** (`m***@dominio.com`) y `error_msg` sin direcciones completas; el correo real solo vive cifrado en `aspirante.email`. `auditoria_log` redacta claves sensibles (contraseñas, hashes, tokens, documento, datos médicos) antes de guardar.
- Un administrador por sede: `usuario.admin_sede_id` (columna generada) es UNIQUE.
- `correo_log`: `uq_correo_evento (grupo_id, tipo_id, aspirante_id)` evita notificar dos veces el mismo evento.

## Modelo comercial 2.x (compañías y cuentas institucionales)
- `compania` 1—N `sede` (cada **sede es una cuenta institucional**; la sede ya era el límite de aislamiento) · `compania` 1—1 `usuario` GERENTE.
- `compania.tipo`: `PROFESIONAL` (B2C, una sola cuenta, plan Profesional) o `EMPRESARIAL` (B2B). `compania.plan` es el `codigo` de un plan del catálogo `plan` (FK `fk_compania_plan`); el CHECK `chk_compania_tipo_plan` impide combinaciones inválidas.
- **`plan` (2.1, catálogo editable):** planes B2C/B2B **y paquetes personalizados con cualquier número de cuentas**. Guarda nombre, precio de referencia (COP/mes), cuentas, límites de instructores y cursos activos por cuenta (`NULL` = sin tope), descripción, características (lista JSON), `destacado`, `activo` (visible en la web) y `predeterminado`. El SUPERVISOR lo edita desde el panel y la web pública lo lee directamente, por lo que los cambios se ven al instante. `codigo` es la clave estable (no se edita). Los 5 planes predeterminados se siembran con `seed.sql`/la migración 2.1.0 **solo si faltan** (no pisan ediciones); `PROFESIONAL` e `INSTITUCIONAL` los usa el sistema y no se ocultan ni se eliminan. Las `cuentas_contratadas` de cada compañía son una copia de lo contratado: cambiar un plan no altera contratos vigentes (las cuentas de un plan en uso no se pueden modificar). **No hay cobro automático.**
- `sede.compania_id` es NOT NULL con FK (no se borra una compañía con cuentas).
- Rol `GERENTE` (id 4): `usuario.sede_id` NULL y `usuario.compania_id` obligatorio; los demás roles no llevan `compania_id` (`chk_usuario_gerente`). Un gerente por compañía (`gerente_compania_id`, columna generada UNIQUE). El gerente solo consulta (rutas `/api/mi-compania/*`); la compañía se lee de la BD en cada petición, nunca del token ni del cliente.
- `empresa` **no** es la compañía: sigue siendo la entidad externa que solicita un curso.
- `contacto_solicitud`: solicitudes del formulario público de contacto **comercial** (con `plan_interes`); correo y teléfono cifrados; las atiende el SUPERVISOR. Las filas `SOPORTE` de 2.0.x se conservan (ya no se crean).
- `reporte_problema` (2.1): reportes de problemas de administradores e instructores desde el panel. El usuario solo aporta `tipo` y `nota`; el servidor guarda además una «foto» de nombre, correo, rol, tipo de cuenta, cuenta, compañía, plan, versión y navegador (las FK pasan a NULL si luego se elimina al usuario o la cuenta, la foto se conserva).
- `empresa.tipo_entidad` (2.1): `empresa`, `institucion` (antes `grupo SENA`; la migración convierte las filas) y `persona` (independiente).

## Datos cifrados
`aspirante.numero_documento/email/telefono` y `aspirante_medico.eps/arl/antecedentes/medicamentos` son `VARBINARY` con texto cifrado: formato actual `enc:v2:<iv>:<tag>:<datos>` (AES-256-GCM); se siguen leyendo los valores antiguos `<iv>:<datos>` (AES-256-CBC) y el texto plano heredado. `numero_documento_hash` es un HMAC-SHA256 para búsqueda exacta.

## Actualizar a 2.x una instalación existente (producción)
`schema.sql` solo corre con el volumen vacío, así que una base existente **se migra** con los scripts, que son aditivos, idempotentes y no borran ni reescriben datos. `npm run db:migrar` aplica en orden solo los que falten (1.0.0.0 → 2.0.0 → 2.1.0):
```bash
mysqldump --single-transaction --routines --triggers -u root -p mayzer_db > respaldo_antes_2.0.0.sql   # 1) respaldo y prueba de restauración
cd backend
npm run db:migrar -- --verificar     # 2) informa qué falta (no cambia nada)
npm run db:migrar                    # 3) aplica la migración
```
Qué hace: crea `compania`; agrega `sede.compania_id` y vincula **cada sede existente a una compañía nueva propia** (EMPRESARIAL · plan Institucional · 1 cuenta · mismo nombre; sin límites de instructores/cursos, así que nada deja de funcionar); agrega `usuario.compania_id`, `gerente_compania_id`, reemplaza `chk_usuario_sede` y agrega `chk_usuario_gerente`; inserta el rol GERENTE (id 4); crea `contacto_solicitud`. Después, el SUPERVISOR reagrupa las cuentas por cliente en «Compañías»/«Administradores» y crea los gerentes. **2.1.0** agrega: tabla `plan` con los 5 planes predeterminados, `compania.plan` pasa de ENUM a VARCHAR con FK a `plan.codigo` (los valores no cambian), `empresa.tipo_entidad` «grupo SENA» → «institucion» (las filas se **convierten**), `contacto_solicitud.plan_interes` y la tabla `reporte_problema`. Reversa: restaurar el respaldo.

## Actualizar una instalación EXISTENTE sin perder datos
1. **Respaldo completo**: `mysqldump --single-transaction --routines --triggers -u root -p mayzer_db > respaldo_$(date +%F).sql`. Prueba la restauración en una base aparte.
2. **Conserva la `ENCRYPTION_KEY` actual** (cambiarla deja ilegibles los datos).
3. **Esquema.** `schema.sql` no altera tablas existentes. Aplica a mano, una sola vez, solo lo que falte (compara con `SHOW CREATE TABLE`):
   ```sql
   -- Columnas cifradas más anchas (el formato v2 ocupa más):
   ALTER TABLE aspirante MODIFY numero_documento VARBINARY(512) NOT NULL, MODIFY email VARBINARY(512) NOT NULL, MODIFY telefono VARBINARY(512) NOT NULL;
   ALTER TABLE aspirante_medico MODIFY eps VARBINARY(512), MODIFY arl VARBINARY(512), MODIFY antecedentes VARBINARY(2048), MODIFY medicamentos VARBINARY(2048);
   ```
   Si tu base es anterior a la Fase 3 o a multisede, añade además lo que falte de: `sede.direccion/telefono/email`, `usuario.admin_sede_id` + `uq_usuario_admin_sede` (antes verifica que no haya sedes con más de un ADMIN), `correo_log.grupo_id/intentos` + `uq_correo_evento` + FK `fk_correo_grupo`, y el tipo de correo 8.
   **Países (Fase 12).** Si tu base no tiene la tabla `pais`, créala antes de usar la versión nueva (sin probar sobre una base existente; haz respaldo):
   ```sql
   CREATE TABLE IF NOT EXISTS pais (id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, nombre VARCHAR(100) NOT NULL, UNIQUE KEY uq_pais_nombre (nombre)) ENGINE=InnoDB;
   INSERT IGNORE INTO pais (nombre) SELECT DISTINCT pais FROM ciudad;
   ALTER TABLE ciudad ADD CONSTRAINT fk_ciudad_pais FOREIGN KEY (pais) REFERENCES pais(nombre) ON UPDATE CASCADE ON DELETE RESTRICT;
   ```
4. **Catálogos.** `npm run db:init -- --solo-seed --sin-demo` es seguro: solo normaliza los catálogos (los nombres deben coincidir con `CAT` de `backend/src/config/db.js`; si tu base tenía otros nombres de estado, revisa antes que los IDs coincidan).
5. **Auditar datos sensibles** (no modifica): `npm run db:cifrado`. Muestra, por columna, cuántos valores son v2, v1, texto plano o corruptos.
6. **Cifrar el texto plano heredado** (opcional, recomendado), tras el respaldo:
   `npm run db:cifrado -- --aplicar --confirmo-respaldo` (añade `--incluir-cbc` para pasar también CBC→GCM). Guarda los originales en `respaldo_cifrado_<fecha>`; revertir con `--revertir=<tabla>`. Después puedes poner `CRYPTO_PERMITIR_TEXTO_PLANO=false`.
7. **Codificación dañada** (`Ã¡`): `npm run db:codificacion` informa; `-- --aplicar --confirmo-respaldo` repara con respaldo reversible. Ver siempre primero la simulación.
8. Hashes de documento faltantes: `npm run db:backfill-hash`.

### Actualizar a la versión 13 (índices, claves foráneas y privacidad de registros)

`schema.sql` **no altera tablas existentes**, pero sí vuelve a crear los triggers (`DROP TRIGGER IF EXISTS` + `CREATE`), así que `npm run db:schema` ya instala la regla nueva de inscripciones. Lo demás es estructura y se aplica a mano, **una sola vez y tras el respaldo** del paso 1 (probado en MariaDB 10.11; no en MySQL 8.4).

> ⚠ **Ejecuta cada bloque con el cliente en UTF-8**: `mysql --default-character-set=utf8mb4 -u root -p mayzer_db < bloque.sql` (o `SET NAMES utf8mb4;` al abrir la sesión interactiva). Con otro juego de caracteres los acentos de los comentarios y de `(sin correo válido)` se guardan dañados (`vÃ¡lido`); si ocurre, `npm run db:codificacion` lo informa y lo repara.

**0. Diagnóstico previo (no modifica).** Los triggers solo revisan filas nuevas o cambiadas; esto lista inscripciones antiguas que ya incumplen sede/curso. Debe devolver 0 filas; si no, revísalas antes de seguir.

```sql
SELECT i.id AS inscripcion_id, i.aspirante_id, i.grupo_id,
       s.curso_id AS curso_solicitado, g.curso_id AS curso_del_grupo, s.sede_id AS sede_aspirante, g.sede_id AS sede_grupo
FROM inscripcion i
JOIN aspirante a ON a.id = i.aspirante_id JOIN solicitud s ON s.id = a.solicitud_id JOIN grupo g ON g.id = i.grupo_id
WHERE s.curso_id <> g.curso_id OR s.sede_id <> g.sede_id;
```

**1. Índices redundantes** (cada uno es prefijo de otro que se conserva; las claves foráneas siguen cubiertas).

```sql
ALTER TABLE aspirante                  DROP INDEX idx_aspirante_estado, DROP INDEX idx_aspirante_solicitud;
ALTER TABLE correo_log                 DROP INDEX idx_correo_aspirante;
ALTER TABLE evento                     DROP INDEX idx_evento_grupo;
ALTER TABLE inscripcion                DROP INDEX idx_inscripcion_grupo;
ALTER TABLE instructor_grupo_historial DROP INDEX idx_hist_instructor;
ALTER TABLE grupo                      DROP INDEX idx_grupo_curso;      -- la FK compuesta fk_grupo_curso_sede conserva su índice (curso_id, sede_id)
ALTER TABLE solicitud                  DROP INDEX idx_solicitud_curso;  -- ídem fk_solicitud_curso_sede
```

**2. Columna `instructor.activo`** (valor constante, sin lectores; el estado es `deleted_at` + `usuario.activo`).

```sql
ALTER TABLE instructor DROP INDEX idx_instructor_activo, DROP COLUMN activo;
```

**3. Claves foráneas `CASCADE` → `RESTRICT`.** Los nombres de las restricciones dependen de cómo se creó tu base, así que esta consulta **genera** las sentencias (revísalas y ejecútalas en orden; cada clave lleva un `DROP` y luego un `ADD` con el mismo nombre):

```sql
SELECT CONCAT('ALTER TABLE `', k.table_name, '` DROP FOREIGN KEY `', k.constraint_name, '`;\n',
              'ALTER TABLE `', k.table_name, '` ADD CONSTRAINT `', k.constraint_name, '` FOREIGN KEY (`', k.column_name,
              '`) REFERENCES `', k.referenced_table_name, '` (`', k.referenced_column_name, '`);') AS sentencia
FROM information_schema.key_column_usage k
JOIN information_schema.referential_constraints r
  ON r.constraint_schema = k.constraint_schema AND r.table_name = k.table_name AND r.constraint_name = k.constraint_name
WHERE k.table_schema = DATABASE() AND r.delete_rule = 'CASCADE'
  AND (k.table_name, k.column_name) IN (('aspirante','solicitud_id'), ('inscripcion','aspirante_id'), ('inscripcion','grupo_id'),
       ('evento','grupo_id'), ('instructor_grupo_historial','instructor_id'), ('instructor_grupo_historial','grupo_id'))
ORDER BY k.table_name, k.column_name;
```

Tras ejecutarlas, solo `aspirante_medico`, `aspirante_contacto_emergencia` y `aspirante_laboral` deben quedar con `CASCADE` hacia `aspirante`.

**4. Tipo de `auditoria_log.registro_id`** (igual que los ids) y comentarios de `correo_log` (solo documentación).

```sql
ALTER TABLE auditoria_log MODIFY registro_id BIGINT UNSIGNED NULL;
ALTER TABLE correo_log
  MODIFY destinatario VARCHAR(200) NOT NULL COMMENT 'Correo ENMASCARADO (m***@dominio.com): el real solo vive cifrado en aspirante.email',
  MODIFY cuerpo       TEXT         NOT NULL COMMENT 'Resumen del envío ([TIPO] asunto); no se guarda el cuerpo del mensaje',
  MODIFY error_msg    TEXT         NULL     COMMENT 'Error SMTP con las direcciones enmascaradas';
```

**5. Enmascarar lo ya guardado en `correo_log`.** El backend nuevo solo enmascara lo que registra de ahora en adelante.

```sql
UPDATE correo_log
SET destinatario = CASE WHEN destinatario REGEXP '^[^@[:space:]]+@[^@[:space:]]+$'
                        THEN CONCAT(LEFT(destinatario, 1), '***@', SUBSTRING_INDEX(destinatario, '@', -1))
                        ELSE '(sin correo válido)' END
WHERE destinatario NOT LIKE '_***@%' AND destinatario <> '(sin correo válido)';
UPDATE correo_log SET error_msg = '(detalle omitido: contenía una dirección de correo)' WHERE error_msg LIKE '%@%';
```

**6. Verificación.** `npm run test:db` (en una base de pruebas) debe pasar completo; en tu base, `SHOW CREATE TABLE inscripcion;` ya no debe mostrar `ON DELETE CASCADE` y `SHOW TRIGGERS;` debe listar `trg_inscripcion_bi` y `trg_inscripcion_bu`. Frente a una instalación nueva, la base actualizada solo difiere en el **nombre** de tres índices (`fk_grupo_curso_sede`, `fk_grupo_lugar_sede`, `fk_solicitud_curso_sede` en lugar de `idx_grupo_curso_sede`, `idx_grupo_lugar_sede`, `idx_solicitud_curso_sede`: mismas columnas) y en el comentario de `instructor.deleted_at`.

## Rol SUPERVISOR (antes «SUPERUSUARIO»)

Los tres roles oficiales son `ADMIN` (1), `INSTRUCTOR` (2) y `SUPERVISOR` (3). Las bases nuevas ya lo traen así (`seed.sql`). En una base existente, el nombre del rol se actualiza volviendo a aplicar el bloque de catálogos del seed o con una sola sentencia:

```sql
UPDATE rol SET nombre = 'SUPERVISOR' WHERE id = 3;
```

Los identificadores (`rol_id = 3`) no cambian: no hay migración de datos ni de esquema.

## Respaldos y cómo restaurarlos

Los respaldos los hace el contenedor `backup` (ver README principal, Fase 9) y se gobiernan desde la ventana «Respaldos» del Supervisor. Cada archivo `mayzer_AAAAMMDD_HHMMSS.tar.gz.enc` contiene `base_de_datos.sql` y `uploads/` (misma estructura que `/app/uploads`). Se pueden descargar desde la ventana, o copiar del volumen con `docker compose cp backup:/backups/<archivo> .`.

**Restaurar es manual y reemplaza los datos actuales.** Antes, haz un respaldo nuevo.

```bash
# 1) Abrir el respaldo (necesita la misma BACKUP_PASSPHRASE con la que se creó)
export BACKUP_PASSPHRASE='…'
mkdir restaurar
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_PASSPHRASE -in mayzer_AAAAMMDD_HHMMSS.tar.gz.enc | tar -xzf - -C restaurar

# 2) (Recomendado) cargarlo primero en una base NUEVA para revisarlo sin tocar nada
docker compose exec -T db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -e "CREATE DATABASE mayzer_restaurada CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"'
docker compose exec -T db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" mayzer_restaurada' < restaurar/base_de_datos.sql

# 3) Restauración real: detener la aplicación, recrear la base, cargar y devolver los documentos
docker compose stop backend
docker compose exec -T db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -e "DROP DATABASE mayzer_db; CREATE DATABASE mayzer_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"'
docker compose exec -T db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" mayzer_db' < restaurar/base_de_datos.sql
docker compose cp restaurar/uploads/. backend:/app/uploads/
docker compose start backend
docker compose exec -u root backend chown -R node:node /app/uploads
```

La `ENCRYPTION_KEY` del servidor restaurado debe ser **la misma** que cuando se hizo el respaldo; si no, los campos cifrados (documento, correo, teléfono, datos médicos) no se podrán leer.

