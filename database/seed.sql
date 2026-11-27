-- ════════════════════════════════════════════════════════════════════════════
-- MAYZER · seed.sql — datos iniciales (ejecutar DESPUÉS de schema.sql)
-- GENERADO por database/tools/generar_seed.js — no editar a mano los valores cifrados.
--
-- BLOQUE 1 · Catálogos obligatorios (roles, estados, tipos de correo, países, ciudades).
--            Los IDs y nombres deben coincidir con CAT en backend/src/config/db.js.
-- BLOQUE 2 · Datos de DEMOSTRACIÓN (sedes, usuarios de prueba, cursos, grupos, aspirantes...).
--            En producción cargar solo el bloque 1:  npm run db:init -- --sin-demo
--
-- · Re-ejecutable: cada fila se inserta solo si no existe (clave natural); no duplica ni
--   sobrescribe datos operativos. Los catálogos solo normalizan su nombre.
-- · Todos los datos de demostración son FICTICIOS. Los campos cifrados usan la clave pública de
--   demostración (ENCRYPTION_KEY=mayzer-demo-key-solo-pruebas-0001, que es la que usa el backend
--   en desarrollo si no se define ENCRYPTION_KEY). NO usar esa clave en producción.
-- · Contraseña de TODOS los usuarios de prueba: Mayzer2026*   (hash bcrypt, coste 12)
-- ════════════════════════════════════════════════════════════════════════════

SET NAMES utf8mb4;
USE mayzer_db;

-- ── BLOQUE 1 · Catálogos ─────────────────────────────────────────────────────
INSERT INTO rol (id, nombre) VALUES
  (1, 'ADMIN'),
  (2, 'INSTRUCTOR'),
  (3, 'SUPERVISOR')
ON DUPLICATE KEY UPDATE nombre = VALUES(nombre);

INSERT INTO solicitud_estado (id, nombre) VALUES
  (1, 'PENDIENTE'),
  (2, 'EN_REVISION'),
  (3, 'APROBADA'),
  (4, 'RECHAZADA')
ON DUPLICATE KEY UPDATE nombre = VALUES(nombre);

INSERT INTO aspirante_estado (id, nombre) VALUES
  (1, 'PENDIENTE'),
  (2, 'PRE_APROBADO'),
  (3, 'ASIGNADO'),
  (4, 'RECHAZADO')
ON DUPLICATE KEY UPDATE nombre = VALUES(nombre);

INSERT INTO grupo_estado (id, nombre) VALUES
  (1, 'PROGRAMADO'),
  (2, 'EN_CURSO'),
  (3, 'FINALIZADO'),
  (4, 'CANCELADO')
ON DUPLICATE KEY UPDATE nombre = VALUES(nombre);

INSERT INTO inscripcion_estado (id, nombre) VALUES
  (1, 'INSCRITO'),
  (2, 'APROBADO'),
  (3, 'REPROBADO'),
  (4, 'RETIRADO')
ON DUPLICATE KEY UPDATE nombre = VALUES(nombre);

INSERT INTO correo_tipo (id, nombre) VALUES
  (1, 'APROBACION'),
  (2, 'RECHAZO'),
  (3, 'ASIGNACION'),
  (4, 'INFORMACION_CURSO'),
  (5, 'GENERAL'),
  (6, 'APROBACION_SOLICITANTE'),
  (7, 'RECHAZO_SOLICITANTE'),
  (8, 'FINALIZACION_CURSO')
ON DUPLICATE KEY UPDATE nombre = VALUES(nombre);

INSERT INTO pais (nombre) VALUES ('Colombia')
ON DUPLICATE KEY UPDATE nombre = VALUES(nombre);

INSERT INTO ciudad (nombre, departamento, pais)
SELECT 'Palmira', 'Valle del Cauca', 'Colombia' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM ciudad WHERE nombre = 'Palmira' AND departamento = 'Valle del Cauca' AND pais = 'Colombia');
INSERT INTO ciudad (nombre, departamento, pais)
SELECT 'Cali', 'Valle del Cauca', 'Colombia' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM ciudad WHERE nombre = 'Cali' AND departamento = 'Valle del Cauca' AND pais = 'Colombia');
INSERT INTO ciudad (nombre, departamento, pais)
SELECT 'Buga', 'Valle del Cauca', 'Colombia' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM ciudad WHERE nombre = 'Buga' AND departamento = 'Valle del Cauca' AND pais = 'Colombia');
INSERT INTO ciudad (nombre, departamento, pais)
SELECT 'Tuluá', 'Valle del Cauca', 'Colombia' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM ciudad WHERE nombre = 'Tuluá' AND departamento = 'Valle del Cauca' AND pais = 'Colombia');
INSERT INTO ciudad (nombre, departamento, pais)
SELECT 'Yumbo', 'Valle del Cauca', 'Colombia' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM ciudad WHERE nombre = 'Yumbo' AND departamento = 'Valle del Cauca' AND pais = 'Colombia');
INSERT INTO ciudad (nombre, departamento, pais)
SELECT 'Cartago', 'Valle del Cauca', 'Colombia' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM ciudad WHERE nombre = 'Cartago' AND departamento = 'Valle del Cauca' AND pais = 'Colombia');
INSERT INTO ciudad (nombre, departamento, pais)
SELECT 'Jamundí', 'Valle del Cauca', 'Colombia' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM ciudad WHERE nombre = 'Jamundí' AND departamento = 'Valle del Cauca' AND pais = 'Colombia');
INSERT INTO ciudad (nombre, departamento, pais)
SELECT 'Candelaria', 'Valle del Cauca', 'Colombia' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM ciudad WHERE nombre = 'Candelaria' AND departamento = 'Valle del Cauca' AND pais = 'Colombia');

-- @@DEMO_INICIO@@
-- ── BLOQUE 2 · Datos de demostración (FICTICIOS) ─────────────────────────────

SET @ciudad_palmira := (SELECT id FROM ciudad WHERE nombre = 'Palmira' AND departamento = 'Valle del Cauca' AND pais = 'Colombia');
SET @ciudad_cali := (SELECT id FROM ciudad WHERE nombre = 'Cali' AND departamento = 'Valle del Cauca' AND pais = 'Colombia');
-- Empresas / entidades solicitantes (globales)
INSERT INTO empresa (nombre, nit, direccion, telefono, tipo_entidad, email, nombre_contacto, cargo_contacto, ciudad_id)
SELECT 'Constructora Andina SAS', '900100001', 'Calle 10 # 20-30', '3001112233', 'empresa', 'contacto@900100001.test', 'Responsable SST', 'Coordinador', @ciudad_palmira FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM empresa WHERE nit = '900100001');
SET @emp_900100001 := (SELECT id FROM empresa WHERE nit = '900100001');
INSERT INTO empresa (nombre, nit, direccion, telefono, tipo_entidad, email, nombre_contacto, cargo_contacto, ciudad_id)
SELECT 'Ingenio del Valle SA', '900100002', 'Calle 10 # 20-30', '3001112233', 'empresa', 'contacto@900100002.test', 'Responsable SST', 'Coordinador', @ciudad_cali FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM empresa WHERE nit = '900100002');
SET @emp_900100002 := (SELECT id FROM empresa WHERE nit = '900100002');
INSERT INTO empresa (nombre, nit, direccion, telefono, tipo_entidad, email, nombre_contacto, cargo_contacto, ciudad_id)
SELECT 'Servicios Eléctricos del Pacífico', '900100003', 'Calle 10 # 20-30', '3001112233', 'empresa', 'contacto@900100003.test', 'Responsable SST', 'Coordinador', @ciudad_palmira FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM empresa WHERE nit = '900100003');
SET @emp_900100003 := (SELECT id FROM empresa WHERE nit = '900100003');

-- Supervisor global (sin sede)
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Supervisor Global', 'superadmin', 'superadmin@mayzer.test', '$2a$12$v2pVvqm/1BjT44.VoV9tXuBbzq1a2G5H9/tJOIP7XgC6MbjDg1J.W', 3, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'superadmin' OR email = 'superadmin@mayzer.test');

