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
  (3, 'SUPERVISOR'),
  (4, 'GERENTE')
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
-- Compañías de demostración (cada sede = cuenta institucional pertenece a una compañía)
INSERT INTO compania (nombre, tipo, plan, cuentas_contratadas, activo)
SELECT 'Compañía Demo Valle', 'EMPRESARIAL', 'EMPRESARIAL', 5, 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM compania WHERE nombre = 'Compañía Demo Valle');
SET @comp_valle := (SELECT id FROM compania WHERE nombre = 'Compañía Demo Valle');
INSERT INTO compania (nombre, tipo, plan, cuentas_contratadas, activo)
SELECT 'Compañía Demo Cali', 'EMPRESARIAL', 'INSTITUCIONAL', 1, 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM compania WHERE nombre = 'Compañía Demo Cali');
SET @comp_cali := (SELECT id FROM compania WHERE nombre = 'Compañía Demo Cali');
-- Gerente empresarial de demostración (solo consulta la compañía «valle»)
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id, compania_id)
SELECT 'Gerente Demo Valle', 'gerente_valle', 'gerente_valle@mayzer.test', '$2b$12$iJt8VuiI9oPwadM09o6xo.mEuynof23JqxWn91Ra9wyUydw/qHJ4e', 4, NULL, @comp_valle FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'gerente_valle' OR email = 'gerente_valle@mayzer.test');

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
SELECT 'Supervisor Global', 'superadmin', 'superadmin@mayzer.test', '$2b$12$iJt8VuiI9oPwadM09o6xo.mEuynof23JqxWn91Ra9wyUydw/qHJ4e', 3, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'superadmin' OR email = 'superadmin@mayzer.test');

