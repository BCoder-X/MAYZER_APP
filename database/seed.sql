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

-- Planes comerciales predeterminados (precios de referencia; editables en el panel)
INSERT INTO plan (codigo, nombre, segmento, precio_mensual, cuentas, max_instructores, max_cursos, descripcion, caracteristicas, destacado, activo, predeterminado)
SELECT 'PROFESIONAL', 'Profesional', 'B2C', 79900, 1, 2, 3, 'Cuenta individual para profesionales independientes', '["Una cuenta individual","Gestión de cursos, estudiantes y aspirantes","Funcionalidades del perfil profesional"]', 0, 1, 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM plan WHERE codigo = 'PROFESIONAL');
INSERT INTO plan (codigo, nombre, segmento, precio_mensual, cuentas, max_instructores, max_cursos, descripcion, caracteristicas, destacado, activo, predeterminado)
SELECT 'INSTITUCIONAL', 'Institucional', 'B2B', 179900, 1, NULL, NULL, 'Una cuenta institucional', '["Instructores y cursos sin tope numérico (uso razonable)","Gestión institucional completa por cuenta","Roles y permisos por usuario","Gestión de estudiantes y aspirantes","Reportes y estadísticas","Cuentas independientes, administradas por separado","Supervisión empresarial centralizada con perfil de gerente"]', 0, 1, 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM plan WHERE codigo = 'INSTITUCIONAL');
INSERT INTO plan (codigo, nombre, segmento, precio_mensual, cuentas, max_instructores, max_cursos, descripcion, caracteristicas, destacado, activo, predeterminado)
SELECT 'EMPRESARIAL', 'Empresarial', 'B2B', 799500, 5, NULL, NULL, '5 cuentas institucionales', '["Instructores y cursos sin tope numérico (uso razonable)","Gestión institucional completa por cuenta","Roles y permisos por usuario","Gestión de estudiantes y aspirantes","Reportes y estadísticas","Cuentas independientes, administradas por separado","Supervisión empresarial centralizada con perfil de gerente"]', 1, 1, 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM plan WHERE codigo = 'EMPRESARIAL');
INSERT INTO plan (codigo, nombre, segmento, precio_mensual, cuentas, max_instructores, max_cursos, descripcion, caracteristicas, destacado, activo, predeterminado)
SELECT 'EMPRESARIAL_PLUS', 'Empresarial Plus', 'B2B', 1499000, 10, NULL, NULL, '10 cuentas institucionales', '["Instructores y cursos sin tope numérico (uso razonable)","Gestión institucional completa por cuenta","Roles y permisos por usuario","Gestión de estudiantes y aspirantes","Reportes y estadísticas","Cuentas independientes, administradas por separado","Supervisión empresarial centralizada con perfil de gerente"]', 0, 1, 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM plan WHERE codigo = 'EMPRESARIAL_PLUS');
INSERT INTO plan (codigo, nombre, segmento, precio_mensual, cuentas, max_instructores, max_cursos, descripcion, caracteristicas, destacado, activo, predeterminado)
SELECT 'CORPORATIVO', 'Corporativo', 'B2B', 2798000, 20, NULL, NULL, '20 cuentas institucionales', '["Instructores y cursos sin tope numérico (uso razonable)","Gestión institucional completa por cuenta","Roles y permisos por usuario","Gestión de estudiantes y aspirantes","Reportes y estadísticas","Cuentas independientes, administradas por separado","Supervisión empresarial centralizada con perfil de gerente"]', 0, 1, 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM plan WHERE codigo = 'CORPORATIVO');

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
SELECT 'Gerente Demo Valle', 'gerente_valle', 'gerente_valle@mayzer.test', '$2b$12$.9h0gduBbgPw69EiGQrjFO0uliYoPrbEWm1dQVjm3zxaI7JEqNZCS', 4, NULL, @comp_valle FROM DUAL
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
SELECT 'Supervisor Global', 'superadmin', 'superadmin@mayzer.test', '$2b$12$.9h0gduBbgPw69EiGQrjFO0uliYoPrbEWm1dQVjm3zxaI7JEqNZCS', 3, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'superadmin' OR email = 'superadmin@mayzer.test');