-- ═══ Sede Centro ═══
INSERT INTO sede (ciudad_id, nombre, direccion, telefono, email, activo)
SELECT @ciudad_palmira, 'Sede Centro', 'Calle 40 # 27-267', '6020000000', 'centro@mayzer.test', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sede WHERE ciudad_id = @ciudad_palmira AND nombre = 'Sede Centro');
SET @sede_centro := (SELECT id FROM sede WHERE ciudad_id = @ciudad_palmira AND nombre = 'Sede Centro');
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Marta Lucía Ortiz', 'admin_centro1', 'admin_centro1@mayzer.test', '$2a$12$v2pVvqm/1BjT44.VoV9tXuBbzq1a2G5H9/tJOIP7XgC6MbjDg1J.W', 1, @sede_centro FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'admin_centro1' OR email = 'admin_centro1@mayzer.test');
SET @adm_centro := (SELECT id FROM usuario WHERE nombre_usuario = 'admin_centro1');
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Julián Esteban Mora', 'ins_centro1', 'ins_centro1@mayzer.test', '$2a$12$v2pVvqm/1BjT44.VoV9tXuBbzq1a2G5H9/tJOIP7XgC6MbjDg1J.W', 2, @sede_centro FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'ins_centro1' OR email = 'ins_centro1@mayzer.test');
SET @usr_ins_centro1 := (SELECT id FROM usuario WHERE nombre_usuario = 'ins_centro1');
INSERT INTO instructor (usuario_id, especialidad, experiencia_anios, horas_maximas, telefono, color)
SELECT @usr_ins_centro1, 'Trabajo seguro en alturas', 5, 40, '3000001000', '#FF6719' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM instructor WHERE usuario_id = @usr_ins_centro1);
SET @ins_centro0 := (SELECT id FROM instructor WHERE usuario_id = @usr_ins_centro1);
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Paola Andrea Vélez', 'ins_centro2', 'ins_centro2@mayzer.test', '$2a$12$v2pVvqm/1BjT44.VoV9tXuBbzq1a2G5H9/tJOIP7XgC6MbjDg1J.W', 2, @sede_centro FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'ins_centro2' OR email = 'ins_centro2@mayzer.test');
SET @usr_ins_centro2 := (SELECT id FROM usuario WHERE nombre_usuario = 'ins_centro2');
INSERT INTO instructor (usuario_id, especialidad, experiencia_anios, horas_maximas, telefono, color)
SELECT @usr_ins_centro2, 'Trabajo seguro en alturas', 6, 40, '3000001001', '#2563EB' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM instructor WHERE usuario_id = @usr_ins_centro2);
SET @ins_centro1 := (SELECT id FROM instructor WHERE usuario_id = @usr_ins_centro2);
INSERT INTO lugar (nombre, direccion, capacidad, activo, sede_id)
SELECT 'Aula 1 Sede Centro', 'Calle 40 # 27-267', 30, 1, @sede_centro FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM lugar WHERE sede_id = @sede_centro AND nombre = 'Aula 1 Sede Centro');
SET @lug_centro0 := (SELECT id FROM lugar WHERE sede_id = @sede_centro AND nombre = 'Aula 1 Sede Centro');
INSERT INTO lugar (nombre, direccion, capacidad, activo, sede_id)
SELECT 'Taller de alturas Sede Centro', 'Calle 40 # 27-267', 20, 1, @sede_centro FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM lugar WHERE sede_id = @sede_centro AND nombre = 'Taller de alturas Sede Centro');
SET @lug_centro1 := (SELECT id FROM lugar WHERE sede_id = @sede_centro AND nombre = 'Taller de alturas Sede Centro');
INSERT INTO curso (nombre, descripcion, requerimientos_inscripcion, intensidad_horaria, certificable, activo, sede_id, created_by)
SELECT 'Trabajo Seguro en Alturas – Avanzado', 'Formación para identificar peligros y aplicar medidas de prevención y protección en trabajo en alturas.', 'Documento de identidad vigente y examen médico ocupacional apto para alturas.', 40, 1, 1, @sede_centro, @adm_centro FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM curso WHERE sede_id = @sede_centro AND nombre = 'Trabajo Seguro en Alturas – Avanzado');
SET @cur_centro0 := (SELECT id FROM curso WHERE sede_id = @sede_centro AND nombre = 'Trabajo Seguro en Alturas – Avanzado');
INSERT INTO curso (nombre, descripcion, requerimientos_inscripcion, intensidad_horaria, certificable, activo, sede_id, created_by)
SELECT 'Coordinador de Trabajo en Alturas', 'Formación para coordinadores encargados del sistema de prevención y protección contra caídas.', 'Documento de identidad vigente y examen médico ocupacional apto para alturas.', 80, 1, 1, @sede_centro, @adm_centro FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM curso WHERE sede_id = @sede_centro AND nombre = 'Coordinador de Trabajo en Alturas');
SET @cur_centro1 := (SELECT id FROM curso WHERE sede_id = @sede_centro AND nombre = 'Coordinador de Trabajo en Alturas');
INSERT INTO curso (nombre, descripcion, requerimientos_inscripcion, intensidad_horaria, certificable, activo, sede_id, created_by)
SELECT 'Reentrenamiento en Alturas', 'Actualización periódica para trabajadores autorizados en alturas.', 'Documento de identidad vigente y examen médico ocupacional apto para alturas.', 8, 1, 1, @sede_centro, @adm_centro FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM curso WHERE sede_id = @sede_centro AND nombre = 'Reentrenamiento en Alturas');
SET @cur_centro2 := (SELECT id FROM curso WHERE sede_id = @sede_centro AND nombre = 'Reentrenamiento en Alturas');
INSERT INTO curso (nombre, descripcion, requerimientos_inscripcion, intensidad_horaria, certificable, activo, sede_id, created_by)
SELECT 'Rescate Industrial en Alturas', 'Técnicas de rescate y atención de emergencias en trabajos en alturas.', 'Documento de identidad vigente y examen médico ocupacional apto para alturas.', 40, 1, 1, @sede_centro, @adm_centro FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM curso WHERE sede_id = @sede_centro AND nombre = 'Rescate Industrial en Alturas');
SET @cur_centro3 := (SELECT id FROM curso WHERE sede_id = @sede_centro AND nombre = 'Rescate Industrial en Alturas');
INSERT INTO grupo (codigo, nombre, sede_id, curso_id, instructor_id, lugar_id, cupo_maximo, estado_id, fecha_inicio, fecha_fin, observaciones, created_by)
SELECT 1, 'Grupo 1 Sede Centro', @sede_centro, @cur_centro0, @ins_centro0, @lug_centro0, 20, 1, CURDATE() + INTERVAL 7 DAY, CURDATE() + INTERVAL 11 DAY, 'Grupo programado de demostración.', @adm_centro FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM grupo WHERE sede_id = @sede_centro AND codigo = 1);
SET @grp_centro1 := (SELECT id FROM grupo WHERE sede_id = @sede_centro AND codigo = 1);
INSERT INTO instructor_grupo_historial (instructor_id, grupo_id, fecha_asignacion, asignado_por, nota)
SELECT @ins_centro0, @grp_centro1, NOW(), @adm_centro, 'Asignación inicial.' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM instructor_grupo_historial WHERE instructor_id = @ins_centro0 AND grupo_id = @grp_centro1);
INSERT INTO evento (grupo_id, titulo, fecha_inicio, fecha_fin, hora_inicio, hora_fin, lugar_id, observaciones, created_by)
SELECT @grp_centro1, 'Clase inaugural', CURDATE() + INTERVAL 7 DAY, CURDATE() + INTERVAL 7 DAY, '08:00:00', '12:00:00', @lug_centro0, 'Sesión inicial del grupo.', @adm_centro FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM evento WHERE grupo_id = @grp_centro1 AND titulo = 'Clase inaugural');
INSERT INTO evento (grupo_id, titulo, fecha_inicio, fecha_fin, hora_inicio, hora_fin, lugar_id, observaciones, created_by)
SELECT @grp_centro1, 'Práctica de campo', CURDATE() + INTERVAL 11 DAY, CURDATE() + INTERVAL 11 DAY, '13:00:00', '17:00:00', @lug_centro0, 'Práctica y evaluación.', @adm_centro FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM evento WHERE grupo_id = @grp_centro1 AND titulo = 'Práctica de campo');
INSERT INTO grupo (codigo, nombre, sede_id, curso_id, instructor_id, lugar_id, cupo_maximo, estado_id, fecha_inicio, fecha_fin, observaciones, created_by)
SELECT 2, 'Grupo 2 Sede Centro', @sede_centro, @cur_centro1, @ins_centro1, @lug_centro1, 15, 2, CURDATE() - INTERVAL 2 DAY, CURDATE() + INTERVAL 3 DAY, 'Grupo en curso de demostración.', @adm_centro FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM grupo WHERE sede_id = @sede_centro AND codigo = 2);
SET @grp_centro2 := (SELECT id FROM grupo WHERE sede_id = @sede_centro AND codigo = 2);
INSERT INTO instructor_grupo_historial (instructor_id, grupo_id, fecha_asignacion, asignado_por, nota)
SELECT @ins_centro1, @grp_centro2, NOW(), @adm_centro, 'Asignación inicial.' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM instructor_grupo_historial WHERE instructor_id = @ins_centro1 AND grupo_id = @grp_centro2);
INSERT INTO evento (grupo_id, titulo, fecha_inicio, fecha_fin, hora_inicio, hora_fin, lugar_id, observaciones, created_by)
SELECT @grp_centro2, 'Clase inaugural', CURDATE() - INTERVAL 2 DAY, CURDATE() - INTERVAL 2 DAY, '08:00:00', '12:00:00', @lug_centro1, 'Sesión inicial del grupo.', @adm_centro FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM evento WHERE grupo_id = @grp_centro2 AND titulo = 'Clase inaugural');
INSERT INTO evento (grupo_id, titulo, fecha_inicio, fecha_fin, hora_inicio, hora_fin, lugar_id, observaciones, created_by)
SELECT @grp_centro2, 'Práctica de campo', CURDATE() + INTERVAL 3 DAY, CURDATE() + INTERVAL 3 DAY, '13:00:00', '17:00:00', @lug_centro1, 'Práctica y evaluación.', @adm_centro FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM evento WHERE grupo_id = @grp_centro2 AND titulo = 'Práctica de campo');
INSERT INTO grupo (codigo, nombre, sede_id, curso_id, instructor_id, lugar_id, cupo_maximo, estado_id, fecha_inicio, fecha_fin, observaciones, created_by)
SELECT 3, 'Grupo 3 Sede Centro', @sede_centro, @cur_centro2, @ins_centro0, @lug_centro0, 25, 3, CURDATE() - INTERVAL 25 DAY, CURDATE() - INTERVAL 21 DAY, 'Grupo finalizado de demostración.', @adm_centro FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM grupo WHERE sede_id = @sede_centro AND codigo = 3);
SET @grp_centro3 := (SELECT id FROM grupo WHERE sede_id = @sede_centro AND codigo = 3);
INSERT INTO instructor_grupo_historial (instructor_id, grupo_id, fecha_asignacion, asignado_por, nota)
SELECT @ins_centro0, @grp_centro3, NOW(), @adm_centro, 'Asignación inicial.' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM instructor_grupo_historial WHERE instructor_id = @ins_centro0 AND grupo_id = @grp_centro3);
INSERT INTO evento (grupo_id, titulo, fecha_inicio, fecha_fin, hora_inicio, hora_fin, lugar_id, observaciones, created_by)
SELECT @grp_centro3, 'Clase inaugural', CURDATE() - INTERVAL 25 DAY, CURDATE() - INTERVAL 25 DAY, '08:00:00', '12:00:00', @lug_centro0, 'Sesión inicial del grupo.', @adm_centro FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM evento WHERE grupo_id = @grp_centro3 AND titulo = 'Clase inaugural');
INSERT INTO evento (grupo_id, titulo, fecha_inicio, fecha_fin, hora_inicio, hora_fin, lugar_id, observaciones, created_by)
SELECT @grp_centro3, 'Práctica de campo', CURDATE() - INTERVAL 21 DAY, CURDATE() - INTERVAL 21 DAY, '13:00:00', '17:00:00', @lug_centro0, 'Práctica y evaluación.', @adm_centro FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM evento WHERE grupo_id = @grp_centro3 AND titulo = 'Práctica de campo');
INSERT INTO solicitud (empresa_id, curso_id, sede_id, num_aspirantes, observaciones, estado_id)
SELECT @emp_900100001, @cur_centro0, @sede_centro, 2, 'Sede Centro · Solicitud para personal operativo.', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE sede_id = @sede_centro AND observaciones = 'Sede Centro · Solicitud para personal operativo.');
SET @sol_centro0 := (SELECT id FROM solicitud WHERE sede_id = @sede_centro AND observaciones = 'Sede Centro · Solicitud para personal operativo.');
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_centro0, 'Juan', 'David', 'Martínez', 'López', 'Juan David Martínez López', 'CC', 'enc:v2:5abe2a0f541b7d29bfd13c77:b03616ab49f08a431be3d7451a5638ee:a40582f5cf95a1d8257d', 'b21853654231f5ae9982494e17a4f9de8789610545d58972702eec3668360cdf', 'enc:v2:77596bff2772ea29a4a2045b:80da387e1d9bf031f3bad89bdf0003e4:6df12ff5e69ecd9933223b9475e5f862e9f4aca3b9280c101884', 'enc:v2:0439c42e91e3e7ba7a8880c6:0f926aa56f9aee70cdd63416c1a288d0:26d265ae85f71caf4ae4', '1981-02-11', 1, 'doc_0_demo0001.pdf', NULL, NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'b21853654231f5ae9982494e17a4f9de8789610545d58972702eec3668360cdf');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'b21853654231f5ae9982494e17a4f9de8789610545d58972702eec3668360cdf' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'A+', 'enc:v2:9c25fb834235aa518d032085:e03ac3c2f6a80aa201ebaca3953210fb:c17cff7bc5543c8ceffe3b', 'enc:v2:19311b058c7e9b83982c95b5:33179fef4142ad9bfb14b387479916d1:9dff08477cab4698', 'enc:v2:19c8d991efd6f3045eacb969:755faf0051def32c1218de70c6b540d1:032b3eb32970d9', 'enc:v2:3446e977f312e4029eeee006:bb3f2747ba60320bec7dbe0c5ce093d5:1d81adabae99ac' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100001, 'Tecnólogo', 'Operario', 'Operaciones', 'Agroindustrial', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_centro0, 'Valentina', 'María', 'Gómez', 'Ruiz', 'Valentina María Gómez Ruiz', 'CC', 'enc:v2:bb82dd55d6aa920b8cb2e160:7f5255da49e598c1194803b2ff87854b:b874a1b5855191f6c39b', '747f8dfde68ae88a05a83e63f7e2701a5ad939fcdd37ba328e983d2404b3d233', 'enc:v2:dde4dc022be15fc4eee2e2d1:0ded1b83562ea0249d239a1035afb1a3:1e97ffb23f8fbe6e421e619ffe83e4c090acffe29f290c978d048e23', 'enc:v2:c9aefdbe35a32b45b7b83523:44d38ab4807422b360e443eca32c5533:c875a2c1cfa41e9a3e2c', '1982-03-12', 2, 'doc_0_demo0002.pdf', NULL, @adm_centro, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '747f8dfde68ae88a05a83e63f7e2701a5ad939fcdd37ba328e983d2404b3d233');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '747f8dfde68ae88a05a83e63f7e2701a5ad939fcdd37ba328e983d2404b3d233' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'B+', 'enc:v2:a35f480ee28fcb01fbe28f9b:476f0208d46c5a2678ffc21d9ac9651a:55b18b4e5f34c1c8936a79', 'enc:v2:e6c98ca558ce37f9868bb4cd:4f5a5d12ccff5fd25c32a9809fc21635:f546348f8e77d27b', 'enc:v2:ac8eb8ca0a006ee616e6dd57:a1dae14126f420b3928eb7d42e17ef9e:d269b5c1e0284e', 'enc:v2:672c63010cb7ee8df2d88949:3f3ce7bbc9ab09ff125de427dbe22b99:41a7b8a3cb4472' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100001, 'Bachillerato', 'Operario', 'Operaciones', 'Energía', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO solicitud (empresa_id, curso_id, sede_id, num_aspirantes, observaciones, estado_id)
SELECT @emp_900100002, @cur_centro1, @sede_centro, 2, 'Sede Centro · Capacitación para trabajadores de campo.', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE sede_id = @sede_centro AND observaciones = 'Sede Centro · Capacitación para trabajadores de campo.');
SET @sol_centro1 := (SELECT id FROM solicitud WHERE sede_id = @sede_centro AND observaciones = 'Sede Centro · Capacitación para trabajadores de campo.');
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_centro1, 'Andrés', '', 'Ramírez', 'Cruz', 'Andrés Ramírez Cruz', 'CC', 'enc:v2:0bb50cfcbbbd760c65d5ee43:2d9f6e3a43a2ce753137f12e4898c702:ece67b0bb5ad6ea5628b', 'c512e9c49649b7f5fe870af150707ef7dd76b9ea63fd427372eb17f5008f5142', 'enc:v2:890bcda4e0cc6325f47a8904:7c79592e237be3be900595f249c680b6:817aa13e98da26e6d771d3a3e2e8d2851c911f45f56bca7e2ec4e7', 'enc:v2:9ec38223bbc97f3dd1f0ad83:dba0eb6e5f048a6ff9593fa607e41751:5d64d08ba1c64e492cdf', '1983-04-13', 3, 'doc_0_demo0003.pdf', NULL, @adm_centro, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'c512e9c49649b7f5fe870af150707ef7dd76b9ea63fd427372eb17f5008f5142');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'c512e9c49649b7f5fe870af150707ef7dd76b9ea63fd427372eb17f5008f5142' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O-', 'enc:v2:fdf2ccdd140822a84291dce5:39eeba82ca9f2245ae0733ebe7ac27b5:329dc3cb5bc2039ea08d8c', 'enc:v2:c8b964986d068d8486309c86:d35eb36b115e7d6212b030b15db0a8ea:26057a01adb28386', 'enc:v2:a502c4c482bc8c8c6c83a012:b26f56a8b1f3f6dc08116948e47a472f:2b41002f95ab73', 'enc:v2:96a164a90742afa72171745c:4ff804f55ed1094f98723dd2b773e273:f85a00740f8765' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100002, 'Técnico', 'Operario', 'Operaciones', 'Construcción', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO inscripcion (aspirante_id, grupo_id, estado_id)
SELECT @asp, @grp_centro2, 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM inscripcion WHERE aspirante_id = @asp AND grupo_id = @grp_centro2);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_centro1, 'Camila', 'Alejandra', 'Pérez', 'Moreno', 'Camila Alejandra Pérez Moreno', 'CC', 'enc:v2:a014d4fd4f89a122860871d6:2762824132c04b128df02e521dbc8040:c54c81c201cf6b3c4d9b', '264b73dae5593d28259658d271190560e220a491633e0449e19a939f6a659e7a', 'enc:v2:21a9026093d80629205e8d2c:a3b4137e856e8c0b093b78bc2f1a35b4:4e1a72cfcc10802190d050b5425c39530a423d95cfc31f8e41', 'enc:v2:f542b7ca53255a1b2104f447:7881750ce54ed445540d0fb926a83d1c:9f4ee8695570231e87ea', '1984-05-14', 3, 'doc_0_demo0004.pdf', NULL, @adm_centro, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '264b73dae5593d28259658d271190560e220a491633e0449e19a939f6a659e7a');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '264b73dae5593d28259658d271190560e220a491633e0449e19a939f6a659e7a' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'AB+', 'enc:v2:886668906481f7c220dd9637:1e411707a12b344d756b5c96a97731cb:3d2d41af2c293896700f82', 'enc:v2:b7fae37d9e1f2a235ae1dbc6:8c2254610f6b9b0b7a940463b875bce8:f8b21f093589cd61', 'enc:v2:7385dec32c6e1d605f4c2ba6:7864b27f9c352ed7aaca64b90e1eb406:594765fc81dafd', 'enc:v2:33e831e6390e3aa9c6a2b5e8:4689fc3db6cedf2ee2b6f605323c861d:ed44298ad76663fa83291acd3b6116' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100002, 'Tecnólogo', 'Operario', 'Operaciones', 'Agroindustrial', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO inscripcion (aspirante_id, grupo_id, estado_id)
SELECT @asp, @grp_centro2, 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM inscripcion WHERE aspirante_id = @asp AND grupo_id = @grp_centro2);
INSERT INTO solicitud (empresa_id, curso_id, sede_id, num_aspirantes, observaciones, estado_id)
SELECT @emp_900100003, @cur_centro2, @sede_centro, 4, 'Sede Centro · Reentrenamiento del personal de mantenimiento.', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE sede_id = @sede_centro AND observaciones = 'Sede Centro · Reentrenamiento del personal de mantenimiento.');
SET @sol_centro2 := (SELECT id FROM solicitud WHERE sede_id = @sede_centro AND observaciones = 'Sede Centro · Reentrenamiento del personal de mantenimiento.');
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_centro2, 'Sebastián', '', 'Torres', 'Vargas', 'Sebastián Torres Vargas', 'CC', 'enc:v2:d5a709b91920945988c7f7d4:0fbc566c899f87cdb2e6ee6edbf900c6:9f47522c1498ac831fe7', 'f22af5ad008b27409d4d5bfb015fe6fcc152c5bece7b8e06cd2b18766e72d5c5', 'enc:v2:6e2a3153324e3d7b6230c152:fb01a5971002778d9206987b6ed55e56:7a78b19dfe8dd4f40c79542bc132b40310e52be9628b11c60dd23826fa', 'enc:v2:812af33473dc8ba8ffe40351:8c361ff8ad99473fd4e1da73fb28e61b:b830d9d062c68a32c7fc', '1985-06-15', 3, 'doc_0_demo0005.pdf', NULL, @adm_centro, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'f22af5ad008b27409d4d5bfb015fe6fcc152c5bece7b8e06cd2b18766e72d5c5');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'f22af5ad008b27409d4d5bfb015fe6fcc152c5bece7b8e06cd2b18766e72d5c5' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O+', 'enc:v2:f239c0c93713ca3862453a6f:bc97743db7a2f1dc250eff0e4452b53e:fed2c573d7e19be48e8339', 'enc:v2:a91de4b57d55a5f4c54a6f78:fdda8b3f6696b249b8eb4b36a33b8b51:e4a47cbdf42bc0ac', 'enc:v2:14e924eece69dccb7677fd63:59f1b6449d972f1ae6ea188527c7a9b6:e6d8e689a66006', 'enc:v2:21f92b1d3ac88a059ad7d3ef:1bcb4e9dd90f7398fe4030066d869088:85e56642e7629c' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100003, 'Bachillerato', 'Operario', 'Operaciones', 'Energía', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO inscripcion (aspirante_id, grupo_id, estado_id)
SELECT @asp, @grp_centro3, 2 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM inscripcion WHERE aspirante_id = @asp AND grupo_id = @grp_centro3);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_centro2, 'Natalia', 'Sofía', 'Castro', 'Díaz', 'Natalia Sofía Castro Díaz', 'CC', 'enc:v2:25362fc13dbf181b951594d6:a36440a81d65d698c098e4ce6e6b0841:7183aebe007d237a323d', '64f16039b6a10517fdf10eb82c7fe0dbbda82d49352210050ff6ff03b9b2edf7', 'enc:v2:02467bc124f518605efa469f:579e71051d12e558e143b6b61369d41c:bd6de62308414774dbac8621aa18099986c337e7e3f6bd2dc92810', 'enc:v2:1bd5ea8a9b3d4a4f1e966c89:76147b62052be3beed61f886a960a13f:ff417e821e6e7f618c01', '1986-07-16', 3, 'doc_0_demo0006.pdf', NULL, @adm_centro, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '64f16039b6a10517fdf10eb82c7fe0dbbda82d49352210050ff6ff03b9b2edf7');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '64f16039b6a10517fdf10eb82c7fe0dbbda82d49352210050ff6ff03b9b2edf7' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'A+', 'enc:v2:af2e21194f2c4fb27d58205b:be1a9ac18dd72197c4d8bfb017eee3e0:9d702f25434b38d15bb257', 'enc:v2:e6d4a51eabfa76073009a6c8:bb2bcdf70df7168eb762debf6ba9c97e:19918fae01fa53ad', 'enc:v2:5a209e18ca5befab56957d3b:9b6eace48b31dcd6d3e3747ea373e252:83db3b09f468cf', 'enc:v2:857c6918bbdd4c0659c32dce:206f57e64fb08d5714f616174eab5f32:151076cf0785c2' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100003, 'Técnico', 'Operario', 'Operaciones', 'Construcción', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO inscripcion (aspirante_id, grupo_id, estado_id)
SELECT @asp, @grp_centro3, 3 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM inscripcion WHERE aspirante_id = @asp AND grupo_id = @grp_centro3);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_centro2, 'Óscar', '', 'Muñoz', 'Peña', 'Óscar Muñoz Peña', 'CC', 'enc:v2:71305f7e65ac126d286c216d:a101e74ac1e1b3c804206cc923489aee:84a262c5297d873845f1', '6df6bf4bb3a9aee50172f587aaa10513a3a3c213ed8a54d8b930197dc9b4c6ea', 'enc:v2:a1cdef998a12cf894c056d17:81853713bb7ac939a769a41d8617204a:5d6bfca4e39bc9632ee7651214e06ab3c5e4b399f5553536', 'enc:v2:5c4f5da1607fc3c67b6fb9a4:010b05ec3ab9f062ec8be4e412d0cac9:a38d66132f1aab57eab7', '1987-08-17', 4, 'doc_0_demo0007.pdf', 'No presenta el examen médico ocupacional exigido.', @adm_centro, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '6df6bf4bb3a9aee50172f587aaa10513a3a3c213ed8a54d8b930197dc9b4c6ea');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '6df6bf4bb3a9aee50172f587aaa10513a3a3c213ed8a54d8b930197dc9b4c6ea' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'B+', 'enc:v2:937f1523986ebeaeaad83f17:df9b36ba138a0933a0fc18887f71b069:2f8984ef49017d6da4937a', 'enc:v2:dfeafa9e0616a3a7c5312d48:ecb00eaa15f0c390f689f6bb3675b804:08d42d294d2cf443', 'enc:v2:251a7904dc17b29d803c8da5:a0a9157b343a8138b63c1ef428904dea:f4597e4b528e47', 'enc:v2:da74d4db72f646bb779c06a3:7a9b46c438138a9fbcc096b321700073:3c53d30ba050bc' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100003, 'Tecnólogo', 'Operario', 'Operaciones', 'Agroindustrial', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_centro2, 'Daniela', 'Isabel', 'Hincapié', 'Ñañez', 'Daniela Isabel Hincapié Ñañez', 'CC', 'enc:v2:e7a95e37d682fc69eed32f00:720462f04c7bd2f2662f856c1bf9b309:05a19e64dfc79ba3cd78', '7c694fc64b0a56ffd64497a17a0ad711cdf23387013b3710f46ba57e7af9f413', 'enc:v2:5c2f14e3fc58e819c228b39a:bb514ad8f29123f0edbb68a5552ef16f:2789e095ee22c6ac62b69724068828dc2788eed182b498ba53f115bf62', 'enc:v2:cb051913a11c60e8de30337c:81747387d5fc8b13f055bc89d02178a3:79eb7de86ab243a93f68', '1988-09-18', 1, 'doc_0_demo0008.pdf', NULL, NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '7c694fc64b0a56ffd64497a17a0ad711cdf23387013b3710f46ba57e7af9f413');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '7c694fc64b0a56ffd64497a17a0ad711cdf23387013b3710f46ba57e7af9f413' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O-', 'enc:v2:457e38eb45b04e022a35c754:3e71baed98590eab5f038f817e2c0da8:1800c6f2d50bd3137b813b', 'enc:v2:511d932d1f6709b408db9c23:7e66f530aaabcc554ab07618e4a133f2:7eddee05e9534dcd', 'enc:v2:65124317d88f75cc8e9f4a69:f14cebea0fbbf61e55007bb18269d1ff:026345ef78e906', 'enc:v2:2935b3f57456e083a23c63c7:16cfb054621b2feb74bfe82626f0318b:269c599923417656dd2bac5846ab6c' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100003, 'Bachillerato', 'Operario', 'Operaciones', 'Energía', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO correo_log (aspirante_id, empresa_id, enviado_por, tipo_id, destinatario, asunto, cuerpo, estado, error_msg)
SELECT NULL, @emp_900100001, @adm_centro, 5, 'c***@900100001.test', 'Información de solicitud (demostración)', 'Su solicitud se encuentra en revisión.', 'ENVIADO', NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM correo_log WHERE destinatario = 'c***@900100001.test' AND asunto = 'Información de solicitud (demostración)');
INSERT INTO auditoria_log (tabla, operacion, registro_id, usuario_id, sede_id, dato_antes, dato_despues, ip_origen, user_agent)
SELECT 'solicitud', 'CREATE', @sol_centro0, @adm_centro, @sede_centro, NULL, JSON_OBJECT('sede', 'Sede Centro', 'origen', 'seed'), '127.0.0.1', 'Seed/MAYZER' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM auditoria_log WHERE sede_id = @sede_centro AND user_agent = 'Seed/MAYZER');