-- ═══ Sede Centro ═══
INSERT INTO sede (ciudad_id, nombre, direccion, telefono, email, activo, compania_id)
SELECT @ciudad_palmira, 'Sede Centro', 'Calle 40 # 27-267', '6020000000', 'centro@mayzer.test', 1, @comp_valle FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sede WHERE ciudad_id = @ciudad_palmira AND nombre = 'Sede Centro');
SET @sede_centro := (SELECT id FROM sede WHERE ciudad_id = @ciudad_palmira AND nombre = 'Sede Centro');
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Marta Lucía Ortiz', 'admin_centro1', 'admin_centro1@mayzer.test', '$2b$12$iJt8VuiI9oPwadM09o6xo.mEuynof23JqxWn91Ra9wyUydw/qHJ4e', 1, @sede_centro FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'admin_centro1' OR email = 'admin_centro1@mayzer.test');
SET @adm_centro := (SELECT id FROM usuario WHERE nombre_usuario = 'admin_centro1');
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Julián Esteban Mora', 'ins_centro1', 'ins_centro1@mayzer.test', '$2b$12$iJt8VuiI9oPwadM09o6xo.mEuynof23JqxWn91Ra9wyUydw/qHJ4e', 2, @sede_centro FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'ins_centro1' OR email = 'ins_centro1@mayzer.test');
SET @usr_ins_centro1 := (SELECT id FROM usuario WHERE nombre_usuario = 'ins_centro1');
INSERT INTO instructor (usuario_id, especialidad, experiencia_anios, horas_maximas, telefono, color)
SELECT @usr_ins_centro1, 'Trabajo seguro en alturas', 5, 40, '3000001000', '#FF6719' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM instructor WHERE usuario_id = @usr_ins_centro1);
SET @ins_centro0 := (SELECT id FROM instructor WHERE usuario_id = @usr_ins_centro1);
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Paola Andrea Vélez', 'ins_centro2', 'ins_centro2@mayzer.test', '$2b$12$iJt8VuiI9oPwadM09o6xo.mEuynof23JqxWn91Ra9wyUydw/qHJ4e', 2, @sede_centro FROM DUAL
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
SELECT @sol_centro0, 'Juan', 'David', 'Martínez', 'López', 'Juan David Martínez López', 'CC', 'enc:v2:e2af9e6234b5b1345eb378bc:11c096a8d3b8a1ea2315943c5defdc9b:afeb05f4e99b6bfcc041', 'b21853654231f5ae9982494e17a4f9de8789610545d58972702eec3668360cdf', 'enc:v2:6aa2cc83a329ef0f16455bf7:603183deaf3642b3d57e8669b9ded673:c8ef1c253a312ff763f3b3916105007b788ce2bcb9733ca0fe09', 'enc:v2:b411b3ca217a18c7cb9ee35b:5e37c4fc6563a8fb476e837500d0dadc:0688729a190a29a708ae', '1981-02-11', 1, 'doc_0_demo0001.pdf', NULL, NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'b21853654231f5ae9982494e17a4f9de8789610545d58972702eec3668360cdf');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'b21853654231f5ae9982494e17a4f9de8789610545d58972702eec3668360cdf' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'A+', 'enc:v2:db0a7556e53cd6d188acf7c8:c4699ac66d225bb031f58b0f4c519d4e:c699edfca5389a82fab928', 'enc:v2:94ffe86dd4e1e12432361222:9826d6870d72a077598150fe435ae8be:fa2d2c581c88da70', 'enc:v2:8ad72df2dff4adfd1b71e91e:b25cb92bdf75881db6f8e82d100700e8:ad0957bcae89ad', 'enc:v2:4101dd617cac3f06716b7bc3:47b1d97ea19be0836d54e828da93f6c2:c92ca2494362b7' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100001, 'Tecnólogo', 'Operario', 'Operaciones', 'Agroindustrial', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_centro0, 'Valentina', 'María', 'Gómez', 'Ruiz', 'Valentina María Gómez Ruiz', 'CC', 'enc:v2:e839068bf22d465713afb7c3:6c589572e62e3c732248664e09b85b77:9b8b764955d5ae65332c', '747f8dfde68ae88a05a83e63f7e2701a5ad939fcdd37ba328e983d2404b3d233', 'enc:v2:bdc7b73ad63e8d8f6e92c6ca:c72ca91e4d8d41717bb7a3f511fa9fb8:be65f883562a196c28b3358a536f7529593941e496bee50cc1cbdfbc', 'enc:v2:bb0211a4ab33c78216f5d066:bf6a5476969808d9d5f45e695519438c:63deecb0d3206cfa888e', '1982-03-12', 2, 'doc_0_demo0002.pdf', NULL, @adm_centro, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '747f8dfde68ae88a05a83e63f7e2701a5ad939fcdd37ba328e983d2404b3d233');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '747f8dfde68ae88a05a83e63f7e2701a5ad939fcdd37ba328e983d2404b3d233' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'B+', 'enc:v2:e0da937a8b69736a114f3831:4d42273a0792133efaf257f4674f0b49:5c238008a822f6dd5c0939', 'enc:v2:56e844b1f7ade1a6de60fc6a:abe690d9c1cf07330b5fa624ccec99d6:3060e20eabc2e366', 'enc:v2:16d274c0eb52d2aaaeb86aa9:db3ef9ccda474f0807941b911619a374:224c0de2d15209', 'enc:v2:f590daac984126c4d14deaac:4c0f3a09e976a7da5143f600a7536245:17f236c41879fd' FROM DUAL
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
SELECT @sol_centro1, 'Andrés', '', 'Ramírez', 'Cruz', 'Andrés Ramírez Cruz', 'CC', 'enc:v2:3d9180ed26fbaa799cfa366c:852f27698a36fcb4511b982dcc300bf1:a27637cbcae925ad4fe2', 'c512e9c49649b7f5fe870af150707ef7dd76b9ea63fd427372eb17f5008f5142', 'enc:v2:4d4f74d157c8975e31897281:d131dfcc0ea70f6fa5b8d37b3343fbc2:cfef0c95406b4ca6a3b03891592006d37dc23f96beebe1404bf0ff', 'enc:v2:d7bdf15c86893114aa1091ac:5fca34754843ab16fb424444df1c9970:329e86896576a4d1a0d0', '1983-04-13', 3, 'doc_0_demo0003.pdf', NULL, @adm_centro, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'c512e9c49649b7f5fe870af150707ef7dd76b9ea63fd427372eb17f5008f5142');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'c512e9c49649b7f5fe870af150707ef7dd76b9ea63fd427372eb17f5008f5142' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O-', 'enc:v2:995881bb5ae7b08cb3783a43:81d5b5b95b9c038e201929bcce72a825:dac943c30037b98b212c77', 'enc:v2:c5ea8c07ddf5da101d50a72f:d9980176755224951eab79e742c307aa:cd93ed03fd71c19d', 'enc:v2:e594710a477bf546b4efd7ae:6346eddcaeae05333767f63216628f02:99638910a3e0d8', 'enc:v2:10188d14eb6e812109b5a61f:d0018b04f91ffb38f3b5cc6dd062e71c:8db386938b05ae' FROM DUAL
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
SELECT @sol_centro1, 'Camila', 'Alejandra', 'Pérez', 'Moreno', 'Camila Alejandra Pérez Moreno', 'CC', 'enc:v2:2da143628269e3a4809a2d80:ed1cbf4a54e39c204fe54b678008d826:2fe1be6eac8eb65b1cc2', '264b73dae5593d28259658d271190560e220a491633e0449e19a939f6a659e7a', 'enc:v2:f9e92d301a08d05d8e4a2bc9:53c352a222d40fcafb7e55e52e55e856:5a69335e9ff1682d369883d40e514525105deec23106d3f8c7', 'enc:v2:db2cbaae1499d59d5173ca24:ce4305148dcad4f8fb6d1ea8b47811ed:33f31ef7a7bce7a2941c', '1984-05-14', 3, 'doc_0_demo0004.pdf', NULL, @adm_centro, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '264b73dae5593d28259658d271190560e220a491633e0449e19a939f6a659e7a');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '264b73dae5593d28259658d271190560e220a491633e0449e19a939f6a659e7a' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'AB+', 'enc:v2:137298c989a24749f7007b7e:1666fd7223c66826ad8c217e814f0136:a618672e867c8664efc65a', 'enc:v2:47ae54f46e5e07acbe4b55a7:b7339729052aab6213f15c0f2183b801:76655e767b9d92d2', 'enc:v2:727daae74b69efd8e0b5dc20:ad4b6e0c4f96af23adc4f77a7b7c1562:549c59fdbe21ea', 'enc:v2:1adc26b013d6901d410ef0e7:8ddbf3acf613b8b4c4558bc0c1185a7b:d09a2f67e2c5e9b35ce176ec9f95f8' FROM DUAL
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
SELECT @sol_centro2, 'Sebastián', '', 'Torres', 'Vargas', 'Sebastián Torres Vargas', 'CC', 'enc:v2:aaf4c172c9a1a47607563f53:d314b29eb45c7218d4df71cdb77ff244:6f3675f1b1dce578000d', 'f22af5ad008b27409d4d5bfb015fe6fcc152c5bece7b8e06cd2b18766e72d5c5', 'enc:v2:e7b5a6b001446746d4348d4c:471d5f5de021af2b3de2221c3a62bc3e:39434c9d7857676e38df82acadb8b9db13645af10fa09f4df6d555a22d', 'enc:v2:4cfcf5a40cbcbadcb6509856:d36e34e45153d8c146c8a1d6ee083964:18da7a933b46efcea6ae', '1985-06-15', 3, 'doc_0_demo0005.pdf', NULL, @adm_centro, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'f22af5ad008b27409d4d5bfb015fe6fcc152c5bece7b8e06cd2b18766e72d5c5');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'f22af5ad008b27409d4d5bfb015fe6fcc152c5bece7b8e06cd2b18766e72d5c5' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O+', 'enc:v2:e82b013b2ad706318abb7846:d0fef3db4d15b2ec4cbd1f918426e5f5:215efb4e91b7740eb5ab84', 'enc:v2:d4eb07769a542ca591a91676:99b268d12e1aefa998a45b8fcde3277e:dfe7236311f95162', 'enc:v2:4a3b7a5cb2742e9b5601538e:9d7ee69b8b3ec84ddd1e45e15933fddc:c816e7b4c6915f', 'enc:v2:f2a38bfb7c9f833551d2636f:2cd7b38dccba99196f053f00644fa6ac:5f095c940a7f34' FROM DUAL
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
SELECT @sol_centro2, 'Natalia', 'Sofía', 'Castro', 'Díaz', 'Natalia Sofía Castro Díaz', 'CC', 'enc:v2:8593133251654ba3f5222e86:4cd342bf166c692b8d5f09e5b5e50d07:8bf29ec45902a34fec87', '64f16039b6a10517fdf10eb82c7fe0dbbda82d49352210050ff6ff03b9b2edf7', 'enc:v2:18f2d47ed3e67c838c6d68fc:7b296d92fc98e8158d59dbc31b869498:327eb59289725926e95fc4d6dcc39d3a77b7cbc520796fb66bf9aa', 'enc:v2:85a35197852ec53f3505d363:251eeadb78f7fcfdacd7fd91088e6299:2bddb493cd2d64579cc3', '1986-07-16', 3, 'doc_0_demo0006.pdf', NULL, @adm_centro, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '64f16039b6a10517fdf10eb82c7fe0dbbda82d49352210050ff6ff03b9b2edf7');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '64f16039b6a10517fdf10eb82c7fe0dbbda82d49352210050ff6ff03b9b2edf7' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'A+', 'enc:v2:561ef3b754e7dcaebc1a4544:d0aafaa5e4e114ab31c64a0d670a8f0c:ffe0bba198f5ed43b91b27', 'enc:v2:aeb70f3d5f993ef53c1aa0e9:27f063e5913616279aad0568214faa83:86abaf7a29758e3e', 'enc:v2:2c8c8dfa4c116df29f073f5c:8381ed8a48a4baa5c52ddeb45df4fdad:7a1defb2d569ea', 'enc:v2:9080af2f7822ab0edb4ee3db:5fbbd30d9180f563481407663bdf9f92:ad235d6490a05a' FROM DUAL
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
SELECT @sol_centro2, 'Óscar', '', 'Muñoz', 'Peña', 'Óscar Muñoz Peña', 'CC', 'enc:v2:ee16e5803a0d210f36c6103a:450d5803e23cd60ff46cd6aaa59f4a13:5d3720f091feae2c7bed', '6df6bf4bb3a9aee50172f587aaa10513a3a3c213ed8a54d8b930197dc9b4c6ea', 'enc:v2:7e40253ce383eb885fe474f7:e7537b666dbcf3e6760d27d5dc8e31e3:8e10ef94a6510194bdb4400e6ca2d2b19ea439b98449dbf5', 'enc:v2:d10c13aaf117d78db7c5562e:c161e27cd258c6daa03a98dcdf6f249f:b3f558564890d5c9ec42', '1987-08-17', 4, 'doc_0_demo0007.pdf', 'No presenta el examen médico ocupacional exigido.', @adm_centro, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '6df6bf4bb3a9aee50172f587aaa10513a3a3c213ed8a54d8b930197dc9b4c6ea');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '6df6bf4bb3a9aee50172f587aaa10513a3a3c213ed8a54d8b930197dc9b4c6ea' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'B+', 'enc:v2:a675f36d8a6c827b88d05c22:a67de158ab7d21e8ef38e6cebe942f21:0ec6922dda57c4e9338d5c', 'enc:v2:dc83f1ac342ff80abfb715f4:07e84796701648293443930a8993419b:881b7139423abcca', 'enc:v2:2f4610102aae5e89eeceea97:2697158715bc92e23a1447bb325e0526:2480f77fc0e937', 'enc:v2:317ec76c56731cf4dedc2ed1:ec026d94756684d22ae0d276fc75d2bf:914d49a9f80a5b' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100003, 'Tecnólogo', 'Operario', 'Operaciones', 'Agroindustrial', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_centro2, 'Daniela', 'Isabel', 'Hincapié', 'Ñañez', 'Daniela Isabel Hincapié Ñañez', 'CC', 'enc:v2:e2b18c847f1f154096ee8177:249f0f6696785ebb9cde575ea0caff98:470ab0d7365cd7ac433f', '7c694fc64b0a56ffd64497a17a0ad711cdf23387013b3710f46ba57e7af9f413', 'enc:v2:283cdbb6666882c62d0b9db6:e3ef27123645111c3b604b9a25ebc2f5:be1cf2bda4f5ed62453de4f7212794e43671a9bb96bc21b2f8cf692183', 'enc:v2:00bde6019111e811a102d48d:dd0e8f010ced8fb250eae3cf4c54f39f:1400a320655ccd7f237c', '1988-09-18', 1, 'doc_0_demo0008.pdf', NULL, NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '7c694fc64b0a56ffd64497a17a0ad711cdf23387013b3710f46ba57e7af9f413');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '7c694fc64b0a56ffd64497a17a0ad711cdf23387013b3710f46ba57e7af9f413' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O-', 'enc:v2:00811df2d17086039bf85a86:15d07b18dc834772729bfe2657eecdc1:f8b316577a3653e3bc8bda', 'enc:v2:fdb289d6b9d66634bb67593a:29e20f95829f160f116ce84065ed1c93:1ddc65976fef8be2', 'enc:v2:12e27abce952d93a4e02e392:f2d00be9d6a415b7d52d9b4b944c54d9:18fdb307ee3aac', 'enc:v2:e193c1ec2448b2e04b2ebf3d:0c9a78142828a21fe83f40a0a310e28f:84099c7b599f9c9d03128e14e70e1a' FROM DUAL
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
INSERT INTO sede (ciudad_id, nombre, direccion, telefono, email, activo, compania_id)
SELECT @ciudad_palmira, 'Sede Norte', 'Carrera 28 # 18-55', '6020000000', 'norte@mayzer.test', 1, @comp_valle FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sede WHERE ciudad_id = @ciudad_palmira AND nombre = 'Sede Norte');
SET @sede_norte := (SELECT id FROM sede WHERE ciudad_id = @ciudad_palmira AND nombre = 'Sede Norte');
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Sandra Milena Cruz', 'admin_norte1', 'admin_norte1@mayzer.test', '$2b$12$iJt8VuiI9oPwadM09o6xo.mEuynof23JqxWn91Ra9wyUydw/qHJ4e', 1, @sede_norte FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'admin_norte1' OR email = 'admin_norte1@mayzer.test');
SET @adm_norte := (SELECT id FROM usuario WHERE nombre_usuario = 'admin_norte1');
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Diego Armando Páez', 'ins_norte1', 'ins_norte1@mayzer.test', '$2b$12$iJt8VuiI9oPwadM09o6xo.mEuynof23JqxWn91Ra9wyUydw/qHJ4e', 2, @sede_norte FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'ins_norte1' OR email = 'ins_norte1@mayzer.test');
SET @usr_ins_norte1 := (SELECT id FROM usuario WHERE nombre_usuario = 'ins_norte1');
INSERT INTO instructor (usuario_id, especialidad, experiencia_anios, horas_maximas, telefono, color)
SELECT @usr_ins_norte1, 'Trabajo seguro en alturas', 5, 40, '3000001010', '#FF6719' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM instructor WHERE usuario_id = @usr_ins_norte1);
SET @ins_norte0 := (SELECT id FROM instructor WHERE usuario_id = @usr_ins_norte1);
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Lorena Patricia Sanz', 'ins_norte2', 'ins_norte2@mayzer.test', '$2b$12$iJt8VuiI9oPwadM09o6xo.mEuynof23JqxWn91Ra9wyUydw/qHJ4e', 2, @sede_norte FROM DUAL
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
SELECT @sol_norte0, 'Juan', 'David', 'Martínez', 'López', 'Juan David Martínez López', 'CC', 'enc:v2:7480374b2d70837f11046cc5:db81c442a1dba7c09e699288d8e4e592:a513d86a450634c6820d', '2d072b1db4c194a53dd1818cf2f0abcd172b6945eea14bc5d5195025f86ace21', 'enc:v2:01bc01a6397437246e499c6b:e726740bee8d17b329d3936afc6ab5a5:3aa6b99f5f0c25f2bc6d7157488967c7f5f9bb0501f3dabf0de6', 'enc:v2:54658774b712d92e99833b67:d5f3bca2f11b6321487f1fdd6dbccee7:6fe2ab098a2b26b61147', '1989-01-10', 1, 'doc_0_demo0009.pdf', NULL, NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '2d072b1db4c194a53dd1818cf2f0abcd172b6945eea14bc5d5195025f86ace21');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '2d072b1db4c194a53dd1818cf2f0abcd172b6945eea14bc5d5195025f86ace21' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'AB+', 'enc:v2:1a20b4914d730792c949cc7e:516b5e53cfa30deb556be6e3d7043aba:68925308b17e54bcf14d7a', 'enc:v2:4ba8aa718f306ea4f3f7d1b7:9f42776a7fb28312e7f5fad5bd6605bd:c2112a2ef0a1667c', 'enc:v2:e063ee2e38f261ec2b12da95:66bd71415125fae8ef2060f6edbf6f2d:988ce34820f902', 'enc:v2:cc83fc46db850224ab0cdb0c:05b8fb200a71fd415be951f0cc34c168:aa68756cf20635' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100002, 'Técnico', 'Operario', 'Operaciones', 'Construcción', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_norte0, 'Valentina', 'María', 'Gómez', 'Ruiz', 'Valentina María Gómez Ruiz', 'CC', 'enc:v2:7f0d51552b96161d15ccc655:a482d56330060f67cdc471793e0fcc20:917e03dd2eb447d11684', 'd331374a11b61121278b2bbc42ec48dd3eb8f91d1f5d22aab25bd2ab6850c39e', 'enc:v2:3953a449b58c9530ebaf6e8b:89842dcf86bcdc44c4fc373e3f1f157c:b394ae495adc89f668d575e996baab846805b35de9575c1a39b40fab6d', 'enc:v2:8f8131550de54f027311f887:b6d220dac22becb6b9f1058dec321902:cd80c715139e44119714', '1990-02-11', 2, 'doc_0_demo0010.pdf', NULL, @adm_norte, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'd331374a11b61121278b2bbc42ec48dd3eb8f91d1f5d22aab25bd2ab6850c39e');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'd331374a11b61121278b2bbc42ec48dd3eb8f91d1f5d22aab25bd2ab6850c39e' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O+', 'enc:v2:835a7208b4cf077e66e97373:40ec4fe05587373dea67fa976287be04:3411ae30930553d9b1ece9', 'enc:v2:13c6575468449426ff745b3e:ca2560c892ca0cbfd7dd242952f1d0e1:ab1e8c58013411b9', 'enc:v2:30262c6d649c39e8eebbdc69:b94496a6c285f0ed2bdf93e96f58a784:2a025ee3390b6a', 'enc:v2:05d47292783d017c3f2965f7:0105f3d817f03f012a71e5ae3d7086a0:3e6bec453c8844' FROM DUAL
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
SELECT @sol_norte1, 'Andrés', '', 'Ramírez', 'Cruz', 'Andrés Ramírez Cruz', 'CC', 'enc:v2:446887a638b1e52bc38c34f8:4b73f08db8755378d90272d747c0b308:cc2df808b6e39d8b0a15', 'ea7496a331c7c4da643069928bce0458ae6f8b15086890c6c2ada6367b256aeb', 'enc:v2:d4677278ab4c4db43f4581d9:59d7f3e6464292f9c3094471fd5671ef:88c6e357b9f6be30fe9bbeb34d2bdb3eb99e3cc893271373f62500cc', 'enc:v2:72d1e800dd4176390457e8e2:4791358269c835a99b797aed52d68825:e86fc9d6b18d1f418f22', '1991-03-12', 3, 'doc_0_demo0011.pdf', NULL, @adm_norte, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'ea7496a331c7c4da643069928bce0458ae6f8b15086890c6c2ada6367b256aeb');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'ea7496a331c7c4da643069928bce0458ae6f8b15086890c6c2ada6367b256aeb' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'A+', 'enc:v2:4d7381bf038411e2348b5fed:633903482ee12e3fa99841b49256082b:a3270e13afbfe34e05375c', 'enc:v2:b65921c1723104bb1139b08b:8b539c4d78f570a9e06f91474ba9e6d3:8b9172e045618993', 'enc:v2:49563e0459eec5dc1bb12ec2:6a5947d9241a09880b1b3cd4a7b6fafe:5fe1caa11a56f7', 'enc:v2:e6ee2c19703bd64e7af7b637:21cc6f30b3cf3e3ae73a882de2d2fbed:674c546697417a' FROM DUAL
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
SELECT @sol_norte1, 'Camila', 'Alejandra', 'Pérez', 'Moreno', 'Camila Alejandra Pérez Moreno', 'CC', 'enc:v2:b4406e4247b896e1118c3102:869665303b4a1edee7067a4dd6644d20:6b6ae39a3ae391ce0c16', '9013509ccf84fc581c24aad71ff32f6a49a6bc9a9dce35befebd472073b7d40b', 'enc:v2:1f0c97ed3095a94ecb7eff16:e7428290ce0039b1d2e9b9678138dd65:4a10e759bb139774badd1b671a339335bf0c7358aa32f170703d', 'enc:v2:d8c4eb3a4ff7c09d5b85b534:3e42145fd71cc34deebea4a8bee37190:1f4c17c3ffe6f0e2eb68', '1992-04-13', 3, 'doc_0_demo0012.pdf', NULL, @adm_norte, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '9013509ccf84fc581c24aad71ff32f6a49a6bc9a9dce35befebd472073b7d40b');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '9013509ccf84fc581c24aad71ff32f6a49a6bc9a9dce35befebd472073b7d40b' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'B+', 'enc:v2:b03479166099aec3be0330ac:e98a2440f8936fe2ed2a0a64e282935d:070f2c118eabadb2effc71', 'enc:v2:5209c92f2325a83e9214b560:0f2ba3ae46a2a37c281e201f9fc4827d:1753cd3fdd67e8aa', 'enc:v2:3bf212062a5a82caa8350810:66deb7277ccf72261cbfdd4e10794c2d:cee9837301dac8', 'enc:v2:73e55490fa69e01c6ca69f0a:4e1fa2381dffd600b5ae3808e7969764:204e2efdf4271b52781a49902838cc' FROM DUAL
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
SELECT @sol_norte2, 'Sebastián', '', 'Torres', 'Vargas', 'Sebastián Torres Vargas', 'CC', 'enc:v2:4a52d96f2c34d9773b0fec97:ed8e6cc136ff33c87a8b6d02b9b326eb:f0d16ec782239d1c70e3', 'f4fbc8168d158a1ffea282fdd8fb43cbeabe68618eaf2ab01c5e09c9476ebdf3', 'enc:v2:be02edb29070318b37cce022:961a193cea25ec5cb82bdceb44c432a9:885541fdb1f723398efe6dfbfba1a28541943a9c2c36a85d80901750fbfc', 'enc:v2:3e98ce8dceaffec12448914e:29691edce2eb3d352d7a71f8799fad13:2cfdb442d4c6af31f76b', '1993-05-14', 3, 'doc_0_demo0013.pdf', NULL, @adm_norte, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'f4fbc8168d158a1ffea282fdd8fb43cbeabe68618eaf2ab01c5e09c9476ebdf3');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'f4fbc8168d158a1ffea282fdd8fb43cbeabe68618eaf2ab01c5e09c9476ebdf3' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O-', 'enc:v2:845d6d1c108cd8a703519a55:9a6d56f36870f50d16190cdfa7c5d46e:8361ed169eb3bb58055adc', 'enc:v2:fc2bedcd99792fb32e29724f:3f41384a08d451e0715f5f88394b72ca:d9427b32c66a2a0b', 'enc:v2:32e5b9a5e30cfb9e7395de9f:00d3932454d3682a8f5ebcac6c188dcc:ccc9f0211fee46', 'enc:v2:edde46152a9dcababec3a195:33326bc4f29c40f1f7fe4b9444c1000f:ae2cf494577c6c' FROM DUAL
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
SELECT @sol_norte2, 'Natalia', 'Sofía', 'Castro', 'Díaz', 'Natalia Sofía Castro Díaz', 'CC', 'enc:v2:b6f836a887930993185fed80:b132a5635f346de30bda405232e61823:a79e94d38f23fd8e8247', '22e455103b7bf4427dc5cf8cf6c01517d8d5105563508b87f8aa6e89e0c9bdf2', 'enc:v2:385aa0e0b344b9bcd6969f4d:0bd613c947b21fe5e8f331518f0c2265:dd6ec3f0429b7637816d9ae9fdd71aa4c6eef46b78a4816164fad1eb', 'enc:v2:023d4e1225d1da32b799a36b:0d0094525bb5ad84c274afa895578d7e:9c4c334dac2f8ebe5bd3', '1994-06-15', 3, 'doc_0_demo0014.pdf', NULL, @adm_norte, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '22e455103b7bf4427dc5cf8cf6c01517d8d5105563508b87f8aa6e89e0c9bdf2');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '22e455103b7bf4427dc5cf8cf6c01517d8d5105563508b87f8aa6e89e0c9bdf2' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'AB+', 'enc:v2:fc07fa2008a6a857f231e78e:43123471de5c129b04fbc4d58b060e5d:fe3ba96b2aac411d2c70c6', 'enc:v2:3f8a8f783a27b6ef5be734cb:3ba628a9fa7dd3760bb404a4a98f1208:61f3e63ed3961d85', 'enc:v2:0ccfe66d002b9e7920c8dd1d:9a57e1f492308cde1b52f4edc82050de:99b7fdf25ee275', 'enc:v2:c3ecd77bc6e0fae0ddcebbf0:b82afbc35a67310ad7fd00c8f87a5621:15ab63de0efc7f' FROM DUAL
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
SELECT @sol_norte2, 'Óscar', '', 'Muñoz', 'Peña', 'Óscar Muñoz Peña', 'CC', 'enc:v2:1f2e6c29e3bdcc87849c308c:3535bc859878cab8555739dd14acc57b:9cc71e84e2e62b763847', '8676b285ce73e377e7a26def5deeed7f3e135bc3e4defdfcddf01a823fa1657e', 'enc:v2:bf978144b78ecb79b25640ee:c4f32917e38100b03548a40a69fc58ba:41aac25fdf01cf39c63cd1936db534a00407a6d7f0452bcb9b', 'enc:v2:04040e5adb39fecf077f7078:06fbd61adebb90e1346fea6e12da1ee9:de0dcf86f0179181ff6f', '1995-07-16', 4, 'doc_0_demo0015.pdf', 'No presenta el examen médico ocupacional exigido.', @adm_norte, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '8676b285ce73e377e7a26def5deeed7f3e135bc3e4defdfcddf01a823fa1657e');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '8676b285ce73e377e7a26def5deeed7f3e135bc3e4defdfcddf01a823fa1657e' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O+', 'enc:v2:5a6c10586d0d2fa2d3296a39:8cf0fae78c24f970d05d12c5723a6206:2744923c808d8bb078df82', 'enc:v2:b277fe7f3ab2a75e75110170:042fc8f46fd7f254a1a00cd1466755cf:d00acc5be583c7c6', 'enc:v2:c74c30ad1605ca29f83b4ece:a23573505a716a834de82f006ba63a39:9aab9ebc2250e4', 'enc:v2:2f3136552316848daad99237:2ccfbbf5723c3e39c6cc2fa24b361a72:95b92118c4623b' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100001, 'Técnico', 'Operario', 'Operaciones', 'Construcción', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_norte2, 'Daniela', 'Isabel', 'Hincapié', 'Ñañez', 'Daniela Isabel Hincapié Ñañez', 'CC', 'enc:v2:0ec2b2f72f99666bb32b7b97:e47e1ee89b0fed122a3082a331d9f9e8:b5b568f9d3ea2f42d0b2', 'f5756331f8f48491fc57c9ada8841747c3d592df294b75c2839f6cd73ddf3829', 'enc:v2:84a31c4221da7f59d1431d3a:1c137b875c43f194cf2a4c0656f3de31:581d77f38d3771fdd1b3ceb4492862a77906753c8a6acc0e93a84f94667d', 'enc:v2:5a764d3e96b9cd11114fde5c:19a6d5742f2b7203772d61057425ea80:533fcef5eab06558131e', '1996-08-17', 1, 'doc_0_demo0016.pdf', NULL, NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'f5756331f8f48491fc57c9ada8841747c3d592df294b75c2839f6cd73ddf3829');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'f5756331f8f48491fc57c9ada8841747c3d592df294b75c2839f6cd73ddf3829' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'A+', 'enc:v2:d9bf1b86fa0464423e2137ef:d7fce81f0fec47220bc12e143d054cd2:3d478e439c0ce17248ec7f', 'enc:v2:b322f41abb33cb917bf4329f:ad3fa61c2c5b1b8dd6998f998f25a6a5:6340ea59e189c5d5', 'enc:v2:1ffbccc819023631a10af3bd:17d78b39b7674f49708ab7dd489aa9cb:2b510803c58527', 'enc:v2:306234a107390680442c4040:6c41556dff68143c091f0d60cc2477da:7fade7537e6dafd42c2135127d9ce8' FROM DUAL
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
INSERT INTO sede (ciudad_id, nombre, direccion, telefono, email, activo, compania_id)
SELECT @ciudad_cali, 'Sede Cali', 'Avenida 3N # 45-10', '6020000000', 'cali@mayzer.test', 1, @comp_cali FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sede WHERE ciudad_id = @ciudad_cali AND nombre = 'Sede Cali');
SET @sede_cali := (SELECT id FROM sede WHERE ciudad_id = @ciudad_cali AND nombre = 'Sede Cali');
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Natalia Carolina Ríos', 'admin_cali1', 'admin_cali1@mayzer.test', '$2b$12$iJt8VuiI9oPwadM09o6xo.mEuynof23JqxWn91Ra9wyUydw/qHJ4e', 1, @sede_cali FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'admin_cali1' OR email = 'admin_cali1@mayzer.test');
SET @adm_cali := (SELECT id FROM usuario WHERE nombre_usuario = 'admin_cali1');
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Andrés Mauricio León', 'ins_cali1', 'ins_cali1@mayzer.test', '$2b$12$iJt8VuiI9oPwadM09o6xo.mEuynof23JqxWn91Ra9wyUydw/qHJ4e', 2, @sede_cali FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'ins_cali1' OR email = 'ins_cali1@mayzer.test');
SET @usr_ins_cali1 := (SELECT id FROM usuario WHERE nombre_usuario = 'ins_cali1');
INSERT INTO instructor (usuario_id, especialidad, experiencia_anios, horas_maximas, telefono, color)
SELECT @usr_ins_cali1, 'Trabajo seguro en alturas', 5, 40, '3000001020', '#FF6719' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM instructor WHERE usuario_id = @usr_ins_cali1);
SET @ins_cali0 := (SELECT id FROM instructor WHERE usuario_id = @usr_ins_cali1);
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Viviana Alejandra Cano', 'ins_cali2', 'ins_cali2@mayzer.test', '$2b$12$iJt8VuiI9oPwadM09o6xo.mEuynof23JqxWn91Ra9wyUydw/qHJ4e', 2, @sede_cali FROM DUAL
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
SELECT @sol_cali0, 'Juan', 'David', 'Martínez', 'López', 'Juan David Martínez López', 'CC', 'enc:v2:b06bb3e64b442a39bd32f7c2:a9f371f63a36274b0555cb44631f74e7:3654bef6b17692f47943', 'f166fef5135e73037d00bdf0ac2ac00feea424e734aaac4ebabd4d932459dfca', 'enc:v2:79668401475a566223392b19:24b1e3347cd07af7b337526955db508c:d67c866d8cac90cd52bae333cc0f383651c0f0f68115fd7e04801e', 'enc:v2:66058afa4d1bf75bb03a64b9:324559083f7d158b4dbb34196b8a66f0:f53e064417d7b151deb9', '1997-09-18', 1, 'doc_0_demo0017.pdf', NULL, NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'f166fef5135e73037d00bdf0ac2ac00feea424e734aaac4ebabd4d932459dfca');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'f166fef5135e73037d00bdf0ac2ac00feea424e734aaac4ebabd4d932459dfca' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'B+', 'enc:v2:24afb066d510a3734181295a:6020e7ff47b52189369644ffe70e8240:8d707eb4dba9eaa1bec964', 'enc:v2:096fc0bb881f7d06a314e54c:b4624bc1b428ea0ce6e348ff69b7b554:0acbf2201ad03e32', 'enc:v2:f5a4c69a777c464740ee2cc5:4281c0898fe28def1eee46fb9a4421ad:bffa89965aefa6', 'enc:v2:1979f43a32211679b6a2333b:8c509545971f0c36820a693c624222c9:67896beacc6350' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100003, 'Bachillerato', 'Operario', 'Operaciones', 'Energía', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_cali0, 'Valentina', 'María', 'Gómez', 'Ruiz', 'Valentina María Gómez Ruiz', 'CC', 'enc:v2:7bad3fae7660f17811ee3abd:9d29b615eb3acf000ce616a937e68980:82628b22edf7b8df446e', 'f5b0f968c53f0128d28aca0509a67833e0673517b69fb3fc8154f51caec987ed', 'enc:v2:33c3875c1347262630ccfe94:5434e0e874b31a3ebe8568d8f56e67a7:63d9dd65532d243d55dbab809195f92571816f88a801b8efd6f13a8408', 'enc:v2:e6f87b728a971906db2a738c:8798992a6c021d443d48576bf0a39361:e244cc34eab08efe2fc7', '1998-01-10', 2, 'doc_0_demo0018.pdf', NULL, @adm_cali, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'f5b0f968c53f0128d28aca0509a67833e0673517b69fb3fc8154f51caec987ed');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'f5b0f968c53f0128d28aca0509a67833e0673517b69fb3fc8154f51caec987ed' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O-', 'enc:v2:c13d6558572b7f0623342201:37dc5b5eb791704339133721590d6cf6:5587a3b12de9b222e186f3', 'enc:v2:f128d93805dda9baab98d4df:0181539f56cd4d8a0d50d59532540032:e237df0a1711a104', 'enc:v2:57f79d68fbf7a1c45ade29f5:a60b48609a19ffc0ae6f75b45679da4f:d969804fe51e56', 'enc:v2:efa058bebe2c9bbe66feb176:9ef37727244461298ec5e82dc525901b:f61a714d9c3b33' FROM DUAL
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
SELECT @sol_cali1, 'Andrés', '', 'Ramírez', 'Cruz', 'Andrés Ramírez Cruz', 'CC', 'enc:v2:e2451db2dec85df68ee080af:f63f71af7e2ceaec2cafc6bbbdc0ec97:edd00954f95fc2d594cb', 'ef72e6866a5be8caf434933ca81e2742534dfa2d8da343c8d1a422fbbd3c13da', 'enc:v2:2ed3d54fce15cf05ec2e857c:781206af42c51bc5406441f45d62b078:2286178f834baf157c1a0816c4d11527e836bddf1827e2f67b764e5a', 'enc:v2:979e29d1b274013d21d70565:555e7e1461c0e871c70c4ca5ff922751:e1d0e89cefd8a447e660', '1999-02-11', 3, 'doc_0_demo0019.pdf', NULL, @adm_cali, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'ef72e6866a5be8caf434933ca81e2742534dfa2d8da343c8d1a422fbbd3c13da');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'ef72e6866a5be8caf434933ca81e2742534dfa2d8da343c8d1a422fbbd3c13da' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'AB+', 'enc:v2:5300c715f05c0df291b4db69:69469762c8d462f98f214da6ec8e386f:b05083eaa001f734743d7a', 'enc:v2:c8c0708f74bfa0a0bca5f900:b11de5cfc0638ac3f87430c68b6c255a:b043195e64acc13c', 'enc:v2:4bd9711a4648b25b05b4c8ad:a9e29e0c25bf1d90358a38d4184ace1b:5e1ddddfef4098', 'enc:v2:2e5104cf6ec7473445318451:36e96b11bfea8cbe25225b2eec38a142:67e1e9c9c95fc6' FROM DUAL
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
SELECT @sol_cali1, 'Camila', 'Alejandra', 'Pérez', 'Moreno', 'Camila Alejandra Pérez Moreno', 'CC', 'enc:v2:b1d923e558c4db6dea3f93ac:551ff8908b946401faf2b9d5443d607c:51fccb1ebe89d9b6d982', 'f5daa7b1842b517f6cb6f9e9096a76a1059e653cd8d0d0dff8a773244bb4daf6', 'enc:v2:3d4c875589fe6d3008e84fae:1c03f0510b020772f63d5c015bee5148:fb7b3eb61055f75d9e9bf53692e8762996ee6360bbdac7e5671c', 'enc:v2:b4fa5015ceaa71cf492882cb:d4c335e7bd056b2829ed46f9ec6ebe0f:ced4d7b82a48dd83ed64', '2000-03-12', 3, 'doc_0_demo0020.pdf', NULL, @adm_cali, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'f5daa7b1842b517f6cb6f9e9096a76a1059e653cd8d0d0dff8a773244bb4daf6');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'f5daa7b1842b517f6cb6f9e9096a76a1059e653cd8d0d0dff8a773244bb4daf6' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O+', 'enc:v2:7c73d84d348459e640e32fee:c467d5f5b31001c09d73897f9f26dbe0:17af8b493aba32d75d868e', 'enc:v2:6892442eaad0e989614aa186:1fb2f46cd58b0e8c40f38012ac8bb426:6864994f3d38b10b', 'enc:v2:65ff67dcb1a57c46ee5ca035:0caa7704b4bd606788803ebed9e9460e:304cc9b6b37c3a', 'enc:v2:b17d99890e77e03f3812a936:b4df78510cf9bd0025ed19a6855f7ae2:b5583e4ef9f08b74c16fff75825e06' FROM DUAL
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
SELECT @sol_cali2, 'Sebastián', '', 'Torres', 'Vargas', 'Sebastián Torres Vargas', 'CC', 'enc:v2:8f074cc627dc50c5314e1203:b4d0c083df8314cb42de9f02a09c0c8d:4f0d1b605893b5832424', '8f95a2e92339d9f495f0c9a03dc866f53d75850e3f455d264d03755698bd67cc', 'enc:v2:bd6c7252424aa4074d9b8714:0dd2e9c8b2b50890afd06c636b2bbd50:b059f9399e0e566dde2df67dc4d168e8f0811e4f826c4a150256537921a0', 'enc:v2:8459e70c3f1aafac66bfad48:2015bca1d0a2c4b240b94a45066f152b:d5ac9f55acd17630766c', '2001-04-13', 3, 'doc_0_demo0021.pdf', NULL, @adm_cali, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '8f95a2e92339d9f495f0c9a03dc866f53d75850e3f455d264d03755698bd67cc');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '8f95a2e92339d9f495f0c9a03dc866f53d75850e3f455d264d03755698bd67cc' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'A+', 'enc:v2:f35399ec454c3ff6895f2ace:1da9e16956923d94f62481ea5280b045:d2a4838d594c180da4fe07', 'enc:v2:d115780da7c37696111d1324:f3ff42333c936b05986d4070f0732105:af3cd472ceb79933', 'enc:v2:8f22d9a8bbcffdfb94c51e1a:e65ba23ca004139cd3b09d08aba1db3f:b99e9bfb4450d3', 'enc:v2:68f4fb87e69894fcd20101ce:696d0b70fdfe48af6553f50545f29d4c:311f902f76263a' FROM DUAL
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
SELECT @sol_cali2, 'Natalia', 'Sofía', 'Castro', 'Díaz', 'Natalia Sofía Castro Díaz', 'CC', 'enc:v2:fc4cc6e2590156f0eb2ea507:44ff82169501ee3ddbc0cd9e7e6c0a5c:56c55ec62f1140f78d0c', '9715a2c9eeaff2b917eaee22288330d510f934ef975c6386eb69201b66682ca4', 'enc:v2:d863f819c1b5a2816d35be98:f0d401a3980fd733caea72dd9cbd99ee:47c8611423f1f06ceb876cf9339b3f56d82ae80a100b639531c0268f', 'enc:v2:fec7bff6136b2c6b93e50752:a13abfa24af1c2b558969411a772c419:5293cee88b0809d0e508', '2002-05-14', 3, 'doc_0_demo0022.pdf', NULL, @adm_cali, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '9715a2c9eeaff2b917eaee22288330d510f934ef975c6386eb69201b66682ca4');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '9715a2c9eeaff2b917eaee22288330d510f934ef975c6386eb69201b66682ca4' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'B+', 'enc:v2:ef1f49484ec1c0cbdc998bbb:4737f42033cb280c8c7ceec9062d956b:9fc0b417312339c79f6c39', 'enc:v2:dc3ad2622b2acba13150dd74:4dd0ef777fc68e2ac549f223e508fa71:aedc535740eb148f', 'enc:v2:71662e085caedcbaad7b82a7:94dd0d790eb60dea15ddd0e5197e4239:4c410463fc5a26', 'enc:v2:e4ded61eed7e75a594bcaa6e:0f0ced3c72dd06fc038f37d5c68313b0:211d46c18a3ae4' FROM DUAL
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
SELECT @sol_cali2, 'Óscar', '', 'Muñoz', 'Peña', 'Óscar Muñoz Peña', 'CC', 'enc:v2:0d872505a48ace589cb1cc6f:128e8e9d518b625fc1d96a7b56065e4d:f4366a647dad374b07b9', '4fd8b1e8ce25abd405c5306061ae34179cc1c7feede1313c2e2556f18127eb49', 'enc:v2:4c205fba2a8e1740366c5f1c:66ac3173bca85cd6fcb7d5b676d7a36b:acf55bcaca955406d87eb2e90ede77cb59f25fb797a73ba583', 'enc:v2:b71602b2a39c091a06030893:5dcb12950375ed00d7525cefb29bdee5:62a802c77c696d77ccee', '2003-06-15', 4, 'doc_0_demo0023.pdf', 'No presenta el examen médico ocupacional exigido.', @adm_cali, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '4fd8b1e8ce25abd405c5306061ae34179cc1c7feede1313c2e2556f18127eb49');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '4fd8b1e8ce25abd405c5306061ae34179cc1c7feede1313c2e2556f18127eb49' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O-', 'enc:v2:68ef8eff1f70131618443990:584aa0d032410299538f7bfeca2d41b9:f5535b6b70074613896431', 'enc:v2:ac89656f5c55ffed998cd903:2b2eac0308b113c54e4512e10c1f3c9c:dff988539865bc41', 'enc:v2:41ba96e36579e7630129776c:6aa17d8664bf99f5e6ad3febb7238cdd:004d3fe1f1f2a8', 'enc:v2:dfa3e5f6ef4a57fc55c50c7f:7945702a7db760620e9d6fd78999ecdc:7459ac625f68d0' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100002, 'Bachillerato', 'Operario', 'Operaciones', 'Energía', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_cali2, 'Daniela', 'Isabel', 'Hincapié', 'Ñañez', 'Daniela Isabel Hincapié Ñañez', 'CC', 'enc:v2:48f060a2f78f8c0e3334aeb2:709d573974194d77d2f11248fd28047c:e934d41a522a7350f3ad', '77594416e54b2cf201d7d15e601fddc9d10457e2b8a7549ccf5a9565f01776e8', 'enc:v2:7731167dfeb9ec3b242262b0:ebcbd3b21aaaa57ac9c76bdce324a18c:dac7f4a2d4cf5fd33462f8a3615239831abc448479a9b8efe09295cbacea', 'enc:v2:5c3e5841e9a1ae869f92a20d:e77e31a3526dea0384e6382971861192:70cfa7c5464869e65f50', '2004-07-16', 1, 'doc_0_demo0024.pdf', NULL, NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '77594416e54b2cf201d7d15e601fddc9d10457e2b8a7549ccf5a9565f01776e8');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '77594416e54b2cf201d7d15e601fddc9d10457e2b8a7549ccf5a9565f01776e8' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'AB+', 'enc:v2:2b682e8c9f76b5c6d6c604c2:b16db75cd8969f6b247654a27aa8fb70:d1976c5d3598e4749c6e92', 'enc:v2:45433bd12a9eb6010a28db44:4a197dd48fbbcae0751502ca1d5aab8d:752ff4ac4b38c633', 'enc:v2:ca7966417952325ec2dd86e9:ded95d0073e0d175b6f72fae333916e2:362d8d1f547585', 'enc:v2:d649db33b263e88bd086a89d:eaeffab17b6afadacae4d87bef7c2d6a:10799e97ab3db078a2b88d61c0748c' FROM DUAL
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