-- ═══ Sede Centro ═══
INSERT INTO sede (ciudad_id, nombre, direccion, telefono, email, activo, compania_id)
SELECT @ciudad_palmira, 'Sede Centro', 'Calle 40 # 27-267', '6020000000', 'centro@mayzer.test', 1, @comp_valle FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sede WHERE ciudad_id = @ciudad_palmira AND nombre = 'Sede Centro');
SET @sede_centro := (SELECT id FROM sede WHERE ciudad_id = @ciudad_palmira AND nombre = 'Sede Centro');
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Marta Lucía Ortiz', 'admin_centro1', 'admin_centro1@mayzer.test', '$2b$12$.9h0gduBbgPw69EiGQrjFO0uliYoPrbEWm1dQVjm3zxaI7JEqNZCS', 1, @sede_centro FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'admin_centro1' OR email = 'admin_centro1@mayzer.test');
SET @adm_centro := (SELECT id FROM usuario WHERE nombre_usuario = 'admin_centro1');
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Julián Esteban Mora', 'ins_centro1', 'ins_centro1@mayzer.test', '$2b$12$.9h0gduBbgPw69EiGQrjFO0uliYoPrbEWm1dQVjm3zxaI7JEqNZCS', 2, @sede_centro FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'ins_centro1' OR email = 'ins_centro1@mayzer.test');
SET @usr_ins_centro1 := (SELECT id FROM usuario WHERE nombre_usuario = 'ins_centro1');
INSERT INTO instructor (usuario_id, especialidad, experiencia_anios, horas_maximas, telefono, color)
SELECT @usr_ins_centro1, 'Trabajo seguro en alturas', 5, 40, '3000001000', '#FF6719' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM instructor WHERE usuario_id = @usr_ins_centro1);
SET @ins_centro0 := (SELECT id FROM instructor WHERE usuario_id = @usr_ins_centro1);
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Paola Andrea Vélez', 'ins_centro2', 'ins_centro2@mayzer.test', '$2b$12$.9h0gduBbgPw69EiGQrjFO0uliYoPrbEWm1dQVjm3zxaI7JEqNZCS', 2, @sede_centro FROM DUAL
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
SELECT @sol_centro0, 'Juan', 'David', 'Martínez', 'López', 'Juan David Martínez López', 'CC', 'enc:v2:872f74fdfe586899367bd36b:7e824c90c91aaa58eddc6f5ffe211b46:1312a865cbba51c19efc', 'b21853654231f5ae9982494e17a4f9de8789610545d58972702eec3668360cdf', 'enc:v2:c8b0c43d8e6577aa3d4bb09e:3d3016021039877673f50c0083123e84:9001eaf1c04d670755a47443dfc0d72ab9d26ad9f7301ef21d6a', 'enc:v2:843fcc54b1678fc8f40efe54:705637c3e51162f9eac26a257470501d:648f6710a67da56eadb1', '1981-02-11', 1, 'doc_0_demo0001.pdf', NULL, NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'b21853654231f5ae9982494e17a4f9de8789610545d58972702eec3668360cdf');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'b21853654231f5ae9982494e17a4f9de8789610545d58972702eec3668360cdf' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'A+', 'enc:v2:c5183522576097e2182492c4:bdc4780d7e9337bc757369593c981211:bdf4ff31290a8ab5d355d6', 'enc:v2:1abf32248dc1e709d14e6071:7777f1722d94d2d8cb29b321ea240285:53d67a5abcc13ea2', 'enc:v2:1efda1dbe9573ac451d9df92:f1ffa134294f1398de97f0d77d9b8597:e791cc066d4bb1', 'enc:v2:cd2c7385befc2e76de410619:3672c907eacda02cc808c865a927b59d:9b141389bee197' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100001, 'Tecnólogo', 'Operario', 'Operaciones', 'Agroindustrial', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_centro0, 'Valentina', 'María', 'Gómez', 'Ruiz', 'Valentina María Gómez Ruiz', 'CC', 'enc:v2:e4f161b0ebb6db3d243572e1:22f072f47893860838f24428a74a39e4:cdc64bb5df4235cfa136', '747f8dfde68ae88a05a83e63f7e2701a5ad939fcdd37ba328e983d2404b3d233', 'enc:v2:4e91cce8ea9609bd064a1874:1aacbed97ce576ee51c6bdc31f0a5860:cb5cba2fb16eff98616eb0a06bc3624ec16a17c2e0898ae64329dfcd', 'enc:v2:be321295a660b36d61562132:2314fa575bf29fc0dba4b6def083c536:de0b287a6dc876b73585', '1982-03-12', 2, 'doc_0_demo0002.pdf', NULL, @adm_centro, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '747f8dfde68ae88a05a83e63f7e2701a5ad939fcdd37ba328e983d2404b3d233');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '747f8dfde68ae88a05a83e63f7e2701a5ad939fcdd37ba328e983d2404b3d233' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'B+', 'enc:v2:141d0187c397fb37131b391f:4156c955759f757e79530083ce47a0da:db06670915de36ddf72b21', 'enc:v2:c659f7c04dd24e8f5d9eda4e:53cc82040bf7785782c266cbbe11c0c6:0cf3c837f9e6a12b', 'enc:v2:edca1976ef393b27d5d581d0:15e89aabca432022f41fbd7090bee128:d3c215c0759549', 'enc:v2:1db3850c227d27026934f503:5b3e288f2ce81717ebb87c15429f37fc:2664c77449e1ee' FROM DUAL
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
SELECT @sol_centro1, 'Andrés', '', 'Ramírez', 'Cruz', 'Andrés Ramírez Cruz', 'CC', 'enc:v2:8589e5ab30371ea5e1b60f8a:417ea030717b797e6782d557db648d96:61648aab0f862d514053', 'c512e9c49649b7f5fe870af150707ef7dd76b9ea63fd427372eb17f5008f5142', 'enc:v2:c2b335b9c93ed0fc4e622dbb:44568b38cbe37e8c8970264c58afd453:af6c0b54dee986bdc41622f530aae846d53f60c27d2870bbd5f280', 'enc:v2:d487177a455a194c9adb081e:7697d6a81b3ebe91a80298b2649cf0e2:0054fa1968638bd08788', '1983-04-13', 3, 'doc_0_demo0003.pdf', NULL, @adm_centro, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'c512e9c49649b7f5fe870af150707ef7dd76b9ea63fd427372eb17f5008f5142');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'c512e9c49649b7f5fe870af150707ef7dd76b9ea63fd427372eb17f5008f5142' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O-', 'enc:v2:c5a48a9a54999d79276bc3b0:ff302cb1ce5c8940833de175fceb347d:c5f95830a701cbab921cef', 'enc:v2:556b854c7c73292ea5b00610:4e2a940a3758a6343f09c202e318f95f:a7f36e3e45f7fc51', 'enc:v2:7cb6f3a9fc14f7f7c1b77e0b:73c26f9d04a1b528f20ea07a415d4c2e:ab9688bed2084f', 'enc:v2:7f1d8e71d5728e414d135225:9f4f504a4878eaf0580cf9aef9301c06:8355c0cf435594' FROM DUAL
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
SELECT @sol_centro1, 'Camila', 'Alejandra', 'Pérez', 'Moreno', 'Camila Alejandra Pérez Moreno', 'CC', 'enc:v2:a83821a00bdae8d24cd927a9:1283bf516d3083c95dcb23fe79b18b4c:bd0aa529007e2898f746', '264b73dae5593d28259658d271190560e220a491633e0449e19a939f6a659e7a', 'enc:v2:5a5b3c9873e96b118bd0cce8:cac05bcde327744ed63c19bb6ec70aab:a403fd64d7622c5f7107b9504cea6148cffbbc09dbf6aa056d', 'enc:v2:e1244cacf127a96c7be97de2:48b4efacd3f7c5a67ffd42029f21cde6:90e38c826eb8d9814410', '1984-05-14', 3, 'doc_0_demo0004.pdf', NULL, @adm_centro, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '264b73dae5593d28259658d271190560e220a491633e0449e19a939f6a659e7a');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '264b73dae5593d28259658d271190560e220a491633e0449e19a939f6a659e7a' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'AB+', 'enc:v2:c9248dcde30a5b80005bf9ac:674bfb536a6b4a5bf8bf1e9ea5919986:94397bf7b3b1cd52ed4403', 'enc:v2:0e2986fda18875e58552b870:726e5360d1a03ea7c7b0bcd831491910:b2b4e9ea8c70396f', 'enc:v2:79539a7a9d1b3461afbe57e6:625ed3b4f9beb038cef0e10ec3bf0568:bb12ecf6b17e83', 'enc:v2:cf876249e44b820228509fe9:00e9ab59a6b365a141b128c42ee26372:5db8babda34252ef9bbac686e42c04' FROM DUAL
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
SELECT @sol_centro2, 'Sebastián', '', 'Torres', 'Vargas', 'Sebastián Torres Vargas', 'CC', 'enc:v2:3e6e78980307dbfef5282505:3c09c0585082f51091a1e2eb18c36ac6:4fe5284c49c8bc8184fe', 'f22af5ad008b27409d4d5bfb015fe6fcc152c5bece7b8e06cd2b18766e72d5c5', 'enc:v2:64a953b8bbfbaa1e5ec1e3b3:1d3ed66e5c7d4daf0486846101c026e5:17407a1a1298d06a0d844e869360478d8fda39c94b7d103d80028892a0', 'enc:v2:ce1887091993a9648b48f108:4a41c7c252212890c682ec366bc007ad:a60c2ab0c7b5ac762f00', '1985-06-15', 3, 'doc_0_demo0005.pdf', NULL, @adm_centro, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'f22af5ad008b27409d4d5bfb015fe6fcc152c5bece7b8e06cd2b18766e72d5c5');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'f22af5ad008b27409d4d5bfb015fe6fcc152c5bece7b8e06cd2b18766e72d5c5' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O+', 'enc:v2:a85211ee314528f888640b68:72848355e4a62e97bf7cade545bf49c8:818e0505c3b3a0dc4fe161', 'enc:v2:50fb4ddb422bbb46ec4fe5be:d0a514f12a1bb347fed9f6ecf3f49247:c9d25d8afb653f41', 'enc:v2:812e42788b1975bccb3f02a6:bfc2477871ec810be061e707e8f7e5bd:32da3b064bb908', 'enc:v2:727d842b2c714c0a54570c0f:631700df71ebfa70f74b6f82bf53ac26:e173381bba568d' FROM DUAL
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
SELECT @sol_centro2, 'Natalia', 'Sofía', 'Castro', 'Díaz', 'Natalia Sofía Castro Díaz', 'CC', 'enc:v2:313602438ee8ac50d91e98fb:1cbdb213a5bbf5d47aa4a2763abbaa36:6665f928477920cddbc3', '64f16039b6a10517fdf10eb82c7fe0dbbda82d49352210050ff6ff03b9b2edf7', 'enc:v2:70bbd9179af35b95659841e7:6dd9940819044c505b2d400818c7071f:2cda545be7d186011bdcd0955035152a3cb2ecfdecdf45867631b6', 'enc:v2:4604dd340cdba0dd60295e46:74e4c8c9f0615dbaa3c4874833ab2bcd:b62729b3cf78955cc4a5', '1986-07-16', 3, 'doc_0_demo0006.pdf', NULL, @adm_centro, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '64f16039b6a10517fdf10eb82c7fe0dbbda82d49352210050ff6ff03b9b2edf7');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '64f16039b6a10517fdf10eb82c7fe0dbbda82d49352210050ff6ff03b9b2edf7' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'A+', 'enc:v2:49df24c22b1d9bae9e4daee1:d14054efa867529ba00bf50ef9afe378:26518b11189a8795db2a69', 'enc:v2:522cfab4415df1146a8cc577:9adcc9cf239209e54c5c8a032687c1d8:606063b977098a04', 'enc:v2:aa2769781423315e26584e3a:945928f90ff8a636d9e39dc73732b2f1:5bbe2d6b0800fc', 'enc:v2:fafdcf4bddb8dce3fd28d9f0:f786130c0c310e3a5607b0b79917136c:14b6a2fdf864dd' FROM DUAL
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
SELECT @sol_centro2, 'Óscar', '', 'Muñoz', 'Peña', 'Óscar Muñoz Peña', 'CC', 'enc:v2:2358c3deb1e807ae7c180e0c:48be26b1592f70990ac5d817db206c50:1084d6a7b25637a8e6a6', '6df6bf4bb3a9aee50172f587aaa10513a3a3c213ed8a54d8b930197dc9b4c6ea', 'enc:v2:0e5a9299e2b4550f400d7603:14ba561564089413a6b09c5413cdfb9d:d17055d23ec8a5337c6282349b741a6246326b0bfb957bcf', 'enc:v2:37be1eb54210c9177028beb6:4da5860f2220119b7ae6cabb20e56351:2336d1dc88980df3887c', '1987-08-17', 4, 'doc_0_demo0007.pdf', 'No presenta el examen médico ocupacional exigido.', @adm_centro, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '6df6bf4bb3a9aee50172f587aaa10513a3a3c213ed8a54d8b930197dc9b4c6ea');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '6df6bf4bb3a9aee50172f587aaa10513a3a3c213ed8a54d8b930197dc9b4c6ea' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'B+', 'enc:v2:480d0a5744674b7c4493f5ba:7e4006f4783f3bb36a4c7ec06dc8b68e:72b161bdd81abcaf2eece5', 'enc:v2:d6cec59d0b608b942a06060e:5971e6d3bcf524b40e834914e835cdb6:8f884c0d834cab1a', 'enc:v2:fdb7f6e50bd38c5e418958fc:ce2548e36d205d37eceb182fdb857f38:97a48ea33e8c18', 'enc:v2:302d9e920b638ba7ff392aa3:95a42bee01e2a306ae7ea453e9cdb044:85379f0cae4ba2' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100003, 'Tecnólogo', 'Operario', 'Operaciones', 'Agroindustrial', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_centro2, 'Daniela', 'Isabel', 'Hincapié', 'Ñañez', 'Daniela Isabel Hincapié Ñañez', 'CC', 'enc:v2:b90dac8e2fb8a860118db219:f7d36782aa73ed0ab61120571349f01f:8d12e79c1854827079ee', '7c694fc64b0a56ffd64497a17a0ad711cdf23387013b3710f46ba57e7af9f413', 'enc:v2:0b66a539ef26c8fb05384e29:f36220a8738df47f5ef6b8894f431d3b:4e4e5fba58e66db3fc5768163388887ecf7ac8934c3ae9463a99929a48', 'enc:v2:595aee0c8e0618e377125f0b:1dfe3dc2607ceb0e03bca691e0501250:4474dfd0162fcecc168e', '1988-09-18', 1, 'doc_0_demo0008.pdf', NULL, NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '7c694fc64b0a56ffd64497a17a0ad711cdf23387013b3710f46ba57e7af9f413');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '7c694fc64b0a56ffd64497a17a0ad711cdf23387013b3710f46ba57e7af9f413' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O-', 'enc:v2:463223cf1199e6a3381810c3:f6753cd94f6a7cd4a4c3602f1d297907:4581ccc8da0088a369fae0', 'enc:v2:412917dbdbebc8582c74c257:6b9b5c858f8988814e58e1ca2487cb45:f16ffea76822c50a', 'enc:v2:74942504fd267bada79ba633:23d36ba473319f2f32429de959854980:f5ca90e8dd337c', 'enc:v2:35f19d235a9e505febacb237:cc74b75ebe5359b407f2850a585756f0:3ca11dbef54c40460223e6855e7855' FROM DUAL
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
SELECT 'Sandra Milena Cruz', 'admin_norte1', 'admin_norte1@mayzer.test', '$2b$12$.9h0gduBbgPw69EiGQrjFO0uliYoPrbEWm1dQVjm3zxaI7JEqNZCS', 1, @sede_norte FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'admin_norte1' OR email = 'admin_norte1@mayzer.test');
SET @adm_norte := (SELECT id FROM usuario WHERE nombre_usuario = 'admin_norte1');
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Diego Armando Páez', 'ins_norte1', 'ins_norte1@mayzer.test', '$2b$12$.9h0gduBbgPw69EiGQrjFO0uliYoPrbEWm1dQVjm3zxaI7JEqNZCS', 2, @sede_norte FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'ins_norte1' OR email = 'ins_norte1@mayzer.test');
SET @usr_ins_norte1 := (SELECT id FROM usuario WHERE nombre_usuario = 'ins_norte1');
INSERT INTO instructor (usuario_id, especialidad, experiencia_anios, horas_maximas, telefono, color)
SELECT @usr_ins_norte1, 'Trabajo seguro en alturas', 5, 40, '3000001010', '#FF6719' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM instructor WHERE usuario_id = @usr_ins_norte1);
SET @ins_norte0 := (SELECT id FROM instructor WHERE usuario_id = @usr_ins_norte1);
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Lorena Patricia Sanz', 'ins_norte2', 'ins_norte2@mayzer.test', '$2b$12$.9h0gduBbgPw69EiGQrjFO0uliYoPrbEWm1dQVjm3zxaI7JEqNZCS', 2, @sede_norte FROM DUAL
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
SELECT @sol_norte0, 'Juan', 'David', 'Martínez', 'López', 'Juan David Martínez López', 'CC', 'enc:v2:385558495a617d0e807de539:f91a3e250c9ad8071ec3af4eb5d5453a:ea9e4b79d1bfa8bce164', '2d072b1db4c194a53dd1818cf2f0abcd172b6945eea14bc5d5195025f86ace21', 'enc:v2:2c73f228f88e0065a71a540b:53885b08a8dd155e65d3d19847c156d6:2898f9fb1a6ad1852444e280874109a761483f9bf59c54bb1a4e', 'enc:v2:09e77782ff38686009180810:89a3a1f6adadcb961811444773f117c4:0f761d67964ddbfa0f14', '1989-01-10', 1, 'doc_0_demo0009.pdf', NULL, NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '2d072b1db4c194a53dd1818cf2f0abcd172b6945eea14bc5d5195025f86ace21');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '2d072b1db4c194a53dd1818cf2f0abcd172b6945eea14bc5d5195025f86ace21' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'AB+', 'enc:v2:5f11ea2c0491e2dbd0fc8954:7eb00f6ca2947764c4f4172e4f8c7a17:07915f131946479343d67c', 'enc:v2:81aabbb83479eb9ae4a1a20a:f5784faace2bf80cc01dcef8bfed1baa:ba25b2b1bce3719d', 'enc:v2:0a412a185e7c46078da31f7d:ac13a43b63a79bae53ddd2fe387b19b5:318ac43dc86f49', 'enc:v2:05d334b01c6d189f13cfd41d:f889710d264335bec8c4a2149397f3e4:8f85f3fe2c2743' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100002, 'Técnico', 'Operario', 'Operaciones', 'Construcción', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_norte0, 'Valentina', 'María', 'Gómez', 'Ruiz', 'Valentina María Gómez Ruiz', 'CC', 'enc:v2:7f63cb12e05e15395af7b331:b4e99e9edd3e4992a58549d1068b7e11:aef62b46910189f1431b', 'd331374a11b61121278b2bbc42ec48dd3eb8f91d1f5d22aab25bd2ab6850c39e', 'enc:v2:36d4322723441087cc647a89:79943fca20d3e96ffa1967a8277147b1:e4265385d0d86e88e2bbbb413a14cc92841717545176ea304e139c57e1', 'enc:v2:6e2eb2c41a6c3cab087ae51d:74a62b9546c2f90e837d8a68645e227e:cd688256412532d8883f', '1990-02-11', 2, 'doc_0_demo0010.pdf', NULL, @adm_norte, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'd331374a11b61121278b2bbc42ec48dd3eb8f91d1f5d22aab25bd2ab6850c39e');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'd331374a11b61121278b2bbc42ec48dd3eb8f91d1f5d22aab25bd2ab6850c39e' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O+', 'enc:v2:492dced05830c57f57c69d66:e771d3f6c4be681f10da22ce2114620c:0015fb64c932d81ee5f410', 'enc:v2:67d039b645c48c6365ac0ac5:d46609e25ba80550502ff06a3ed6bd45:792ebdd768a9c747', 'enc:v2:7ef54162a16159dcb41c8f16:111200fe23d0fa0f20f207a710b6ef53:879e5fc5f2003a', 'enc:v2:bde2a386fb22d2ba74c0fdc7:dbc3fdaa816a2ff4f603cf7fb6f7dd5f:f23a1171f25b57' FROM DUAL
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
SELECT @sol_norte1, 'Andrés', '', 'Ramírez', 'Cruz', 'Andrés Ramírez Cruz', 'CC', 'enc:v2:ac22d2e6d7666d8986ea26c1:446ea7e18853812e1bb152bdad152eab:dd33738d0dae09e879b6', 'ea7496a331c7c4da643069928bce0458ae6f8b15086890c6c2ada6367b256aeb', 'enc:v2:f85914c9161a3a5b5f5fcfeb:6600eab7737e49c5ebdc4d2e9b6fd417:19d823c735c3c7e589964b7a581e4192a5ab81736935d2da3ce446c2', 'enc:v2:6dc3b0641189ae70f42e100e:c2c337ab9a2910ae40855945991b1caa:0d5dbdd71741e1756411', '1991-03-12', 3, 'doc_0_demo0011.pdf', NULL, @adm_norte, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'ea7496a331c7c4da643069928bce0458ae6f8b15086890c6c2ada6367b256aeb');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'ea7496a331c7c4da643069928bce0458ae6f8b15086890c6c2ada6367b256aeb' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'A+', 'enc:v2:5ba8003abea2017e84bb689b:95c9da276e7cde5f1db963196c92a8b7:f1830799521e1d7bf1d029', 'enc:v2:a4b6355be01e2792908c08c9:3ea988a4c2bc8e289bc257297cf78b53:dced2624ce1a40a9', 'enc:v2:352af85599a3fe198d3f60b0:d94e2cbc4cf12768d33f006546622b47:58ec36b58834af', 'enc:v2:93701543756ccd0d5ea3662b:4ed5a4950233b9efac2de1c44a3734e9:5267757693b9a6' FROM DUAL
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
SELECT @sol_norte1, 'Camila', 'Alejandra', 'Pérez', 'Moreno', 'Camila Alejandra Pérez Moreno', 'CC', 'enc:v2:eedb25c94e904eea5f1e6aa3:0d8cb996290af3c9c6904acccf45e59a:c5434506162c0985aeb1', '9013509ccf84fc581c24aad71ff32f6a49a6bc9a9dce35befebd472073b7d40b', 'enc:v2:699966b13069bd70534b2386:90339dc1563c20426253923754bdb89b:19565e4c08b10688c5c2299014d1bceb49a9e7dec0ee0c9fb11b', 'enc:v2:6ab924ca217ecd32a615fe20:38fa27094a0c81848c994b6102b03363:dce6189e5b442c565018', '1992-04-13', 3, 'doc_0_demo0012.pdf', NULL, @adm_norte, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '9013509ccf84fc581c24aad71ff32f6a49a6bc9a9dce35befebd472073b7d40b');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '9013509ccf84fc581c24aad71ff32f6a49a6bc9a9dce35befebd472073b7d40b' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'B+', 'enc:v2:20b155018fcb8c9887b36b4e:db03e62f9d9972ad1556017c6d24c3f6:dc87d751cab59452a317e1', 'enc:v2:024f2a95e565660323e84c5b:82a344a5d52115cdbb89e2bad609c11d:c04e092cb4337d92', 'enc:v2:e79a1afa96d772b929517f05:cda47ba703683b04b96bdf005e6bf222:a7aec3b16eabfe', 'enc:v2:facd0d4700585c81c8971264:fecdd1f44ed51a57e44fa8e6ccbe9c2b:2625bca0e9d7899cb85b52e2d3cf0d' FROM DUAL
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
SELECT @sol_norte2, 'Sebastián', '', 'Torres', 'Vargas', 'Sebastián Torres Vargas', 'CC', 'enc:v2:015d1fef96ef933e6d361ee5:8377c06752f4a37c3f32561883488656:4fd87ba453856dd88780', 'f4fbc8168d158a1ffea282fdd8fb43cbeabe68618eaf2ab01c5e09c9476ebdf3', 'enc:v2:cae57b59f598afd3df483b71:8daeea6f764c56e37be6b5e8acbc66ea:e001100ffc6b83c9faf651511b3bc533f6b9fadacb8f7adda2f0b60da992', 'enc:v2:d79d8015a38ef2cd45d788d7:385e23e7928e1250a7957777f5f01fdf:52bc0ba275a8bde19f48', '1993-05-14', 3, 'doc_0_demo0013.pdf', NULL, @adm_norte, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'f4fbc8168d158a1ffea282fdd8fb43cbeabe68618eaf2ab01c5e09c9476ebdf3');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'f4fbc8168d158a1ffea282fdd8fb43cbeabe68618eaf2ab01c5e09c9476ebdf3' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O-', 'enc:v2:7cecda9ff94f75cdf5799842:70ef5ac92baa4892b7209d9066540e63:57b362547dc75fb20efddc', 'enc:v2:533b75e9c90a9018223cb7db:6be40de43cb52f5b949153d58de17a4b:67f774abd19733ae', 'enc:v2:045a3dae369653fb16525a88:74d2129b8a0aafffc350e1c40646828b:61c4980102596c', 'enc:v2:251cf7a61d44b26a32063845:ee9fee6a016b806d5b9da02d90028aad:2cb8469ba934c9' FROM DUAL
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
SELECT @sol_norte2, 'Natalia', 'Sofía', 'Castro', 'Díaz', 'Natalia Sofía Castro Díaz', 'CC', 'enc:v2:422360c95bcd3748f224612c:2a3f8801694af67ee22e446ffc17c5b5:3234c126106cf6bbb8fe', '22e455103b7bf4427dc5cf8cf6c01517d8d5105563508b87f8aa6e89e0c9bdf2', 'enc:v2:a769cadb4dd8fb720a89de7c:6e6701e735aa5c4b60c394d7b59d240f:d57a41b05f95a5e32bdedc57db71733a29d8e1d4365db79c563a01e2', 'enc:v2:4678f0d1b806ab979aba26b5:bdb543852459cd023b13206fad96b554:b825c2c1b93f764d46aa', '1994-06-15', 3, 'doc_0_demo0014.pdf', NULL, @adm_norte, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '22e455103b7bf4427dc5cf8cf6c01517d8d5105563508b87f8aa6e89e0c9bdf2');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '22e455103b7bf4427dc5cf8cf6c01517d8d5105563508b87f8aa6e89e0c9bdf2' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'AB+', 'enc:v2:de7b2249919448f29e8c3a47:31d3d2b90fc74f9a0671828d23fee748:02b811e52b01e63d3fcd13', 'enc:v2:6515a944134e7b2c82b54ac8:95a16aa00c6750899fea68e2367f4d9a:d41ee5e02991a81c', 'enc:v2:580d2c6eb662b3d50cbb40b6:d66c143a260cdb86da198e56f16faaab:7865d56f56541b', 'enc:v2:ce9ec5053559ffc155d12fb7:a7ea1006b6779f2535c055bd38672a73:c221ea299ad789' FROM DUAL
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
SELECT @sol_norte2, 'Óscar', '', 'Muñoz', 'Peña', 'Óscar Muñoz Peña', 'CC', 'enc:v2:f5dd0e9bb27d1441d28e25a8:598608f20100b96bdbeb36803b03563f:deb396e37b5fa9129f40', '8676b285ce73e377e7a26def5deeed7f3e135bc3e4defdfcddf01a823fa1657e', 'enc:v2:d5559c69309b08280c757059:bde5614ef3a0e1ca2471220797242efe:916cb9586473aa0c14ee46d40648388c77c9c10214352f8b18', 'enc:v2:33c3c6a3468fd028445e34bb:423de56c967bacb09e069d465c311eb1:d74970fa5e965d5d5b9b', '1995-07-16', 4, 'doc_0_demo0015.pdf', 'No presenta el examen médico ocupacional exigido.', @adm_norte, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '8676b285ce73e377e7a26def5deeed7f3e135bc3e4defdfcddf01a823fa1657e');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '8676b285ce73e377e7a26def5deeed7f3e135bc3e4defdfcddf01a823fa1657e' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O+', 'enc:v2:bf091d473d81fa199ac7598e:13636abf6cd6dff1c2035d59e4f36af8:b0a1af2b41c5f2c214df95', 'enc:v2:ac944a04ad239451f7871f61:e422fc12d9ceb8b4a684f10fde131e60:d83f6c572f6c695a', 'enc:v2:b9a01529dd08e3f2fa047854:1871ebafd2df898b7a4a078a01a9e6b4:14da09f0e61220', 'enc:v2:47b622c2288abc3b118b35dd:fc94a33c41781b71c13c2f0b40ceb36d:873574302c06d1' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100001, 'Técnico', 'Operario', 'Operaciones', 'Construcción', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_norte2, 'Daniela', 'Isabel', 'Hincapié', 'Ñañez', 'Daniela Isabel Hincapié Ñañez', 'CC', 'enc:v2:dd08d0600a23aced0c7d7b44:6bcb5db9450be94b8514459c12bdf3a5:edb2eedb2ed33a1a72d1', 'f5756331f8f48491fc57c9ada8841747c3d592df294b75c2839f6cd73ddf3829', 'enc:v2:e183f2058605cf1945d5d243:344c7faddbee424b1301c744ccb42950:9ae1a976d123245e8ef2136cc92c95bd5e4fc92a593e611c0b2e61cdf3b2', 'enc:v2:af8527d618b0dac1dc56744f:4c0977475d34236f7f2c3467226ad515:8a89fbdf1e905960470f', '1996-08-17', 1, 'doc_0_demo0016.pdf', NULL, NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'f5756331f8f48491fc57c9ada8841747c3d592df294b75c2839f6cd73ddf3829');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'f5756331f8f48491fc57c9ada8841747c3d592df294b75c2839f6cd73ddf3829' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'A+', 'enc:v2:079db9241fe8ffee9b05ec4c:b55cea18462f98dd5550f4a301680da2:e2c93144c6d79b9bcc2212', 'enc:v2:b805dfcd337582b1d20dd1ad:1cf447eaa42192778aa71544c87092d3:89edd3d39e2961db', 'enc:v2:9c6f6e5ca9684bd8eb65dc02:b9b9b07aea6ae37f4fe9bf7f2f81be9c:7bab3282319418', 'enc:v2:02f5636672a06db5275025c7:7b96bd3e496605189ef63323e8bdd670:5136dbaca4c9114b9b871b8e8cfe0f' FROM DUAL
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
SELECT 'Natalia Carolina Ríos', 'admin_cali1', 'admin_cali1@mayzer.test', '$2b$12$.9h0gduBbgPw69EiGQrjFO0uliYoPrbEWm1dQVjm3zxaI7JEqNZCS', 1, @sede_cali FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'admin_cali1' OR email = 'admin_cali1@mayzer.test');
SET @adm_cali := (SELECT id FROM usuario WHERE nombre_usuario = 'admin_cali1');
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Andrés Mauricio León', 'ins_cali1', 'ins_cali1@mayzer.test', '$2b$12$.9h0gduBbgPw69EiGQrjFO0uliYoPrbEWm1dQVjm3zxaI7JEqNZCS', 2, @sede_cali FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre_usuario = 'ins_cali1' OR email = 'ins_cali1@mayzer.test');
SET @usr_ins_cali1 := (SELECT id FROM usuario WHERE nombre_usuario = 'ins_cali1');
INSERT INTO instructor (usuario_id, especialidad, experiencia_anios, horas_maximas, telefono, color)
SELECT @usr_ins_cali1, 'Trabajo seguro en alturas', 5, 40, '3000001020', '#FF6719' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM instructor WHERE usuario_id = @usr_ins_cali1);
SET @ins_cali0 := (SELECT id FROM instructor WHERE usuario_id = @usr_ins_cali1);
INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
SELECT 'Viviana Alejandra Cano', 'ins_cali2', 'ins_cali2@mayzer.test', '$2b$12$.9h0gduBbgPw69EiGQrjFO0uliYoPrbEWm1dQVjm3zxaI7JEqNZCS', 2, @sede_cali FROM DUAL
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
SELECT @sol_cali0, 'Juan', 'David', 'Martínez', 'López', 'Juan David Martínez López', 'CC', 'enc:v2:3aadaf8919b45418868d6435:c9a51d79042b0d9c754d46a5085eaacc:bbbf3c95b368b3f961c4', 'f166fef5135e73037d00bdf0ac2ac00feea424e734aaac4ebabd4d932459dfca', 'enc:v2:af7ee0be6fb42c61e19ac756:cb33dcedf86ec6ebcb3a9eb2137b5354:f5e3b66f046d5e65047ab16cd870f19bf45627a74bdcddb083eb51', 'enc:v2:a821fada573b15375794fe9f:b4dbd347454afdac4e5633a7d3a34429:9852225ac0b3c9788924', '1997-09-18', 1, 'doc_0_demo0017.pdf', NULL, NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'f166fef5135e73037d00bdf0ac2ac00feea424e734aaac4ebabd4d932459dfca');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'f166fef5135e73037d00bdf0ac2ac00feea424e734aaac4ebabd4d932459dfca' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'B+', 'enc:v2:f0787bb7f4e81b27a82049f3:e61c268567ea48a962b277fc3cbc822e:91236d3fed1264033a3268', 'enc:v2:6eff1b2ca8045bdc38c62b2b:fd333513c22d4074a5cb66a4856272d3:bc4aba5d6f86297c', 'enc:v2:1e96a3265f03ebbd8677f6bd:605e27fb44d4c850a75dddc0d5a28c24:bc69c96934cb66', 'enc:v2:0e84bbb40d544762669aeb7f:d60181643382711d08f7fc138dafa8bd:937421344a7f98' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100003, 'Bachillerato', 'Operario', 'Operaciones', 'Energía', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_cali0, 'Valentina', 'María', 'Gómez', 'Ruiz', 'Valentina María Gómez Ruiz', 'CC', 'enc:v2:9140cc6dbaba23858aca0896:d205ef786e9687a3357f77d13d22214f:e81d0c0de2abe6dfa335', 'f5b0f968c53f0128d28aca0509a67833e0673517b69fb3fc8154f51caec987ed', 'enc:v2:cb1183ab7b4d6dfe93aea2f9:4492bc1939b559a7c4883bcf13b1f318:1b13873272068e2454d80fcf27f90680aea7eea41fb5a0d9d81dd778d6', 'enc:v2:6819f49e5bbc95db578ee095:548bcd56d545a48919c58d90e35e5a69:38c8a33c396f8d36476a', '1998-01-10', 2, 'doc_0_demo0018.pdf', NULL, @adm_cali, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'f5b0f968c53f0128d28aca0509a67833e0673517b69fb3fc8154f51caec987ed');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'f5b0f968c53f0128d28aca0509a67833e0673517b69fb3fc8154f51caec987ed' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O-', 'enc:v2:6df35c91646c2e35347df6f3:a7ca1a30a1e8644d71a307d4b4c66c75:1d998fab6eaabc088c51a9', 'enc:v2:23aead4094964bf93f50e44d:bc29ae9f8ba093971140a575fc525a5f:38306a35d52efd9c', 'enc:v2:fd8d2d4efec1bcc992febdc1:e60d14962731b7d652391eadee1a66b8:0710c30528673e', 'enc:v2:d64ada1327c2676b787f9afc:e200a68c0b302809890f3a8df563d718:5fe0e48b0e5e87' FROM DUAL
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
SELECT @sol_cali1, 'Andrés', '', 'Ramírez', 'Cruz', 'Andrés Ramírez Cruz', 'CC', 'enc:v2:27eb95f743c20415cf79a931:f7fd00ccf032665627ee25c8b66ed80b:0a53485fff79f5814b67', 'ef72e6866a5be8caf434933ca81e2742534dfa2d8da343c8d1a422fbbd3c13da', 'enc:v2:9d1ac55c5e9b3bc4a6e94bc3:f717dd0e863c868a6f109af0625d5882:26ebc712203fcd8b06bf430ffdadabd54c99bf50fed83481ef2b36ab', 'enc:v2:68be17d36a457658800329d9:cce5b0f07f71052cbdb24e0e11601a0d:27648a88f708e59e8f87', '1999-02-11', 3, 'doc_0_demo0019.pdf', NULL, @adm_cali, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'ef72e6866a5be8caf434933ca81e2742534dfa2d8da343c8d1a422fbbd3c13da');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'ef72e6866a5be8caf434933ca81e2742534dfa2d8da343c8d1a422fbbd3c13da' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'AB+', 'enc:v2:f63ce44e5b00060d2f73bc5f:41b41eda6c3870b94ae8864f7af5568a:61ce31c92a305124069fed', 'enc:v2:ef0992b28618ab1b340574ce:b0b68364004fc9d6f3bdb9dcd8aba10e:95bfa2dc1af30ca2', 'enc:v2:6b1acd4e06fea8dbdb171545:f8e8636a6713475e8569dd2d675942fd:a1e227663b48ac', 'enc:v2:3331e8b4702dfa9174aed167:b8046631866001113d8159339a242a37:cd6af2fc457b4f' FROM DUAL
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
SELECT @sol_cali1, 'Camila', 'Alejandra', 'Pérez', 'Moreno', 'Camila Alejandra Pérez Moreno', 'CC', 'enc:v2:172427ec0e1329b76b3b6c95:05a027fdf6eb9e6c6a262b22d186aaa9:de1b1d2babbb16dc1c8c', 'f5daa7b1842b517f6cb6f9e9096a76a1059e653cd8d0d0dff8a773244bb4daf6', 'enc:v2:d7083eba3c0a455562a58ec8:3ccfa041b4da4aa7b18d83bfad9f029f:2d7d3819660d18afe2604643d1939502de0749e55f6e5fb664a2', 'enc:v2:ce0c9be588eb47f95d739d72:4dcba7f37d475876cf791f0a5b196de2:3bd7dad18b267a1870cf', '2000-03-12', 3, 'doc_0_demo0020.pdf', NULL, @adm_cali, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = 'f5daa7b1842b517f6cb6f9e9096a76a1059e653cd8d0d0dff8a773244bb4daf6');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = 'f5daa7b1842b517f6cb6f9e9096a76a1059e653cd8d0d0dff8a773244bb4daf6' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O+', 'enc:v2:99f074ef016e4be933fe3b08:24b8fff704cc34661d612485324c00ff:9e079f1232ddc3b82e94ae', 'enc:v2:ffb10c09dd39fe570844902b:a55a7db7edf0d2e0b084b2b5121c657a:e0281d13aa71cec7', 'enc:v2:1fbd7f3828afc69e3ebb135c:fd16aedf15d02f6913c9a0cceaa3b7b9:aab30b904cd8e4', 'enc:v2:ee1d566945935d5870fc1ea8:efce84f0690d53b77ede1f9f859ea1cd:c12ef68be37928f01ebbeffd7df762' FROM DUAL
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
SELECT @sol_cali2, 'Sebastián', '', 'Torres', 'Vargas', 'Sebastián Torres Vargas', 'CC', 'enc:v2:9cdbd6b2640378af1f1db3bd:94a84619a603cb791ae1e7a4166bb2ea:5e5d892cd1a504c7b085', '8f95a2e92339d9f495f0c9a03dc866f53d75850e3f455d264d03755698bd67cc', 'enc:v2:832ecee59cf2acfd4ee04c3f:07989f9672beba08d99469d2a1b2e5bd:11368727bf6380ccfae1f884e33c55c896102831c788c99af265148d4bdd', 'enc:v2:63ef03a37181fdbd78cddb0c:dca37d4ef8c94ea123c5048eb843379c:f2fb566a88929e18f699', '2001-04-13', 3, 'doc_0_demo0021.pdf', NULL, @adm_cali, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '8f95a2e92339d9f495f0c9a03dc866f53d75850e3f455d264d03755698bd67cc');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '8f95a2e92339d9f495f0c9a03dc866f53d75850e3f455d264d03755698bd67cc' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'A+', 'enc:v2:65327e3167333e5f7adcabda:e23be308c605cf88ee05e9d0636aa137:3d67792f31aa5965fef747', 'enc:v2:a4160fea614d55552b472e5b:479deb342b64eca202e741c419ae3e2c:2cc0c7c9588f0caf', 'enc:v2:e42cb2ec07da373bc297c2f9:a93519f1da115f13190f88c920628813:4bfe5d737d0f34', 'enc:v2:2ebb82f0893c270e08df57ac:1279ad9a88943db59f724cfd1bd4782b:746be3bb8563ff' FROM DUAL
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
SELECT @sol_cali2, 'Natalia', 'Sofía', 'Castro', 'Díaz', 'Natalia Sofía Castro Díaz', 'CC', 'enc:v2:16be63fd9e529cc52721af23:71238b3a8d5aad7f81a1740191a72b07:b413782bcc09316d12b1', '9715a2c9eeaff2b917eaee22288330d510f934ef975c6386eb69201b66682ca4', 'enc:v2:82568869465da74cd5dbc879:25517881e3712ac8579f5b9929106bb3:4c83a654b6a65fb0bd3012418d7ca56f887619ff65b1e6bc7151e116', 'enc:v2:1234297c8a8a65f8c24090b8:cac6c64c0f6357a1fbce65d3e6d3468e:71bc5b6cdbb741a8b982', '2002-05-14', 3, 'doc_0_demo0022.pdf', NULL, @adm_cali, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '9715a2c9eeaff2b917eaee22288330d510f934ef975c6386eb69201b66682ca4');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '9715a2c9eeaff2b917eaee22288330d510f934ef975c6386eb69201b66682ca4' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'B+', 'enc:v2:c1e55f3515f7e3aceeea66f7:04747ca213946296155da79e08649386:ebc3c09c9375a11fec4cb4', 'enc:v2:3db898f5cbb85f9914ac12b4:cbc48bbccfe5840e1ab9596b78ee8bcc:75991b241bf363e6', 'enc:v2:d677d4c040e94170bc6aab83:eb42ec76d9599d900a22427d4e490346:5c54c1643774a7', 'enc:v2:b651d9ff74632dec5cf505ce:7c494e37dc64ff45933db321cb950ae9:9de0f3c76fde66' FROM DUAL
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
SELECT @sol_cali2, 'Óscar', '', 'Muñoz', 'Peña', 'Óscar Muñoz Peña', 'CC', 'enc:v2:58f6037fcdd67be61b109315:5f1a622d8f46e5f590e7f17be14b1751:1fe015bcdb98c84b4fce', '4fd8b1e8ce25abd405c5306061ae34179cc1c7feede1313c2e2556f18127eb49', 'enc:v2:41ca049488cd57041bb64012:f01e1ee04e38b0ab1c1ba4922fb1fbfe:1b2a19b3b83cfab9fde8aa0f921c75cb445abe4fab86ce78de', 'enc:v2:31cf15bff1885bb65187851b:284c536d11e824a8230d618fdd5b64f6:6972462d126494ec7e6c', '2003-06-15', 4, 'doc_0_demo0023.pdf', 'No presenta el examen médico ocupacional exigido.', @adm_cali, NOW() FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '4fd8b1e8ce25abd405c5306061ae34179cc1c7feede1313c2e2556f18127eb49');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '4fd8b1e8ce25abd405c5306061ae34179cc1c7feede1313c2e2556f18127eb49' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'O-', 'enc:v2:39707f4cc240ca5d01905f30:0e0c3763fd005651a8f6dea020dfc8f1:0396efc052c6c1d3e6436c', 'enc:v2:54810fe99a1382dfd3ec65e6:044490f75c0ffab89ec9354561e0326c:8adb6009e5096f84', 'enc:v2:812a3b9e28d8baa719d3a525:c40e6507d8bb21cd7ed1fcb2553bf499:c9b3f8554c5416', 'enc:v2:e89c391054306eccd8a0ec80:fe0840cdce8846874651a40713009840:992c0f1cdfa77f' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_medico WHERE aspirante_id = @asp);
INSERT INTO aspirante_contacto_emergencia (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
SELECT @asp, 'Contacto de emergencia', '3007654321', NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_contacto_emergencia WHERE aspirante_id = @asp);
INSERT INTO aspirante_laboral (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
SELECT @asp, @emp_900100002, 'Bachillerato', 'Operario', 'Operaciones', 'Energía', 'Contrato laboral' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante_laboral WHERE aspirante_id = @asp);
INSERT INTO aspirante (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf, motivo_rechazo, decision_por, decision_en)
SELECT @sol_cali2, 'Daniela', 'Isabel', 'Hincapié', 'Ñañez', 'Daniela Isabel Hincapié Ñañez', 'CC', 'enc:v2:aee38ad5c38ffd55fec2d909:0aacfadcfe145c5052bdf81c3e0f714f:fd25c9ccfd0d0f3fe5b1', '77594416e54b2cf201d7d15e601fddc9d10457e2b8a7549ccf5a9565f01776e8', 'enc:v2:1b2ddfd22c017a8a276260a3:8e62d6a42d1cb43b47fb5561ceb739c7:3d04dfeb44324e628dca0846907f9af8d47d90ef777ef290a12dc244be3f', 'enc:v2:39b23afe44afd78952a6c329:6c9721441605cf773cb7f35aaa9951a4:4a525dcb0f2be6a82f60', '2004-07-16', 1, 'doc_0_demo0024.pdf', NULL, NULL, NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM aspirante WHERE numero_documento_hash = '77594416e54b2cf201d7d15e601fddc9d10457e2b8a7549ccf5a9565f01776e8');
SET @asp := (SELECT id FROM aspirante WHERE numero_documento_hash = '77594416e54b2cf201d7d15e601fddc9d10457e2b8a7549ccf5a9565f01776e8' LIMIT 1);
INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
SELECT @asp, 'AB+', 'enc:v2:49bcea51582c6d7f005b40d7:387585ac90171f7171cf83f6cbb7a287:21aadbdf68a7ae9e3cbc0f', 'enc:v2:5d04a08223f905798e64bd9c:f49e6bc957b9e310774488cc324ccaad:ed119e6baa709b83', 'enc:v2:c2979cdd6534a9abb5288f39:83ebe456b11eece86f1ab1a083779ea9:62e7784dabb583', 'enc:v2:305b3cf0130600144fd23ad3:2fbf072547c033038ba02b44b168ba2b:50e1e1221f05b639d69c36fb17c4c8' FROM DUAL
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