-- ═══ Sede Norte ═══
INSERT INTO sede (ciudad_id, nombre, direccion, telefono, email, activo)
SELECT @ciudad_palmira, 'Sede Norte', 'Carrera 28 # 18-55', '6020000000', 'norte@mayzer.test', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sede WHERE ciudad_id = @ciudad_palmira AND nombre = 'Sede Norte');
SET @sede_norte := (SELECT id FROM sede WHERE ciudad_id = @ciudad_palmira AND nombre = 'Sede Norte');
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Sandra Milena Cruz', 'admin_norte1', 'admin_norte1@mayzer.test', '$2a$12$v2pVvqm/1BjT44.VoV9tXuBbzq1a2G5H9/tJOIP7XgC6MbjDg1J.W', 1, @sede_norte FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'admin_norte1' OR email = 'admin_norte1@mayzer.test');
SET @adm_norte := (SELECT id FROM usuario WHERE nombre_usuario = 'admin_norte1');
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Diego Armando Páez', 'ins_norte1', 'ins_norte1@mayzer.test', '$2a$12$v2pVvqm/1BjT44.VoV9tXuBbzq1a2G5H9/tJOIP7XgC6MbjDg1J.W', 2, @sede_norte FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'ins_norte1' OR email = 'ins_norte1@mayzer.test');
SET @usr_ins_norte1 := (SELECT id FROM usuario WHERE nombre_usuario = 'ins_norte1');
INSERT INTO instructor (usuario_id, especialidad, experiencia_anios, horas_maximas, telefono, color)
SELECT @usr_ins_norte1, 'Trabajo seguro en alturas', 5, 40, '3000001010', '#FF6719' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM instructor WHERE usuario_id = @usr_ins_norte1);
SET @ins_norte0 := (SELECT id FROM instructor WHERE usuario_id = @usr_ins_norte1);
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Lorena Patricia Sanz', 'ins_norte2', 'ins_norte2@mayzer.test', '$2a$12$v2pVvqm/1BjT44.VoV9tXuBbzq1a2G5H9/tJOIP7XgC6MbjDg1J.W', 2, @sede_norte FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'ins_norte2' OR email = 'ins_norte2@mayzer.test');
SET @usr_ins_norte2 := (SELECT id FROM usuario WHERE nombre_usuario = 'ins_norte2');
INSERT INTO instructor (usuario_id, especialidad, experiencia_anios, horas_maximas, telefono, color)
SELECT @usr_ins_norte2, 'Trabajo seguro en alturas', 6, 40, '3000001011', '#2563EB' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM instructor WHERE usuario_id = @usr_ins_norte2);
SET @ins_norte1 := (SELECT id FROM instructor WHERE usuario_id = @usr_ins_norte2);
INSERT INTO lugar (nombre, direccion, capacidad, activo, sede_id)
SELECT 'Aula 1 Sede Norte', 'Carrera 28 # 18-55', 30, 1, @sede_norte FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM lugar WHERE sede_id = @sede_norte AND nombre = 'Aula 1 Sede Norte');
SET @lug_norte0 := (SELECT id FROM lugar WHERE sede_id = @sede_norte AND nombre = 'Aula 1 Sede Norte');
INSERT INTO lugar (nombre, direccion, capacidad, activo, sede_id)
SELECT 'Taller de alturas Sede Norte', 'Carrera 28 # 18-55', 20, 1, @sede_norte FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM lugar WHERE sede_id = @sede_norte AND nombre = 'Taller de alturas Sede Norte');
SET @lug_norte1 := (SELECT id FROM lugar WHERE sede_id = @sede_norte AND nombre = 'Taller de alturas Sede Norte');
INSERT INTO curso (nombre, descripcion, requerimientos_inscripcion, intensidad_horaria, certificable, activo, sede_id, created_by)
SELECT 'Trabajo Seguro en Alturas – Avanzado', 'Formación para identificar peligros y aplicar medidas de prevención y protección en trabajo en alturas.', 'Documento de identidad vigente y examen médico ocupacional apto para alturas.', 40, 1, 1, @sede_norte, @adm_norte FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM curso WHERE sede_id = @sede_norte AND nombre = 'Trabajo Seguro en Alturas – Avanzado');
SET @cur_norte0 := (SELECT id FROM curso WHERE sede_id = @sede_norte AND nombre = 'Trabajo Seguro en Alturas – Avanzado');
INSERT INTO curso (nombre, descripcion, requerimientos_inscripcion, intensidad_horaria, certificable, activo, sede_id, created_by)
SELECT 'Coordinador de Trabajo en Alturas', 'Formación para coordinadores encargados del sistema de prevención y protección contra caídas.', 'Documento de identidad vigente y examen médico ocupacional apto para alturas.', 80, 1, 1, @sede_norte, @adm_norte FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM curso WHERE sede_id = @sede_norte AND nombre = 'Coordinador de Trabajo en Alturas');
SET @cur_norte1 := (SELECT id FROM curso WHERE sede_id = @sede_norte AND nombre = 'Coordinador de Trabajo en Alturas');
INSERT INTO curso (nombre, descripcion, requerimientos_inscripcion, intensidad_horaria, certificable, activo, sede_id, created_by)
SELECT 'Reentrenamiento en Alturas', 'Actualización periódica para trabajadores autorizados en alturas.', 'Documento de identidad vigente y examen médico ocupacional apto para alturas.', 8, 1, 1, @sede_norte, @adm_norte FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM curso WHERE sede_id = @sede_norte AND nombre = 'Reentrenamiento en Alturas');
SET @cur_norte2 := (SELECT id FROM curso WHERE sede_id = @sede_norte AND nombre = 'Reentrenamiento en Alturas');
INSERT INTO curso (nombre, descripcion, requerimientos_inscripcion, intensidad_horaria, certificable, activo, sede_id, created_by)
SELECT 'Rescate Industrial en Alturas', 'Técnicas de rescate y atención de emergencias en trabajos en alturas.', 'Documento de identidad vigente y examen médico ocupacional apto para alturas.', 40, 1, 1, @sede_norte, @adm_norte FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM curso WHERE sede_id = @sede_norte AND nombre = 'Rescate Industrial en Alturas');
SET @cur_norte3 := (SELECT id FROM curso WHERE sede_id = @sede_norte AND nombre = 'Rescate Industrial en Alturas');
INSERT INTO grupo (codigo, nombre, sede_id, curso_id, instructor_id, lugar_id, cupo_maximo, estado_id, fecha_inicio, fecha_fin, observaciones, created_by)
SELECT 1, 'Grupo 1 Sede Norte', @sede_norte, @cur_norte0, @ins_norte0, @lug_norte0, 20, 1, CURDATE() + INTERVAL 7 DAY, CURDATE() + INTERVAL 11 DAY, 'Grupo programado de demostración.', @adm_norte FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM grupo WHERE sede_id = @sede_norte AND codigo = 1);
SET @grp_norte1 := (SELECT id FROM grupo WHERE sede_id = @sede_norte AND codigo = 1);
INSERT INTO instructor_grupo_historial (instructor_id, grupo_id, fecha_asignacion, asignado_por, nota)
SELECT @ins_norte0, @grp_norte1, NOW(), @adm_norte, 'Asignación inicial.' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM instructor_grupo_historial WHERE instructor_id = @ins_norte0 AND grupo_id = @grp_norte1);
INSERT INTO evento (grupo_id, titulo, fecha_inicio, fecha_fin, hora_inicio, hora_fin, lugar_id, observaciones, created_by)
SELECT @grp_norte1, 'Clase inaugural', CURDATE() + INTERVAL 7 DAY, CURDATE() + INTERVAL 7 DAY, '08:00:00', '12:00:00', @lug_norte0, 'Sesión inicial del grupo.', @adm_norte FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM evento WHERE grupo_id = @grp_norte1 AND titulo = 'Clase inaugural');
INSERT INTO evento (grupo_id, titulo, fecha_inicio, fecha_fin, hora_inicio, hora_fin, lugar_id, observaciones, created_by)
SELECT @grp_norte1, 'Práctica de campo', CURDATE() + INTERVAL 11 DAY, CURDATE() + INTERVAL 11 DAY, '13:00:00', '17:00:00', @lug_norte0, 'Práctica y evaluación.', @adm_norte FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM evento WHERE grupo_id = @grp_norte1 AND titulo = 'Práctica de campo');
INSERT INTO grupo (codigo, nombre, sede_id, curso_id, instructor_id, lugar_id, cupo_maximo, estado_id, fecha_inicio, fecha_fin, observaciones, created_by)
SELECT 2, 'Grupo 2 Sede Norte', @sede_norte, @cur_norte1, @ins_norte1, @lug_norte1, 15, 2, CURDATE() - INTERVAL 2 DAY, CURDATE() + INTERVAL 3 DAY, 'Grupo en curso de demostración.', @adm_norte FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM grupo WHERE sede_id = @sede_norte AND codigo = 2);
SET @grp_norte2 := (SELECT id FROM grupo WHERE sede_id = @sede_norte AND codigo = 2);
INSERT INTO instructor_grupo_historial (instructor_id, grupo_id, fecha_asignacion, asignado_por, nota)
SELECT @ins_norte1, @grp_norte2, NOW(), @adm_norte, 'Asignación inicial.' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM instructor_grupo_historial WHERE instructor_id = @ins_norte1 AND grupo_id = @grp_norte2);
INSERT INTO evento (grupo_id, titulo, fecha_inicio, fecha_fin, hora_inicio, hora_fin, lugar_id, observaciones, created_by)
SELECT @grp_norte2, 'Clase inaugural', CURDATE() - INTERVAL 2 DAY, CURDATE() - INTERVAL 2 DAY, '08:00:00', '12:00:00', @lug_norte1, 'Sesión inicial del grupo.', @adm_norte FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM evento WHERE grupo_id = @grp_norte2 AND titulo = 'Clase inaugural');
INSERT INTO evento (grupo_id, titulo, fecha_inicio, fecha_fin, hora_inicio, hora_fin, lugar_id, observaciones, created_by)
SELECT @grp_norte2, 'Práctica de campo', CURDATE() + INTERVAL 3 DAY, CURDATE() + INTERVAL 3 DAY, '13:00:00', '17:00:00', @lug_norte1, 'Práctica y evaluación.', @adm_norte FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM evento WHERE grupo_id = @grp_norte2 AND titulo = 'Práctica de campo');
INSERT INTO grupo (codigo, nombre, sede_id, curso_id, instructor_id, lugar_id, cupo_maximo, estado_id, fecha_inicio, fecha_fin, observaciones, created_by)
SELECT 3, 'Grupo 3 Sede Norte', @sede_norte, @cur_norte2, @ins_norte0, @lug_norte0, 25, 3, CURDATE() - INTERVAL 25 DAY, CURDATE() - INTERVAL 21 DAY, 'Grupo finalizado de demostración.', @adm_norte FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM grupo WHERE sede_id = @sede_norte AND codigo = 3);
SET @grp_norte3 := (SELECT id FROM grupo WHERE sede_id = @sede_norte AND codigo = 3);
INSERT INTO instructor_grupo_historial (instructor_id, grupo_id, fecha_asignacion, asignado_por, nota)
SELECT @ins_norte0, @grp_norte3, NOW(), @adm_norte, 'Asignación inicial.' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM instructor_grupo_historial WHERE instructor_id = @ins_norte0 AND grupo_id = @grp_norte3);
INSERT INTO evento (grupo_id, titulo, fecha_inicio, fecha_fin, hora_inicio, hora_fin, lugar_id, observaciones, created_by)
SELECT @grp_norte3, 'Clase inaugural', CURDATE() - INTERVAL 25 DAY, CURDATE() - INTERVAL 25 DAY, '08:00:00', '12:00:00', @lug_norte0, 'Sesión inicial del grupo.', @adm_norte FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM evento WHERE grupo_id = @grp_norte3 AND titulo = 'Clase inaugural');
INSERT INTO evento (grupo_id, titulo, fecha_inicio, fecha_fin, hora_inicio, hora_fin, lugar_id, observaciones, created_by)
SELECT @grp_norte3, 'Práctica de campo', CURDATE() - INTERVAL 21 DAY, CURDATE() - INTERVAL 21 DAY, '13:00:00', '17:00:00', @lug_norte0, 'Práctica y evaluación.', @adm_norte FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM evento WHERE grupo_id = @grp_norte3 AND titulo = 'Práctica de campo');
INSERT INTO solicitud (empresa_id, curso_id, sede_id, num_aspirantes, observaciones, estado_id)
SELECT @emp_900100002, @cur_norte0, @sede_norte, 2, 'Sede Norte · Solicitud para personal operativo.', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE sede_id = @sede_norte AND observaciones = 'Sede Norte · Solicitud para personal operativo.');
SET @sol_norte0 := (SELECT id FROM solicitud WHERE sede_id = @sede_norte AND observaciones = 'Sede Norte · Solicitud para personal operativo.');
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_norte0, 'Juan', 'David', 'Martínez', 'López', 'Juan David Martínez López', 'CC', 'enc:v2:be229e0b0011be941cfaf050:50ef77b34a2571aafebc2f35729d6533:a5404c1d7c7300623e2c', '2d072b1db4c194a53dd1818cf2f0abcd172b6945eea14bc5d5195025f86ace21', 'enc:v2:3491f20df8e85ce7fd0909b1:78327ddf70df9a92300ff3346b5ef3ab:baf81bb6719f4a82bbfdf24e32ed3fa78281e9f61fd8752c623c', 'enc:v2:24dc97717e41689472a03938:a0af03d6aaaf660f2dc0dc0ea92cfcb3:a5eae83c54a1162a4257', '1989-01-10', 1, 'doc_0_demo0009.pdf', NULL, NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '2d072b1db4c194a53dd1818cf2f0abcd172b6945eea14bc5d5195025f86ace21');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '2d072b1db4c194a53dd1818cf2f0abcd172b6945eea14bc5d5195025f86ace21' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'AB+', 'enc:v2:be8f5958a13710c84894f824:52b6f21c3b6303dbfad1d327f9433675:6ec89bb57f1d5eb7465c2d', 'enc:v2:5cde61d67b34606d6141b72a:1c9236da7c8785b979cdd50cd9423665:8497e1a309e7216d', 'enc:v2:7cfc9eb5878fe8d52fd8bf5b:36a406a4da06f519f205cdbd3727ebb6:f5fe424b21afdb', 'enc:v2:5003b8447329fd00fc6409b6:c54153256a86eec6c0a2aed55d72f5d8:8b67f763d2b632' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100002, 'Técnico', 'Operario', 'Operaciones', 'Construcción', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_norte0, 'Valentina', 'María', 'Gómez', 'Ruiz', 'Valentina María Gómez Ruiz', 'CC', 'enc:v2:62a0c4b7d99fd638b5493d9e:a5c8a7531d9e9326257a70b8af44e47a:c36914a46780a5def4f8', 'd331374a11b61121278b2bbc42ec48dd3eb8f91d1f5d22aab25bd2ab6850c39e', 'enc:v2:1ad8ad809c9c890fbd067e15:fabd66487889d00f72fd6b47654fb903:0a57f404847b5d190776ee1ccd29eef87e288941657c7e0d30d9413c7a', 'enc:v2:76ea152b37d8ca6c167a2af9:cff3696634eb0c75defc41883bfa4bb1:026d786b22b46732b95b', '1990-02-11', 2, 'doc_0_demo0010.pdf', NULL, @adm_norte, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'd331374a11b61121278b2bbc42ec48dd3eb8f91d1f5d22aab25bd2ab6850c39e');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'd331374a11b61121278b2bbc42ec48dd3eb8f91d1f5d22aab25bd2ab6850c39e' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O+', 'enc:v2:49e55e5d2f457b067a27b590:0f9571b66c605224581837012081a891:4b790db99d6a847ee433e3', 'enc:v2:92d2ac7d743e0b517fde7a6c:4dcc4939fd24806fdf073846fd23b018:af6e7cb4c2364d70', 'enc:v2:3ed30f38bd3ca7c5038f8fb6:a53fd1373da421f1b7e724a56cb5b837:cb1e8adac31594', 'enc:v2:ddeaa3e78d98d08d844c511f:27a6b026385ef6d58bb4a8f969c7d097:621cf0515731b1' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100002, 'Tecnólogo', 'Operario', 'Operaciones', 'Agroindustrial', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO solicitud (empresa_id, curso_id, sede_id, num_aspirantes, observaciones, estado_id)
SELECT @emp_900100003, @cur_norte1, @sede_norte, 2, 'Sede Norte · Capacitación para trabajadores de campo.', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE sede_id = @sede_norte AND observaciones = 'Sede Norte · Capacitación para trabajadores de campo.');
SET @sol_norte1 := (SELECT id FROM solicitud WHERE sede_id = @sede_norte AND observaciones = 'Sede Norte · Capacitación para trabajadores de campo.');
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_norte1, 'Andrés', '', 'Ramírez', 'Cruz', 'Andrés Ramírez Cruz', 'CC', 'enc:v2:f64e537649a28b8a57fb25e8:fbcecdb62b50a7bbecbb1dd9700e2a31:03123ef3f6d663a19d23', 'ea7496a331c7c4da643069928bce0458ae6f8b15086890c6c2ada6367b256aeb', 'enc:v2:084b5a7e941a008feb4385fe:870612c8a3e3bd34cee0fb398bf3f982:af7bde0970a163c9cf0ea60f9ef86ab757b20619102c63d5afd72aa2', 'enc:v2:cd7faf5af8a8720d5c5db006:1681829b1af272381e904e6bfcddd32f:2f0f9d89f9c2e4a7ae5a', '1991-03-12', 3, 'doc_0_demo0011.pdf', NULL, @adm_norte, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'ea7496a331c7c4da643069928bce0458ae6f8b15086890c6c2ada6367b256aeb');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'ea7496a331c7c4da643069928bce0458ae6f8b15086890c6c2ada6367b256aeb' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'A+', 'enc:v2:6837b1bb631d620a01ef0206:3112ed42109f0e26146b973255ec4df9:e543da235072ce65d860c4', 'enc:v2:2f07c139141beb7782cf3b1c:0005317aaee9612bb94d8b71e8dbaa9a:840e42f085bafc84', 'enc:v2:cf67a33cc142442e4fe1895a:8aaa184fb266eb92b64eee1c54647dac:f0bc35c5cfd801', 'enc:v2:a67f394322325b64802a4970:a1b74c9555b4a6e376cdc3bc41ff603d:31c842997e2988' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100003, 'Bachillerato', 'Operario', 'Operaciones', 'Energía', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO inscripcion (aspirante_id, grupo_id, estado_id)
SELECT @asp, @grp_norte2, 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM inscripcion WHERE aspirante_id = @asp AND grupo_id = @grp_norte2);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_norte1, 'Camila', 'Alejandra', 'Pérez', 'Moreno', 'Camila Alejandra Pérez Moreno', 'CC', 'enc:v2:0d8a1593f7b4dba83fbb5f00:163ca7808cd6716fba96a12972552415:2efb4af37987e37a17c5', '9013509ccf84fc581c24aad71ff32f6a49a6bc9a9dce35befebd472073b7d40b', 'enc:v2:78e0ecfe06d15c815ecd0d58:98a9e9a1d963d0e9869de9fa112b9c4b:3b117e9843c1e5a62a5c22a839d8c5b0164ef6983b0f5f74e14a', 'enc:v2:be4eb751345e4112b8217a99:7d5a815c6a3264259e058d4a9bfe5b2f:eec4922511f7340ad4c2', '1992-04-13', 3, 'doc_0_demo0012.pdf', NULL, @adm_norte, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '9013509ccf84fc581c24aad71ff32f6a49a6bc9a9dce35befebd472073b7d40b');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '9013509ccf84fc581c24aad71ff32f6a49a6bc9a9dce35befebd472073b7d40b' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'B+', 'enc:v2:41f7d394453a306e5c9050b8:6e0fb1f91bdf7a0f6cd14971a67c4cab:1076569c4c5b94554d15fe', 'enc:v2:b414e58a635ad1690410c85c:712b84888deb453fcd76487bb88f9196:cff66b4c132ec055', 'enc:v2:359924882f0d6a47d58cada1:a123b4ecd37c8070f2d97d5e8d9da344:6dba95fa8bfd93', 'enc:v2:df292bf588e48d7034894b6f:9ec192ba9b421afd307fda527dfe34c8:c9b62d58fe49fb223f8fe19d3692f5' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100003, 'Técnico', 'Operario', 'Operaciones', 'Construcción', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO inscripcion (aspirante_id, grupo_id, estado_id)
SELECT @asp, @grp_norte2, 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM inscripcion WHERE aspirante_id = @asp AND grupo_id = @grp_norte2);
INSERT INTO solicitud (empresa_id, curso_id, sede_id, num_aspirantes, observaciones, estado_id)
SELECT @emp_900100001, @cur_norte2, @sede_norte, 4, 'Sede Norte · Reentrenamiento del personal de mantenimiento.', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE sede_id = @sede_norte AND observaciones = 'Sede Norte · Reentrenamiento del personal de mantenimiento.');
SET @sol_norte2 := (SELECT id FROM solicitud WHERE sede_id = @sede_norte AND observaciones = 'Sede Norte · Reentrenamiento del personal de mantenimiento.');
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_norte2, 'Sebastián', '', 'Torres', 'Vargas', 'Sebastián Torres Vargas', 'CC', 'enc:v2:72fc1065a77c970678e72f8d:545c9011fda4d7a8a01ffa2d8fd87d22:b78293fb69a331890ee1', 'f4fbc8168d158a1ffea282fdd8fb43cbeabe68618eaf2ab01c5e09c9476ebdf3', 'enc:v2:182db36aceaaf52c96d9f15c:5f5cc2b9a65882825f6d4f057220aa8b:d7a95bdd67fb2da2fe63e8b8ee26d3d9d41e4e16d9ac6d83bc929514007b', 'enc:v2:eedc040fc8a6b074563a9c74:d169f671e6cf8b11c2772d166fa99048:9634efe4674f8be4fe80', '1993-05-14', 3, 'doc_0_demo0013.pdf', NULL, @adm_norte, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'f4fbc8168d158a1ffea282fdd8fb43cbeabe68618eaf2ab01c5e09c9476ebdf3');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'f4fbc8168d158a1ffea282fdd8fb43cbeabe68618eaf2ab01c5e09c9476ebdf3' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O-', 'enc:v2:77af1a3d66b87b32dc91ab24:234bdd5708dc9dbe9c8ef956b343726c:52061c6db4b2ed12a87aab', 'enc:v2:a5601cedb6602d3321afb614:87db867d49dd524590a9e36cd772d025:6ea1d80b1ddfa90e', 'enc:v2:8f33ccf8909c1c90f4b80874:089fc970a46f6def802f67db46dda875:22018a0e23546c', 'enc:v2:9db9e0663f938269f04db911:72ee86438c24cf17121567df88cad81c:66fb8cbeab8867' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100001, 'Tecnólogo', 'Operario', 'Operaciones', 'Agroindustrial', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO inscripcion (aspirante_id, grupo_id, estado_id)
SELECT @asp, @grp_norte3, 2 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM inscripcion WHERE aspirante_id = @asp AND grupo_id = @grp_norte3);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_norte2, 'Natalia', 'Sofía', 'Castro', 'Díaz', 'Natalia Sofía Castro Díaz', 'CC', 'enc:v2:a03b4e6bbb45dd43ff5e5611:a308510c66231271802eb853b0afa730:ce557a2345f1c39915d7', '22e455103b7bf4427dc5cf8cf6c01517d8d5105563508b87f8aa6e89e0c9bdf2', 'enc:v2:7bba4d4a56284003b7dfe5c5:6a34aeba56959104b797f6adf7ab0c1a:4efb683600e9c50cda07d18cdd96344b50175159ee60fddd1f2b2e71', 'enc:v2:67f1cf81057880eaa8cb187f:68e8a0b319e0090729b0c79ea7d78fc6:3fb73305fc7090ea86c9', '1994-06-15', 3, 'doc_0_demo0014.pdf', NULL, @adm_norte, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '22e455103b7bf4427dc5cf8cf6c01517d8d5105563508b87f8aa6e89e0c9bdf2');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '22e455103b7bf4427dc5cf8cf6c01517d8d5105563508b87f8aa6e89e0c9bdf2' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'AB+', 'enc:v2:8502ea68aa00ce6e4db09a7d:3e8f04f24b8ad6dabd1a7ac309dbfafa:8ae01635a80ebb3ed2d9bc', 'enc:v2:02c208e762ae24a73fbc1346:e9e89a8a36fdc5eae2147f1e1466d91b:b2cbd72560d8fa38', 'enc:v2:0a15ef76a999cd3e6c64bf4a:290ae3d15bc66c57ffd0f3a894ad302d:d4092a35f85bc4', 'enc:v2:fdfcbeea3203887dccfd153d:e3e962374491f2f8b2dbac96bf942c52:f1981a35f14e62' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100001, 'Bachillerato', 'Operario', 'Operaciones', 'Energía', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO inscripcion (aspirante_id, grupo_id, estado_id)
SELECT @asp, @grp_norte3, 3 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM inscripcion WHERE aspirante_id = @asp AND grupo_id = @grp_norte3);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_norte2, 'Óscar', '', 'Muñoz', 'Peña', 'Óscar Muñoz Peña', 'CC', 'enc:v2:d95ebdee3fdbd5a7cc931853:77b8b0d23973bd7e99ce38d66107a8de:ea24ae2a110bd39b51d9', '8676b285ce73e377e7a26def5deeed7f3e135bc3e4defdfcddf01a823fa1657e', 'enc:v2:e8e3e92f58e98a3c42c70791:6b2c9e07b7ed14bd91645cf3d129c805:2235741250e3831ae2901bc5aaddc4910df5b4a916a72977aa', 'enc:v2:271ae2e18764cb1d3c4df702:f17204575b42f323cc1fe43da99a43b6:4ff7c4960f9976843f39', '1995-07-16', 4, 'doc_0_demo0015.pdf', 'No presenta el examen médico ocupacional exigido.', @adm_norte, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '8676b285ce73e377e7a26def5deeed7f3e135bc3e4defdfcddf01a823fa1657e');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '8676b285ce73e377e7a26def5deeed7f3e135bc3e4defdfcddf01a823fa1657e' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O+', 'enc:v2:23033916455b4a803d547551:6f23f027acbd7aceab55b23d853485b0:ac6048cec67ccc638487f1', 'enc:v2:f80d196e214ff680f35781af:305191ec1762df05e21305d99edca54b:e54bab467edb1f12', 'enc:v2:85d789ba0164227d76b91f70:ca4f4281242691a805c2af907af461b8:e83ef0e6123989', 'enc:v2:23ca3f76f4fa7d7cfc6d3ea3:121e25ab93ca981acef820c641f5554d:dfdc1767e36a77' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100001, 'Técnico', 'Operario', 'Operaciones', 'Construcción', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_norte2, 'Daniela', 'Isabel', 'Hincapié', 'Ñañez', 'Daniela Isabel Hincapié Ñañez', 'CC', 'enc:v2:f22fdb20c58e1778836eba74:4c0a4ad1faf8633306887ab8b89dab87:132b42bed42838232f3e', 'f5756331f8f48491fc57c9ada8841747c3d592df294b75c2839f6cd73ddf3829', 'enc:v2:329ee67f7eb8178fb9b1ca60:0d877c13ea54d8ad05c6664c52b07f3c:e03ea41078287aec49880a2f2882f05b179c9a674165317f5ff6d392c106', 'enc:v2:3626a87450aab1944d1c6b36:e2f772882190e537512a643af4cb26ce:355b7062c98979cc1395', '1996-08-17', 1, 'doc_0_demo0016.pdf', NULL, NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'f5756331f8f48491fc57c9ada8841747c3d592df294b75c2839f6cd73ddf3829');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'f5756331f8f48491fc57c9ada8841747c3d592df294b75c2839f6cd73ddf3829' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'A+', 'enc:v2:20735c5a6717cb52f241bf3b:fcfc689382f1f04eb7c7c20f606e80c4:71e5321a5ba6b6c1196920', 'enc:v2:6e91662dd182d6c6b1a4ed56:df141b3c91f6dab84bdccc86c4ffa5d3:194976cd80801469', 'enc:v2:60bf857cd214924ce7ff70c9:beb4c75095263345825856120985e1ca:921bd88cbba997', 'enc:v2:d13a706e9087b17a38d6f1b8:f4ad4cc0af388c16c19972fb1c59f179:eaaf13895c504e25fb5da95c00e924' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100001, 'Tecnólogo', 'Operario', 'Operaciones', 'Agroindustrial', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO correo_log (aspirante_id, empresa_id, enviado_por, tipo_id, destinatario, asunto, cuerpo, estado, error_msg)
SELECT NULL, @emp_900100002, @adm_norte, 5, 'c***@900100002.test', 'Información de solicitud (demostración)', 'Su solicitud se encuentra en revisión.', 'ENVIADO', NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM correo_log WHERE destinatario = 'c***@900100002.test' AND asunto = 'Información de solicitud (demostración)');
INSERT INTO auditoria_log (tabla, operacion, registro_id, usuario_id, sede_id, dato_antes, dato_despues, ip_origen, user_agent)
SELECT 'solicitud', 'CREATE', @sol_norte0, @adm_norte, @sede_norte, NULL, JSON_OBJECT('sede', 'Sede Norte', 'origen', 'seed'), '127.0.0.1', 'Seed/MAYZER' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM auditoria_log WHERE sede_id = @sede_norte AND user_agent = 'Seed/MAYZER');

-- ═══ Sede Cali ═══
INSERT INTO sede (ciudad_id, nombre, direccion, telefono, email, activo)
SELECT @ciudad_cali, 'Sede Cali', 'Avenida 3N # 45-10', '6020000000', 'cali@mayzer.test', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sede WHERE ciudad_id = @ciudad_cali AND nombre = 'Sede Cali');
SET @sede_cali := (SELECT id FROM sede WHERE ciudad_id = @ciudad_cali AND nombre = 'Sede Cali');
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Natalia Carolina Ríos', 'admin_cali1', 'admin_cali1@mayzer.test', '$2a$12$v2pVvqm/1BjT44.VoV9tXuBbzq1a2G5H9/tJOIP7XgC6MbjDg1J.W', 1, @sede_cali FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'admin_cali1' OR email = 'admin_cali1@mayzer.test');
SET @adm_cali := (SELECT id FROM usuario WHERE nombre_usuario = 'admin_cali1');
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Andrés Mauricio León', 'ins_cali1', 'ins_cali1@mayzer.test', '$2a$12$v2pVvqm/1BjT44.VoV9tXuBbzq1a2G5H9/tJOIP7XgC6MbjDg1J.W', 2, @sede_cali FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'ins_cali1' OR email = 'ins_cali1@mayzer.test');
SET @usr_ins_cali1 := (SELECT id FROM usuario WHERE nombre_usuario = 'ins_cali1');
INSERT INTO instructor (usuario_id, especialidad, experiencia_anios, horas_maximas, telefono, color)
SELECT @usr_ins_cali1, 'Trabajo seguro en alturas', 5, 40, '3000001020', '#FF6719' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM instructor WHERE usuario_id = @usr_ins_cali1);
SET @ins_cali0 := (SELECT id FROM instructor WHERE usuario_id = @usr_ins_cali1);
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Viviana Alejandra Cano', 'ins_cali2', 'ins_cali2@mayzer.test', '$2a$12$v2pVvqm/1BjT44.VoV9tXuBbzq1a2G5H9/tJOIP7XgC6MbjDg1J.W', 2, @sede_cali FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'ins_cali2' OR email = 'ins_cali2@mayzer.test');
SET @usr_ins_cali2 := (SELECT id FROM usuario WHERE nombre_usuario = 'ins_cali2');
INSERT INTO instructor (usuario_id, especialidad, experiencia_anios, horas_maximas, telefono, color)
SELECT @usr_ins_cali2, 'Trabajo seguro en alturas', 6, 40, '3000001021', '#2563EB' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM instructor WHERE usuario_id = @usr_ins_cali2);
SET @ins_cali1 := (SELECT id FROM instructor WHERE usuario_id = @usr_ins_cali2);
INSERT INTO lugar (nombre, direccion, capacidad, activo, sede_id)
SELECT 'Aula 1 Sede Cali', 'Avenida 3N # 45-10', 30, 1, @sede_cali FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM lugar WHERE sede_id = @sede_cali AND nombre = 'Aula 1 Sede Cali');
SET @lug_cali0 := (SELECT id FROM lugar WHERE sede_id = @sede_cali AND nombre = 'Aula 1 Sede Cali');
INSERT INTO lugar (nombre, direccion, capacidad, activo, sede_id)
SELECT 'Taller de alturas Sede Cali', 'Avenida 3N # 45-10', 20, 1, @sede_cali FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM lugar WHERE sede_id = @sede_cali AND nombre = 'Taller de alturas Sede Cali');
SET @lug_cali1 := (SELECT id FROM lugar WHERE sede_id = @sede_cali AND nombre = 'Taller de alturas Sede Cali');
INSERT INTO curso (nombre, descripcion, requerimientos_inscripcion, intensidad_horaria, certificable, activo, sede_id, created_by)
SELECT 'Trabajo Seguro en Alturas – Avanzado', 'Formación para identificar peligros y aplicar medidas de prevención y protección en trabajo en alturas.', 'Documento de identidad vigente y examen médico ocupacional apto para alturas.', 40, 1, 1, @sede_cali, @adm_cali FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM curso WHERE sede_id = @sede_cali AND nombre = 'Trabajo Seguro en Alturas – Avanzado');
SET @cur_cali0 := (SELECT id FROM curso WHERE sede_id = @sede_cali AND nombre = 'Trabajo Seguro en Alturas – Avanzado');
INSERT INTO curso (nombre, descripcion, requerimientos_inscripcion, intensidad_horaria, certificable, activo, sede_id, created_by)
SELECT 'Coordinador de Trabajo en Alturas', 'Formación para coordinadores encargados del sistema de prevención y protección contra caídas.', 'Documento de identidad vigente y examen médico ocupacional apto para alturas.', 80, 1, 1, @sede_cali, @adm_cali FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM curso WHERE sede_id = @sede_cali AND nombre = 'Coordinador de Trabajo en Alturas');
SET @cur_cali1 := (SELECT id FROM curso WHERE sede_id = @sede_cali AND nombre = 'Coordinador de Trabajo en Alturas');
INSERT INTO curso (nombre, descripcion, requerimientos_inscripcion, intensidad_horaria, certificable, activo, sede_id, created_by)
SELECT 'Reentrenamiento en Alturas', 'Actualización periódica para trabajadores autorizados en alturas.', 'Documento de identidad vigente y examen médico ocupacional apto para alturas.', 8, 1, 1, @sede_cali, @adm_cali FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM curso WHERE sede_id = @sede_cali AND nombre = 'Reentrenamiento en Alturas');
SET @cur_cali2 := (SELECT id FROM curso WHERE sede_id = @sede_cali AND nombre = 'Reentrenamiento en Alturas');
INSERT INTO curso (nombre, descripcion, requerimientos_inscripcion, intensidad_horaria, certificable, activo, sede_id, created_by)
SELECT 'Rescate Industrial en Alturas', 'Técnicas de rescate y atención de emergencias en trabajos en alturas.', 'Documento de identidad vigente y examen médico ocupacional apto para alturas.', 40, 1, 1, @sede_cali, @adm_cali FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM curso WHERE sede_id = @sede_cali AND nombre = 'Rescate Industrial en Alturas');
SET @cur_cali3 := (SELECT id FROM curso WHERE sede_id = @sede_cali AND nombre = 'Rescate Industrial en Alturas');
INSERT INTO grupo (codigo, nombre, sede_id, curso_id, instructor_id, lugar_id, cupo_maximo, estado_id, fecha_inicio, fecha_fin, observaciones, created_by)
SELECT 1, 'Grupo 1 Sede Cali', @sede_cali, @cur_cali0, @ins_cali0, @lug_cali0, 20, 1, CURDATE() + INTERVAL 7 DAY, CURDATE() + INTERVAL 11 DAY, 'Grupo programado de demostración.', @adm_cali FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM grupo WHERE sede_id = @sede_cali AND codigo = 1);
SET @grp_cali1 := (SELECT id FROM grupo WHERE sede_id = @sede_cali AND codigo = 1);
INSERT INTO instructor_grupo_historial (instructor_id, grupo_id, fecha_asignacion, asignado_por, nota)
SELECT @ins_cali0, @grp_cali1, NOW(), @adm_cali, 'Asignación inicial.' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM instructor_grupo_historial WHERE instructor_id = @ins_cali0 AND grupo_id = @grp_cali1);
INSERT INTO evento (grupo_id, titulo, fecha_inicio, fecha_fin, hora_inicio, hora_fin, lugar_id, observaciones, created_by)
SELECT @grp_cali1, 'Clase inaugural', CURDATE() + INTERVAL 7 DAY, CURDATE() + INTERVAL 7 DAY, '08:00:00', '12:00:00', @lug_cali0, 'Sesión inicial del grupo.', @adm_cali FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM evento WHERE grupo_id = @grp_cali1 AND titulo = 'Clase inaugural');
INSERT INTO evento (grupo_id, titulo, fecha_inicio, fecha_fin, hora_inicio, hora_fin, lugar_id, observaciones, created_by)
SELECT @grp_cali1, 'Práctica de campo', CURDATE() + INTERVAL 11 DAY, CURDATE() + INTERVAL 11 DAY, '13:00:00', '17:00:00', @lug_cali0, 'Práctica y evaluación.', @adm_cali FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM evento WHERE grupo_id = @grp_cali1 AND titulo = 'Práctica de campo');
INSERT INTO grupo (codigo, nombre, sede_id, curso_id, instructor_id, lugar_id, cupo_maximo, estado_id, fecha_inicio, fecha_fin, observaciones, created_by)
SELECT 2, 'Grupo 2 Sede Cali', @sede_cali, @cur_cali1, @ins_cali1, @lug_cali1, 15, 2, CURDATE() - INTERVAL 2 DAY, CURDATE() + INTERVAL 3 DAY, 'Grupo en curso de demostración.', @adm_cali FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM grupo WHERE sede_id = @sede_cali AND codigo = 2);
SET @grp_cali2 := (SELECT id FROM grupo WHERE sede_id = @sede_cali AND codigo = 2);
INSERT INTO instructor_grupo_historial (instructor_id, grupo_id, fecha_asignacion, asignado_por, nota)
SELECT @ins_cali1, @grp_cali2, NOW(), @adm_cali, 'Asignación inicial.' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM instructor_grupo_historial WHERE instructor_id = @ins_cali1 AND grupo_id = @grp_cali2);
INSERT INTO evento (grupo_id, titulo, fecha_inicio, fecha_fin, hora_inicio, hora_fin, lugar_id, observaciones, created_by)
SELECT @grp_cali2, 'Clase inaugural', CURDATE() - INTERVAL 2 DAY, CURDATE() - INTERVAL 2 DAY, '08:00:00', '12:00:00', @lug_cali1, 'Sesión inicial del grupo.', @adm_cali FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM evento WHERE grupo_id = @grp_cali2 AND titulo = 'Clase inaugural');
INSERT INTO evento (grupo_id, titulo, fecha_inicio, fecha_fin, hora_inicio, hora_fin, lugar_id, observaciones, created_by)
SELECT @grp_cali2, 'Práctica de campo', CURDATE() + INTERVAL 3 DAY, CURDATE() + INTERVAL 3 DAY, '13:00:00', '17:00:00', @lug_cali1, 'Práctica y evaluación.', @adm_cali FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM evento WHERE grupo_id = @grp_cali2 AND titulo = 'Práctica de campo');
INSERT INTO grupo (codigo, nombre, sede_id, curso_id, instructor_id, lugar_id, cupo_maximo, estado_id, fecha_inicio, fecha_fin, observaciones, created_by)
SELECT 3, 'Grupo 3 Sede Cali', @sede_cali, @cur_cali2, @ins_cali0, @lug_cali0, 25, 3, CURDATE() - INTERVAL 25 DAY, CURDATE() - INTERVAL 21 DAY, 'Grupo finalizado de demostración.', @adm_cali FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM grupo WHERE sede_id = @sede_cali AND codigo = 3);
SET @grp_cali3 := (SELECT id FROM grupo WHERE sede_id = @sede_cali AND codigo = 3);
INSERT INTO instructor_grupo_historial (instructor_id, grupo_id, fecha_asignacion, asignado_por, nota)
SELECT @ins_cali0, @grp_cali3, NOW(), @adm_cali, 'Asignación inicial.' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM instructor_grupo_historial WHERE instructor_id = @ins_cali0 AND grupo_id = @grp_cali3);
INSERT INTO evento (grupo_id, titulo, fecha_inicio, fecha_fin, hora_inicio, hora_fin, lugar_id, observaciones, created_by)
SELECT @grp_cali3, 'Clase inaugural', CURDATE() - INTERVAL 25 DAY, CURDATE() - INTERVAL 25 DAY, '08:00:00', '12:00:00', @lug_cali0, 'Sesión inicial del grupo.', @adm_cali FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM evento WHERE grupo_id = @grp_cali3 AND titulo = 'Clase inaugural');
INSERT INTO evento (grupo_id, titulo, fecha_inicio, fecha_fin, hora_inicio, hora_fin, lugar_id, observaciones, created_by)
SELECT @grp_cali3, 'Práctica de campo', CURDATE() - INTERVAL 21 DAY, CURDATE() - INTERVAL 21 DAY, '13:00:00', '17:00:00', @lug_cali0, 'Práctica y evaluación.', @adm_cali FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM evento WHERE grupo_id = @grp_cali3 AND titulo = 'Práctica de campo');
INSERT INTO solicitud (empresa_id, curso_id, sede_id, num_aspirantes, observaciones, estado_id)
SELECT @emp_900100003, @cur_cali0, @sede_cali, 2, 'Sede Cali · Solicitud para personal operativo.', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE sede_id = @sede_cali AND observaciones = 'Sede Cali · Solicitud para personal operativo.');
SET @sol_cali0 := (SELECT id FROM solicitud WHERE sede_id = @sede_cali AND observaciones = 'Sede Cali · Solicitud para personal operativo.');
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_cali0, 'Juan', 'David', 'Martínez', 'López', 'Juan David Martínez López', 'CC', 'enc:v2:9a7b92780cf0d08b97bf0205:9d28aed7a5544101a7dea8b38e98ed5b:a408282c08a09b560b4e', 'f166fef5135e73037d00bdf0ac2ac00feea424e734aaac4ebabd4d932459dfca', 'enc:v2:d40c60d9047eff7fee14aa9c:465c7ea300896475f3e18d7199c1c877:f3da2c0c81729b166d14ea233d3297c4431daa7a593bbdf11d2d29', 'enc:v2:feafaca9c17c02bbf785f01f:4498dabcb3ec08e2d282367e66785fea:edb4084762f48da9458c', '1997-09-18', 1, 'doc_0_demo0017.pdf', NULL, NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'f166fef5135e73037d00bdf0ac2ac00feea424e734aaac4ebabd4d932459dfca');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'f166fef5135e73037d00bdf0ac2ac00feea424e734aaac4ebabd4d932459dfca' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'B+', 'enc:v2:14b12106ef282a8d2dca0a98:1606808dc1d0b318172e723091d0948d:34f604d30751814b2a47f9', 'enc:v2:b8bf94346a3d26f93123e8c8:86c67574d55c7609ad210637ca29d748:448f260665881579', 'enc:v2:62d878fc1f1aa8edaf8e0485:9056dbcacffdeec2b6a7cf795c915269:83e2e2fec0b203', 'enc:v2:33a0c7c712bf2d03b8dc5dc5:1786cd37b2ce0f39cf0c66ba5f97134b:c1f47a8d7ca52e' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100003, 'Bachillerato', 'Operario', 'Operaciones', 'Energía', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_cali0, 'Valentina', 'María', 'Gómez', 'Ruiz', 'Valentina María Gómez Ruiz', 'CC', 'enc:v2:89b7a483f02969d2c807aa21:0351349ed1a25e3f1f66b2fc666be81a:afd1eda9a73f6eae5d89', 'f5b0f968c53f0128d28aca0509a67833e0673517b69fb3fc8154f51caec987ed', 'enc:v2:2cfc52db786218fd6186a816:04877e36235be7275cd96190016d2974:6131c3c0cafeaa10d19d785a582d67c1c75203db904c0d0f344d53361b', 'enc:v2:5d5f43d5aea6b892b2aadf2d:aa4c71fa5f75360630c92442dd206b25:2c8000f0f87387bd971c', '1998-01-10', 2, 'doc_0_demo0018.pdf', NULL, @adm_cali, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'f5b0f968c53f0128d28aca0509a67833e0673517b69fb3fc8154f51caec987ed');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'f5b0f968c53f0128d28aca0509a67833e0673517b69fb3fc8154f51caec987ed' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O-', 'enc:v2:ca5fa18e56e94f634d7c7f01:f8320c1325965e24ce44cc7e868ad4db:1008e8473d4c538aed4dec', 'enc:v2:351874e1491d808e1bbf55c5:e28b444154ae45a86c1488780a8d2e50:17e2e512ffbf9964', 'enc:v2:713b9bbd70c5b6ab2d30480c:02c50bb5b7843cdba7de414ced06ac25:aa1bdea357a567', 'enc:v2:06a2178882510a68c55e6c9d:2b71965b170ea6b4ad7ddc651cbffab7:781063b1d1b9d8' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100003, 'Técnico', 'Operario', 'Operaciones', 'Construcción', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO solicitud (empresa_id, curso_id, sede_id, num_aspirantes, observaciones, estado_id)
SELECT @emp_900100001, @cur_cali1, @sede_cali, 2, 'Sede Cali · Capacitación para trabajadores de campo.', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE sede_id = @sede_cali AND observaciones = 'Sede Cali · Capacitación para trabajadores de campo.');
SET @sol_cali1 := (SELECT id FROM solicitud WHERE sede_id = @sede_cali AND observaciones = 'Sede Cali · Capacitación para trabajadores de campo.');
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_cali1, 'Andrés', '', 'Ramírez', 'Cruz', 'Andrés Ramírez Cruz', 'CC', 'enc:v2:7f20b163fbefdcf242100689:0e5d2fdada98edacd83e577694e3e027:c9cfb1b12ff10a75dd9f', 'ef72e6866a5be8caf434933ca81e2742534dfa2d8da343c8d1a422fbbd3c13da', 'enc:v2:75c8b9b0a76be3225660f807:0c22b30b4f6bcb927dd73efd97aa4a31:86c26133add932b815786216c1c7bd18f525d76b849ac8da2c155042', 'enc:v2:57c46de840a5d20791b7c7ff:631775a54468af8acadbdeeb4b57fcfa:ce99c1f919e6997b7841', '1999-02-11', 3, 'doc_0_demo0019.pdf', NULL, @adm_cali, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'ef72e6866a5be8caf434933ca81e2742534dfa2d8da343c8d1a422fbbd3c13da');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'ef72e6866a5be8caf434933ca81e2742534dfa2d8da343c8d1a422fbbd3c13da' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'AB+', 'enc:v2:7253b8b5f28a9093903ebf26:a4fdfbb4150635550e532beedc5e6370:66d9820578e7bbe092f908', 'enc:v2:28f7f203531c918723565f57:a34d2f2cb7ba9fe1ba2f055cdca5d1dd:cef3563742fd2014', 'enc:v2:c33374fc4a31b046e8af3fb9:2638ce7750432494f37712990940ac34:94f320123f59c2', 'enc:v2:ddb0029f418baf8299b2ecfd:87b2de10ca8d1153cd9e292f70847ed7:5ccf4c105cd3e1' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100001, 'Tecnólogo', 'Operario', 'Operaciones', 'Agroindustrial', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO inscripcion (aspirante_id, grupo_id, estado_id)
SELECT @asp, @grp_cali2, 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM inscripcion WHERE aspirante_id = @asp AND grupo_id = @grp_cali2);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_cali1, 'Camila', 'Alejandra', 'Pérez', 'Moreno', 'Camila Alejandra Pérez Moreno', 'CC', 'enc:v2:98155cf73beac8c55aefc54f:eace096102464b6ca8c53602f69f9551:45e778c64e78f6924431', 'f5daa7b1842b517f6cb6f9e9096a76a1059e653cd8d0d0dff8a773244bb4daf6', 'enc:v2:547f19cd8e78480914dfce81:18d01138f116cf8fb868c580f701c096:3cc37b7939809918fa7499efe21606e5c79642f9dfd2af313e7c', 'enc:v2:482a8ef383424d3e40fde93d:1d22ed28f7fb2dd44a31efcb23510d2f:cbfb1bf89e54f9ee9707', '2000-03-12', 3, 'doc_0_demo0020.pdf', NULL, @adm_cali, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'f5daa7b1842b517f6cb6f9e9096a76a1059e653cd8d0d0dff8a773244bb4daf6');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'f5daa7b1842b517f6cb6f9e9096a76a1059e653cd8d0d0dff8a773244bb4daf6' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O+', 'enc:v2:e92a96fd9e3519752dc9bc0b:4ce39b3694c386fd17c8d264bacab75b:b24feb40dbe2d8311c8014', 'enc:v2:0939d91660a2a172a67f9ee1:db5cd58eaed2f734097f96ae21654d3c:c0531b2537d4d0ea', 'enc:v2:c658cd1f65cdda506513ba90:337eba4032e3db069fccf261cd341e59:56f89909e5048e', 'enc:v2:3655dbb8b784d1cde54714a2:bf0894e565941252d7134846aa2c4395:7b15e4a14c81bdcb36c4ca0ee432df' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100001, 'Bachillerato', 'Operario', 'Operaciones', 'Energía', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO inscripcion (aspirante_id, grupo_id, estado_id)
SELECT @asp, @grp_cali2, 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM inscripcion WHERE aspirante_id = @asp AND grupo_id = @grp_cali2);
INSERT INTO solicitud (empresa_id, curso_id, sede_id, num_aspirantes, observaciones, estado_id)
SELECT @emp_900100002, @cur_cali2, @sede_cali, 4, 'Sede Cali · Reentrenamiento del personal de mantenimiento.', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE sede_id = @sede_cali AND observaciones = 'Sede Cali · Reentrenamiento del personal de mantenimiento.');
SET @sol_cali2 := (SELECT id FROM solicitud WHERE sede_id = @sede_cali AND observaciones = 'Sede Cali · Reentrenamiento del personal de mantenimiento.');
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_cali2, 'Sebastián', '', 'Torres', 'Vargas', 'Sebastián Torres Vargas', 'CC', 'enc:v2:358bc42ad80193f9f8e5d18d:4bcac234947cab3e6c3b486319da8def:3ebf4a009762be96f9c3', '8f95a2e92339d9f495f0c9a03dc866f53d75850e3f455d264d03755698bd67cc', 'enc:v2:10744a3ab55220d124c0565c:2192d2e3bb1e1459d0c28ce8271037fb:2a028bb0a98c4c474ff9f4f779a0a2d0b1fabc63cdefcb0a7034b26f0e0a', 'enc:v2:f63ec9b3054ee76757c5b81b:632389fcde98c4410ca25b93cbd16c7c:56335806cd69e00590af', '2001-04-13', 3, 'doc_0_demo0021.pdf', NULL, @adm_cali, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '8f95a2e92339d9f495f0c9a03dc866f53d75850e3f455d264d03755698bd67cc');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '8f95a2e92339d9f495f0c9a03dc866f53d75850e3f455d264d03755698bd67cc' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'A+', 'enc:v2:d5039e4dcb721f94701df068:ee320a9bf3d33741948b59c52754f7ed:d32ab78eff23ffe5368088', 'enc:v2:0104cd8cec2dd4ef6d27b289:7a13b8231f412b24065accdcc02cb000:5062e4e399aaa169', 'enc:v2:c1c9cb3b94b90fc891d7af87:37e5cb0fd22eee6d2949ede0c6fd2cac:0725b0721c621d', 'enc:v2:3d835da1ecb4d6c94fa926cc:69c9eb6ba902518a9dcc6a728b67873b:cfc90166422a40' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100002, 'Técnico', 'Operario', 'Operaciones', 'Construcción', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO inscripcion (aspirante_id, grupo_id, estado_id)
SELECT @asp, @grp_cali3, 2 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM inscripcion WHERE aspirante_id = @asp AND grupo_id = @grp_cali3);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_cali2, 'Natalia', 'Sofía', 'Castro', 'Díaz', 'Natalia Sofía Castro Díaz', 'CC', 'enc:v2:d286047fdce2bf861c80678a:f26f04cf9a606d68a8ca859524e884d7:acfd7270c90b18cf8c05', '9715a2c9eeaff2b917eaee22288330d510f934ef975c6386eb69201b66682ca4', 'enc:v2:fdab1c85a99d88230e989048:86f8ccfaab45c8e6409caa2d5ec2ec39:dc7dd62cae0925a041a707e3d5c8055566c208a16e75cc1fec93d9d0', 'enc:v2:5aa022fed9d27ea590bf0be3:0c9eb40364551d879a72ef425da17cdb:b88528bacd139f3c0b3c', '2002-05-14', 3, 'doc_0_demo0022.pdf', NULL, @adm_cali, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '9715a2c9eeaff2b917eaee22288330d510f934ef975c6386eb69201b66682ca4');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '9715a2c9eeaff2b917eaee22288330d510f934ef975c6386eb69201b66682ca4' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'B+', 'enc:v2:47bb6e40d9c7adfbb2bf9a2f:20fa4c91df983f8a9a1c655147737f24:e4527e21b4b4df8894826a', 'enc:v2:36595adb9c43d89ceeae5d48:9f96a9be5a8f71331a5e6a0780616e06:4a08e684dbe05557', 'enc:v2:e762ff90dbed5af802664c01:58d33e4825bb2d189385f6c4310b15ba:0aa861e3d65c1e', 'enc:v2:d66e580362ba0859fdffa196:a2f1f5b8152f18f039cfafcb29ee08c1:d02b53a24e9c9c' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100002, 'Tecnólogo', 'Operario', 'Operaciones', 'Agroindustrial', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO inscripcion (aspirante_id, grupo_id, estado_id)
SELECT @asp, @grp_cali3, 3 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM inscripcion WHERE aspirante_id = @asp AND grupo_id = @grp_cali3);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_cali2, 'Óscar', '', 'Muñoz', 'Peña', 'Óscar Muñoz Peña', 'CC', 'enc:v2:28738db1581bd032f90b9d32:a2a1abe89f7a747b68d3f4e252d3fc95:b7c3da0576473ca0d0fe', '4fd8b1e8ce25abd405c5306061ae34179cc1c7feede1313c2e2556f18127eb49', 'enc:v2:08df829f3f56753aa809cd2e:995aec2287a726c660d6418c7174bdef:615a8732c57dac4a97df52542b1d3b961e627225f0cdfd1c8a', 'enc:v2:1e72b2b44c1868341fa44787:a557b2e5a723a16465e9d9e469edeef9:87ea12ce8b2d98755fa4', '2003-06-15', 4, 'doc_0_demo0023.pdf', 'No presenta el examen médico ocupacional exigido.', @adm_cali, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '4fd8b1e8ce25abd405c5306061ae34179cc1c7feede1313c2e2556f18127eb49');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '4fd8b1e8ce25abd405c5306061ae34179cc1c7feede1313c2e2556f18127eb49' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O-', 'enc:v2:4883912bfc126562d84d9ff7:d560dc2c0420b0a6e149541930f287c6:84152f9ca24adb0de9fa9c', 'enc:v2:566c6b53b5ff6ddd8bb35bbc:6c3ec9f5f13c3abcbf1b599ec8f81299:43d4d9e35b6b417a', 'enc:v2:63fc926b44679b3b933af951:e1f69b7d280a535eb8c2c1993a8d240e:ea6f6e7f80f48d', 'enc:v2:e31bd27d7ecba1aa495708c1:9be4064c26a1af4d8eedfc32c8455fb5:5f7e0fae64be44' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100002, 'Bachillerato', 'Operario', 'Operaciones', 'Energía', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_cali2, 'Daniela', 'Isabel', 'Hincapié', 'Ñañez', 'Daniela Isabel Hincapié Ñañez', 'CC', 'enc:v2:1413a563d7fd38cff4da483c:c91773b8692e9f561199a5ae1f3f5d0d:a95237f9c0cbe3eaee86', '77594416e54b2cf201d7d15e601fddc9d10457e2b8a7549ccf5a9565f01776e8', 'enc:v2:4f66ebf0b445a535b85611dc:16dad5f7528075e521a57058d31f3095:5a6abbd269fe7f514829ab8685b7374977a3a8f84db0b83778889cd65113', 'enc:v2:0cebd82bec5581054e1cd922:275ae4f66f9d2f2f9c091a0a607dfc81:a4ecf3b83605608b085b', '2004-07-16', 1, 'doc_0_demo0024.pdf', NULL, NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '77594416e54b2cf201d7d15e601fddc9d10457e2b8a7549ccf5a9565f01776e8');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '77594416e54b2cf201d7d15e601fddc9d10457e2b8a7549ccf5a9565f01776e8' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'AB+', 'enc:v2:ae0207e4dcd7d39fcd6e6327:f0a72b6e2a4e880972001fe3b1001c87:0d62db9e0adb6a834fb9ba', 'enc:v2:a9b903bbecce7ed4660a3dc1:3d47ac7e1fdcd8b282794bee8941edd4:16e3b5b5537937b8', 'enc:v2:6b06e888369fe6b4a7198bd1:4d566bc07541ab2f2a601c5fca880149:8882c480c0b56d', 'enc:v2:c22c96d54627cb63a227d6db:9de21f527ae3d246624076db6c9f8493:16d53606469f30c0b7a59d714cf5c4' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100002, 'Técnico', 'Operario', 'Operaciones', 'Construcción', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO correo_log (aspirante_id, empresa_id, enviado_por, tipo_id, destinatario, asunto, cuerpo, estado, error_msg)
SELECT NULL, @emp_900100003, @adm_cali, 5, 'c***@900100003.test', 'Información de solicitud (demostración)', 'Su solicitud se encuentra en revisión.', 'ENVIADO', NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM correo_log WHERE destinatario = 'c***@900100003.test' AND asunto = 'Información de solicitud (demostración)');
INSERT INTO auditoria_log (tabla, operacion, registro_id, usuario_id, sede_id, dato_antes, dato_despues, ip_origen, user_agent)
SELECT 'solicitud', 'CREATE', @sol_cali0, @adm_cali, @sede_cali, NULL, JSON_OBJECT('sede', 'Sede Cali', 'origen', 'seed'), '127.0.0.1', 'Seed/MAYZER' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM auditoria_log WHERE sede_id = @sede_cali AND user_agent = 'Seed/MAYZER');

