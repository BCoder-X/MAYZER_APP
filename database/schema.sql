-- ════════════════════════════════════════════════════════════════════════════
-- MAYZER · schema.sql — definición COMPLETA y DEFINITIVA de la base de datos
-- Motor: MySQL 8.0+ (probado en la ruta 8.4 LTS / MariaDB 10.6+) · utf8mb4
--
-- · Es el estado final del esquema, no una secuencia de cambios. No hay migraciones.
-- · NO ES DESTRUCTIVO: usa CREATE ... IF NOT EXISTS y no hace DROP DATABASE.
--   Sobre una base ya creada no modifica tablas existentes (ver database/README.md
--   para actualizar instalaciones previas sin perder datos).
-- · Los catálogos (roles, estados, tipos de correo) y los datos de demostración
--   están en seed.sql, que debe ejecutarse DESPUÉS de este archivo.
--
-- Uso:  mysql -u root -p < database/schema.sql
--       mysql -u root -p mayzer_db < database/seed.sql
-- ════════════════════════════════════════════════════════════════════════════

SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS mayzer_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE mayzer_db;

-- ── Tablas de catálogo (sin FKs entre sí) ────────────────────────────────

-- Países disponibles. `ciudad.pais` guarda el nombre y lo referencia (renombrar un país se
-- propaga a sus ciudades; no se puede borrar un país que aún tiene ciudades).
CREATE TABLE IF NOT EXISTS pais (
  id     INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  UNIQUE KEY uq_pais_nombre (nombre)
) ENGINE=InnoDB COMMENT='Catálogo de países (gestionado por el SUPERVISOR)';

CREATE TABLE IF NOT EXISTS ciudad (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre       VARCHAR(100) NOT NULL,
  departamento VARCHAR(100) NOT NULL,
  pais         VARCHAR(100) NOT NULL DEFAULT 'Colombia',
  UNIQUE KEY uq_ciudad (nombre, departamento, pais),
  CONSTRAINT fk_ciudad_pais FOREIGN KEY (pais) REFERENCES pais(nombre) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB COMMENT='Catálogo de ciudades; cada una pertenece a un país';

CREATE TABLE IF NOT EXISTS rol (
  id     TINYINT UNSIGNED PRIMARY KEY,
  nombre VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB COMMENT='Roles de usuario del sistema';

CREATE TABLE IF NOT EXISTS solicitud_estado (
  id     TINYINT UNSIGNED PRIMARY KEY,
  nombre VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB COMMENT='Estados del ciclo de vida de una solicitud';

CREATE TABLE IF NOT EXISTS aspirante_estado (
  id     TINYINT UNSIGNED PRIMARY KEY,
  nombre VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB COMMENT='Estados del proceso de un aspirante';

CREATE TABLE IF NOT EXISTS grupo_estado (
  id     TINYINT UNSIGNED PRIMARY KEY,
  nombre VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB COMMENT='Estados del ciclo de vida de un grupo de formación';

CREATE TABLE IF NOT EXISTS inscripcion_estado (
  id     TINYINT UNSIGNED PRIMARY KEY,
  nombre VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB COMMENT='Estados de una inscripción aspirante↔grupo';

CREATE TABLE IF NOT EXISTS correo_tipo (
  id     TINYINT UNSIGNED PRIMARY KEY,
  nombre VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB COMMENT='Tipos de correo electrónico gestionados por el sistema (ver CAT.correoTipo en config/db.js)';

-- (los valores de los catálogos se cargan en seed.sql)

-- ── Usuarios y autenticación ─────────────────────────────────────────────

-- ─────────────────────────────────────────────
-- PLAN (catálogo comercial editable · 2.1)
-- ─────────────────────────────────────────────
-- Planes B2C (Profesional) y B2B (Institucional, Empresarial… y PAQUETES PERSONALIZADOS con cualquier número
-- de cuentas). El SUPERVISOR edita nombre, precio de referencia, características y límites desde el panel; la
-- web pública lee esta tabla, así que los cambios se ven al instante sin redesplegar. `codigo` es la clave
-- estable que usa `compania.plan` y no se modifica. NO hay cobro automático: el precio es de referencia.
CREATE TABLE IF NOT EXISTS plan (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  codigo           VARCHAR(40)  NOT NULL,
  nombre           VARCHAR(80)  NOT NULL,
  segmento         ENUM('B2C','B2B') NOT NULL DEFAULT 'B2B',
  precio_mensual   INT UNSIGNED NOT NULL COMMENT 'COP por mes, valor de referencia',
  cuentas          SMALLINT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'Cuentas institucionales (sedes) que incluye',
  max_instructores SMALLINT UNSIGNED NULL COMMENT 'NULL = sin tope numérico (uso razonable)',
  max_cursos       SMALLINT UNSIGNED NULL COMMENT 'Cursos ACTIVOS por cuenta; NULL = sin tope numérico',
  descripcion      VARCHAR(200) NULL,
  caracteristicas  TEXT NULL COMMENT 'Lista JSON de textos (una característica por elemento)',
  destacado        BOOLEAN NOT NULL DEFAULT FALSE,
  activo           BOOLEAN NOT NULL DEFAULT TRUE COMMENT 'FALSE = oculto en la web y no asignable a compañías nuevas',
  predeterminado   BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'Sembrado por MAYZER (no se elimina); FALSE = paquete personalizado',
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_plan_codigo (codigo),
  CONSTRAINT chk_plan_cuentas CHECK (cuentas >= 1),
  INDEX idx_plan_segmento_cuentas (segmento, cuentas)
) ENGINE=InnoDB COMMENT='Planes comerciales y paquetes (precios de referencia, límites y características editables)';

-- ─────────────────────────────────────────────
-- COMPAÑÍA (modelo comercial 2.x · B2C + B2B)
-- ─────────────────────────────────────────────
-- Cliente que contrata MAYZER. Una compañía agrupa una o varias CUENTAS INSTITUCIONALES, y cada
-- cuenta institucional ES una `sede` (la sede ya era el ámbito de aislamiento de usuarios, cursos,
-- lugares, solicitudes y grupos). NO es `empresa`: esa tabla sigue siendo la entidad externa que
-- solicita un curso.
--  · tipo PROFESIONAL (B2C): una única cuenta, plan PROFESIONAL (límites de instructores y cursos).
--  · tipo EMPRESARIAL (B2B): cualquier plan B2B del catálogo `plan` (Institucional 1, Empresarial 5, Plus 10,
--    Corporativo 20 o un paquete personalizado). Límites y precios de referencia: tabla `plan`.
-- No hay cobro automático: el plan es el registro comercial de lo contratado.
CREATE TABLE IF NOT EXISTS compania (
  id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre              VARCHAR(150) NOT NULL,
  tipo                ENUM('PROFESIONAL','EMPRESARIAL') NOT NULL DEFAULT 'EMPRESARIAL',
  plan                VARCHAR(40) NOT NULL DEFAULT 'INSTITUCIONAL' COMMENT 'plan.codigo (catálogo editable)',
  cuentas_contratadas SMALLINT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'Cuentas institucionales (sedes) que el plan permite vincular',
  activo              BOOLEAN NOT NULL DEFAULT TRUE,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_compania_tipo_plan CHECK (
    (tipo = 'PROFESIONAL' AND plan = 'PROFESIONAL' AND cuentas_contratadas = 1)
    OR (tipo = 'EMPRESARIAL' AND plan <> 'PROFESIONAL' AND cuentas_contratadas >= 1)),
  CONSTRAINT fk_compania_plan FOREIGN KEY (plan) REFERENCES plan(codigo),
  INDEX idx_compania_nombre (nombre),
  INDEX idx_compania_tipo_activo (tipo, activo)
) ENGINE=InnoDB COMMENT='Clientes de MAYZER (B2C profesional o B2B empresarial); agrupa cuentas institucionales (sedes)';

-- ─────────────────────────────────────────────
-- SEDE (multisede)
-- ─────────────────────────────────────────────
-- Una ciudad puede tener varias sedes. La sede es el ámbito de aislamiento de
-- usuarios, cursos, lugares, solicitudes y grupos. NO es una empresa: `empresa`
-- sigue siendo la entidad externa que solicita el servicio.
CREATE TABLE IF NOT EXISTS sede (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  compania_id INT UNSIGNED NOT NULL COMMENT 'Compañía contratante; la sede es una de sus cuentas institucionales',
  ciudad_id  INT UNSIGNED NOT NULL,
  nombre     VARCHAR(150) NOT NULL,
  direccion  VARCHAR(200) NULL,
  telefono   VARCHAR(30)  NULL,
  email      VARCHAR(150) NULL,
  activo     BOOLEAN NOT NULL DEFAULT TRUE COMMENT 'Se sincroniza con el estado del administrador de la sede',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (ciudad_id) REFERENCES ciudad(id),
  CONSTRAINT fk_sede_compania FOREIGN KEY (compania_id) REFERENCES compania(id),
  UNIQUE KEY uq_sede_ciudad_nombre (ciudad_id, nombre),
  INDEX idx_sede_ciudad_activo (ciudad_id, activo),
  INDEX idx_sede_compania (compania_id)
) ENGINE=InnoDB COMMENT='Sedes donde opera MAYZER; cada sede pertenece a una ciudad';

CREATE TABLE IF NOT EXISTS usuario (
  id                BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre_completo   VARCHAR(150) NOT NULL,
  nombre_usuario    VARCHAR(100) NOT NULL UNIQUE,
  email             VARCHAR(150) NOT NULL UNIQUE,
  contrasena_hash   VARCHAR(255) NOT NULL,
  rol_id            TINYINT UNSIGNED NOT NULL,
  sede_id           INT UNSIGNED NULL COMMENT 'NULL para SUPERVISOR (alcance global) y GERENTE (alcance de compañía)',
  compania_id       INT UNSIGNED NULL COMMENT 'Solo para GERENTE (rol 4): compañía que supervisa. NULL en los demás roles',
  activo            BOOLEAN NOT NULL DEFAULT TRUE,
  ultimo_login      DATETIME NULL,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  -- Un administrador (rol 1) por sede: la columna vale sede_id solo para ADMIN y es UNIQUE.
  admin_sede_id     INT UNSIGNED GENERATED ALWAYS AS (CASE WHEN rol_id = 1 THEN sede_id END) STORED,
  UNIQUE KEY uq_usuario_admin_sede (admin_sede_id),
  -- Un gerente empresarial (rol 4) por compañía.
  gerente_compania_id INT UNSIGNED GENERATED ALWAYS AS (CASE WHEN rol_id = 4 THEN compania_id END) STORED,
  UNIQUE KEY uq_usuario_gerente_compania (gerente_compania_id),
  FOREIGN KEY (rol_id)  REFERENCES rol(id),
  FOREIGN KEY (sede_id) REFERENCES sede(id),
  CONSTRAINT fk_usuario_compania FOREIGN KEY (compania_id) REFERENCES compania(id),
  -- ADMIN/INSTRUCTOR: sede obligatoria. SUPERVISOR (3) y GERENTE (4): sin sede. GERENTE: compañía obligatoria.
  CONSTRAINT chk_usuario_sede CHECK (sede_id IS NOT NULL OR rol_id IN (3, 4)),
  CONSTRAINT chk_usuario_gerente CHECK ((rol_id = 4 AND compania_id IS NOT NULL AND sede_id IS NULL) OR (rol_id <> 4 AND compania_id IS NULL)),
  INDEX idx_usuario_rol (rol_id),
  INDEX idx_usuario_sede_rol (sede_id, rol_id)
) ENGINE=InnoDB COMMENT='Cuentas de acceso al panel de administración';

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  usuario_id  BIGINT UNSIGNED NOT NULL,
  token_hash  CHAR(64) NOT NULL UNIQUE,
  expira_en   DATETIME NOT NULL,
  revocado    BOOLEAN NOT NULL DEFAULT FALSE,
  ip_origen   VARCHAR(45),
  user_agent  TEXT,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE CASCADE,
  INDEX idx_refresh_usuario (usuario_id),
  INDEX idx_refresh_expira  (expira_en)
) ENGINE=InnoDB COMMENT='Tokens de refresco JWT para sesiones persistentes';

-- ── Infraestructura ───────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS lugar (
  id        BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre    VARCHAR(200) NOT NULL,
  direccion VARCHAR(200),
  capacidad INT,
  activo    BOOLEAN NOT NULL DEFAULT TRUE,
  sede_id   INT UNSIGNED NOT NULL,
  FOREIGN KEY (sede_id) REFERENCES sede(id),
  UNIQUE KEY uq_lugar_id_sede (id, sede_id),
  INDEX idx_lugar_sede_activo (sede_id, activo)
) ENGINE=InnoDB COMMENT='Aulas, laboratorios y espacios físicos de formación';

-- ── Entidades de negocio core ─────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS empresa (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre          VARCHAR(150) NOT NULL,
  nit             VARCHAR(50)  NOT NULL UNIQUE,
  direccion       VARCHAR(200),
  telefono        VARCHAR(50),
  tipo_entidad    ENUM('empresa','institucion','persona') NOT NULL DEFAULT 'empresa',
  email           VARCHAR(150) NOT NULL,
  nombre_contacto VARCHAR(100),
  cargo_contacto  VARCHAR(100),
  ciudad_id       INT UNSIGNED NOT NULL,
  activo          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at      TIMESTAMP NULL,
  FOREIGN KEY (ciudad_id) REFERENCES ciudad(id),
  INDEX idx_empresa_nombre  (nombre),
  INDEX idx_empresa_ciudad  (ciudad_id),
  INDEX idx_empresa_deleted (deleted_at)
) ENGINE=InnoDB COMMENT='Empresas, instituciones y personas independientes que solicitan formación';

CREATE TABLE IF NOT EXISTS instructor (
  id                BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  usuario_id        BIGINT UNSIGNED NOT NULL UNIQUE,
  especialidad      VARCHAR(150),
  experiencia_anios INT  NOT NULL DEFAULT 0,
  horas_maximas     INT  NOT NULL DEFAULT 40,
  telefono          VARCHAR(50),
  color             VARCHAR(20) NULL DEFAULT NULL,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at        TIMESTAMP NULL COMMENT 'Fuente única del estado: NULL = vigente. Junto con usuario.activo (bloqueo de login) lo gestiona el botón Desactivar',
  FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='Perfil extendido de instructores vinculados a usuario';

CREATE TABLE IF NOT EXISTS curso (
  id                         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre                     VARCHAR(150) NOT NULL,
  descripcion                TEXT,
  requerimientos_inscripcion TEXT,
  intensidad_horaria         INT  NOT NULL,
  certificable               BOOLEAN NOT NULL DEFAULT TRUE,
  activo                     BOOLEAN NOT NULL DEFAULT TRUE,
  sede_id                    INT UNSIGNED NOT NULL,
  created_by                 BIGINT UNSIGNED NOT NULL,
  created_at                 TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at                 TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at                 TIMESTAMP NULL,
  FOREIGN KEY (created_by) REFERENCES usuario(id),
  FOREIGN KEY (sede_id)    REFERENCES sede(id),
  UNIQUE KEY uq_curso_id_sede (id, sede_id),
  INDEX idx_curso_sede_activo (sede_id, activo, deleted_at),
  INDEX idx_curso_activo     (activo, deleted_at),
  INDEX idx_curso_created_by (created_by)
) ENGINE=InnoDB COMMENT='Catálogo de cursos de formación complementaria';

-- ── Solicitudes y aspirantes ──────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS solicitud (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  empresa_id      BIGINT UNSIGNED      NOT NULL,
  curso_id        BIGINT UNSIGNED      NOT NULL,
  sede_id         INT UNSIGNED         NOT NULL,
  num_aspirantes  INT                  NOT NULL,
  observaciones   TEXT,
  estado_id       TINYINT UNSIGNED     NOT NULL,
  motivo_rechazo  TEXT NULL,
  revisado_por    BIGINT UNSIGNED NULL,
  revisado_en     DATETIME NULL,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at      TIMESTAMP NULL,
  FOREIGN KEY (empresa_id)  REFERENCES empresa(id),
  FOREIGN KEY (sede_id)     REFERENCES sede(id),
  CONSTRAINT fk_solicitud_curso_sede FOREIGN KEY (curso_id, sede_id) REFERENCES curso(id, sede_id),
  FOREIGN KEY (estado_id)   REFERENCES solicitud_estado(id),
  FOREIGN KEY (revisado_por) REFERENCES usuario(id),
  INDEX idx_solicitud_estado          (estado_id),
  INDEX idx_solicitud_empresa         (empresa_id),
  INDEX idx_solicitud_curso_sede      (curso_id, sede_id),  -- respalda la FK compuesta fk_solicitud_curso_sede
  INDEX idx_solicitud_created         (created_at),
  INDEX idx_solicitud_deleted_created (deleted_at, created_at),
  INDEX idx_solicitud_sede_created    (sede_id, deleted_at, created_at)
) ENGINE=InnoDB COMMENT='Solicitudes de formación enviadas por empresas/personas';

CREATE TABLE IF NOT EXISTS aspirante (
  id               BIGINT UNSIGNED  AUTO_INCREMENT PRIMARY KEY,
  solicitud_id     BIGINT UNSIGNED  NOT NULL,
  nombre1          VARCHAR(100)     NOT NULL,
  nombre2          VARCHAR(100)     NOT NULL DEFAULT '',
  apellido1        VARCHAR(100)     NOT NULL,
  apellido2        VARCHAR(100)     NOT NULL DEFAULT '',
  nombre_completo  VARCHAR(150)     NOT NULL,
  tipo_documento   VARCHAR(10)      NOT NULL DEFAULT 'CC',
  numero_documento VARBINARY(512)   NOT NULL COMMENT 'Cifrado (formato v2 AES-256-GCM; ver crypto.utils.js)',
  numero_documento_hash CHAR(64)    NULL, -- HMAC-SHA256 determinístico, solo para búsqueda exacta de CC
  email            VARBINARY(512)   NOT NULL COMMENT 'Cifrado',
  telefono         VARBINARY(512)   NOT NULL COMMENT 'Cifrado',
  fecha_nacimiento DATE             NOT NULL,
  estado_id        TINYINT UNSIGNED NOT NULL,
  documento_pdf    VARCHAR(255)     NOT NULL,
  motivo_rechazo   TEXT NULL,
  decision_por     BIGINT UNSIGNED NULL,
  decision_en      DATETIME NULL,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  -- RESTRICT (no CASCADE): una solicitud con aspirantes no se puede borrar de golpe; se archiva con deleted_at.
  FOREIGN KEY (solicitud_id) REFERENCES solicitud(id),
  FOREIGN KEY (estado_id)    REFERENCES aspirante_estado(id),
  FOREIGN KEY (decision_por) REFERENCES usuario(id),
  INDEX idx_aspirante_created         (created_at),
  INDEX idx_aspirante_estado_created  (estado_id, created_at),
  INDEX idx_aspirante_sol_estado      (solicitud_id, estado_id),  -- verUno + joins por solicitud
  INDEX idx_aspirante_doc_hash        (numero_documento_hash)     -- búsqueda exacta de CC sin descifrar
) ENGINE=InnoDB COMMENT='Personas que aplican a un curso a través de una solicitud';

CREATE TABLE IF NOT EXISTS aspirante_medico (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  aspirante_id BIGINT UNSIGNED NOT NULL UNIQUE,
  tipo_sangre  VARCHAR(5),
  eps          VARBINARY(512),
  arl          VARBINARY(512),
  antecedentes VARBINARY(2048),
  medicamentos VARBINARY(2048),
  FOREIGN KEY (aspirante_id) REFERENCES aspirante(id) ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='Información médica cifrada del aspirante';

CREATE TABLE IF NOT EXISTS aspirante_contacto_emergencia (
  id                   BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  aspirante_id         BIGINT UNSIGNED NOT NULL,
  nombre               VARCHAR(150)    NOT NULL,
  telefono             VARCHAR(50)     NOT NULL,
  telefono_emergencia2 VARCHAR(50),
  telefono_emergencia3 VARCHAR(50),
  FOREIGN KEY (aspirante_id) REFERENCES aspirante(id) ON DELETE CASCADE,
  INDEX idx_contacto_aspirante (aspirante_id)
) ENGINE=InnoDB ROW_FORMAT=DYNAMIC COMMENT='Contactos de emergencia del aspirante';

CREATE TABLE IF NOT EXISTS aspirante_laboral (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  aspirante_id     BIGINT UNSIGNED NOT NULL UNIQUE,
  empresa_id       BIGINT UNSIGNED NULL,
  nivel_academico  VARCHAR(50)  NOT NULL,
  cargo            VARCHAR(150),
  area_trabajo     VARCHAR(100),
  sector           VARCHAR(100),
  vinculacion      VARCHAR(50),
  FOREIGN KEY (aspirante_id) REFERENCES aspirante(id) ON DELETE CASCADE,
  FOREIGN KEY (empresa_id)   REFERENCES empresa(id),
  INDEX idx_laboral_empresa (empresa_id)
) ENGINE=InnoDB ROW_FORMAT=DYNAMIC COMMENT='Información laboral y académica del aspirante';

-- ── Grupos de formación y eventos ─────────────────────────────────────────

CREATE TABLE IF NOT EXISTS grupo (
  id            BIGINT UNSIGNED  AUTO_INCREMENT PRIMARY KEY,
  codigo        SMALLINT UNSIGNED NOT NULL,
  nombre        VARCHAR(200)     NOT NULL,
  sede_id       INT UNSIGNED     NOT NULL,
  curso_id      BIGINT UNSIGNED  NOT NULL,
  instructor_id BIGINT UNSIGNED  NOT NULL,
  lugar_id      BIGINT UNSIGNED,
  cupo_maximo   INT              NOT NULL DEFAULT 30,
  estado_id     TINYINT UNSIGNED NOT NULL,
  fecha_inicio  DATE             NOT NULL,
  fecha_fin     DATE             NOT NULL,
  observaciones TEXT,
  created_by    BIGINT UNSIGNED  NOT NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at    TIMESTAMP NULL,
  FOREIGN KEY (sede_id)       REFERENCES sede(id),
  CONSTRAINT fk_grupo_curso_sede FOREIGN KEY (curso_id, sede_id) REFERENCES curso(id, sede_id),
  CONSTRAINT fk_grupo_lugar_sede FOREIGN KEY (lugar_id, sede_id) REFERENCES lugar(id, sede_id),
  FOREIGN KEY (instructor_id) REFERENCES instructor(id),
  FOREIGN KEY (estado_id)     REFERENCES grupo_estado(id),
  FOREIGN KEY (created_by)    REFERENCES usuario(id),
  CONSTRAINT chk_grupo_fechas CHECK (fecha_fin >= fecha_inicio),
  INDEX idx_grupo_curso_sede    (curso_id, sede_id),  -- respalda fk_grupo_curso_sede
  INDEX idx_grupo_lugar_sede    (lugar_id, sede_id),  -- respalda fk_grupo_lugar_sede
  INDEX idx_grupo_instructor    (instructor_id),
  INDEX idx_grupo_estado        (estado_id),
  INDEX idx_grupo_fecha_inicio  (fecha_inicio),
  INDEX idx_grupo_deleted_fecha (deleted_at, fecha_inicio),
  INDEX idx_grupo_sede_estado   (sede_id, estado_id),
  INDEX idx_grupo_sede_fecha    (sede_id, deleted_at, fecha_inicio)
) ENGINE=InnoDB COMMENT='Grupos de formación con instructor y cupo asignado';

CREATE TABLE IF NOT EXISTS instructor_grupo_historial (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  instructor_id    BIGINT UNSIGNED NOT NULL,
  grupo_id         BIGINT UNSIGNED NOT NULL,
  fecha_asignacion DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  asignado_por     BIGINT UNSIGNED NULL,
  nota             TEXT NULL,
  -- Trazabilidad: RESTRICT (no CASCADE) para que borrar un instructor o un grupo no elimine su historial.
  FOREIGN KEY (instructor_id) REFERENCES instructor(id),
  FOREIGN KEY (grupo_id)      REFERENCES grupo(id),
  FOREIGN KEY (asignado_por)  REFERENCES usuario(id)    ON DELETE SET NULL,
  UNIQUE KEY uq_inst_grupo (instructor_id, grupo_id),   -- también respalda la FK de instructor_id
  INDEX idx_hist_grupo      (grupo_id),
  INDEX idx_hist_fecha      (fecha_asignacion)
) ENGINE=InnoDB COMMENT='Trazabilidad de asignaciones instructor↔grupo';

CREATE TABLE IF NOT EXISTS inscripcion (
  id           BIGINT UNSIGNED  AUTO_INCREMENT PRIMARY KEY,
  aspirante_id BIGINT UNSIGNED  NOT NULL,
  grupo_id     BIGINT UNSIGNED  NOT NULL,
  estado_id    TINYINT UNSIGNED NOT NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_aspirante_grupo (aspirante_id, grupo_id),
  -- RESTRICT (no CASCADE): el historial de inscripciones no se pierde al borrar un aspirante o un grupo.
  FOREIGN KEY (aspirante_id) REFERENCES aspirante(id),
  FOREIGN KEY (grupo_id)     REFERENCES grupo(id),
  FOREIGN KEY (estado_id)    REFERENCES inscripcion_estado(id),
  INDEX idx_inscripcion_estado        (estado_id),
  INDEX idx_inscripcion_grupo_estado  (grupo_id, estado_id)  -- COUNT por estado dentro de grupo
) ENGINE=InnoDB COMMENT='Relación aspirante inscrito en un grupo';

CREATE TABLE IF NOT EXISTS evento (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  grupo_id     BIGINT UNSIGNED NOT NULL,
  titulo       VARCHAR(200)    NOT NULL,
  fecha_inicio DATE            NOT NULL,
  fecha_fin    DATE            NOT NULL,
  hora_inicio  TIME            NOT NULL,
  hora_fin     TIME            NOT NULL,
  lugar_id     BIGINT UNSIGNED,
  observaciones TEXT,
  created_by   BIGINT UNSIGNED NOT NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (grupo_id)   REFERENCES grupo(id),   -- RESTRICT: un grupo con eventos no se borra de golpe
  FOREIGN KEY (lugar_id)   REFERENCES lugar(id),
  FOREIGN KEY (created_by) REFERENCES usuario(id),
  CONSTRAINT chk_evento_fechas CHECK (fecha_fin >= fecha_inicio),
  CONSTRAINT chk_evento_horas  CHECK (hora_fin  > hora_inicio),
  INDEX idx_evento_fecha_inicio       (fecha_inicio),
  INDEX idx_evento_grupo_fecha        (grupo_id, fecha_inicio)  -- primer evento del grupo (ORDER BY id/fecha)
) ENGINE=InnoDB COMMENT='Clases y sesiones programadas dentro de un grupo';


-- ── Trazabilidad y comunicaciones ─────────────────────────────────────────

CREATE TABLE IF NOT EXISTS correo_log (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  aspirante_id BIGINT UNSIGNED NULL,
  empresa_id   BIGINT UNSIGNED NULL,
  grupo_id     BIGINT UNSIGNED NULL COMMENT 'Grupo del evento (p. ej. finalización de curso); NULL en correos sin grupo',
  enviado_por  BIGINT UNSIGNED NULL,
  tipo_id      TINYINT UNSIGNED NOT NULL,
  destinatario VARCHAR(200)     NOT NULL COMMENT 'Correo ENMASCARADO (m***@dominio.com): el real solo vive cifrado en aspirante.email',
  asunto       VARCHAR(300)     NOT NULL,
  cuerpo       TEXT             NOT NULL COMMENT 'Resumen del envío ([TIPO] asunto); no se guarda el cuerpo del mensaje',
  estado       VARCHAR(20)      NOT NULL COMMENT 'PENDIENTE | ENVIADO | ERROR | OMITIDO (destinatario sin correo válido)',
  intentos     TINYINT UNSIGNED NOT NULL DEFAULT 1,
  error_msg    TEXT NULL COMMENT 'Error SMTP con las direcciones enmascaradas',
  enviado_en   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (aspirante_id) REFERENCES aspirante(id) ON DELETE SET NULL,
  FOREIGN KEY (empresa_id)   REFERENCES empresa(id)   ON DELETE SET NULL,
  FOREIGN KEY (grupo_id)     REFERENCES grupo(id)     ON DELETE SET NULL,
  FOREIGN KEY (enviado_por)  REFERENCES usuario(id)   ON DELETE SET NULL,
  FOREIGN KEY (tipo_id)      REFERENCES correo_tipo(id),
  -- Un mismo evento de grupo se notifica una sola vez por aspirante (evita duplicados).
  -- Con grupo_id/aspirante_id NULL (correos sin grupo) la restricción no aplica.
  UNIQUE KEY uq_correo_evento    (grupo_id, tipo_id, aspirante_id),
  INDEX idx_correo_enviado       (enviado_en),
  INDEX idx_correo_asp_fecha     (aspirante_id, enviado_en),  -- historial por aspirante ordenado por fecha
  INDEX idx_correo_estado        (estado)                     -- filtrar ENVIADO / ERROR
) ENGINE=InnoDB COMMENT='Registro de correos electrónicos enviados por el sistema';

CREATE TABLE IF NOT EXISTS auditoria_log (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tabla         VARCHAR(80)  NOT NULL,
  operacion     VARCHAR(20)  NOT NULL,
  registro_id   BIGINT UNSIGNED NULL,
  usuario_id    BIGINT UNSIGNED NULL,
  sede_id       INT UNSIGNED NULL COMMENT 'Sede del actor; NULL = acción global (SUPERVISOR) o anónima',
  dato_antes    JSON NULL,
  dato_despues  JSON NULL,
  ip_origen     VARCHAR(45),
  user_agent    TEXT,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE SET NULL,
  FOREIGN KEY (sede_id)    REFERENCES sede(id)    ON DELETE SET NULL,
  INDEX idx_auditoria_sede_created (sede_id, created_at),
  INDEX idx_auditoria_tabla    (tabla),
  INDEX idx_auditoria_usuario  (usuario_id),
  INDEX idx_auditoria_created  (created_at)
) ENGINE=InnoDB COMMENT='Log de auditoría de cambios sobre entidades clave';
-- ── Contacto comercial y soporte (formularios públicos de la web) ───────────
-- Solicitudes enviadas desde /contacto. Se guardan aquí y las atiende el SUPERVISOR; el correo y el
-- teléfono se cifran igual que los datos de los aspirantes. Comercial y soporte comparten tabla pero
-- se separan por `tipo` y nunca se mezclan en la bandeja.
CREATE TABLE IF NOT EXISTS contacto_solicitud (
  id                    BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tipo                  ENUM('COMERCIAL','SOPORTE') NOT NULL,
  nombre                VARCHAR(150)    NOT NULL,
  organizacion          VARCHAR(150)    NULL COMMENT 'Empresa o institución (comercial)',
  email                 VARBINARY(512)  NOT NULL COMMENT 'Cifrado',
  telefono              VARBINARY(512)  NULL     COMMENT 'Cifrado',
  tipo_cliente          ENUM('PROFESIONAL','EMPRESARIAL') NOT NULL,
  cuentas_requeridas    SMALLINT UNSIGNED NULL COMMENT 'Solo comercial',
  plan_interes          VARCHAR(40)     NULL COMMENT 'plan.codigo elegido en el formulario (sin FK: el plan puede eliminarse)',
  categoria             VARCHAR(60)     NOT NULL COMMENT 'Motivo de contacto (comercial) o categoría del problema (soporte)',
  mensaje               TEXT            NOT NULL,
  informacion_adicional TEXT            NULL COMMENT 'Solo soporte: datos para identificar el incidente',
  estado                ENUM('NUEVA','EN_GESTION','CERRADA') NOT NULL DEFAULT 'NUEVA',
  atendido_por          BIGINT UNSIGNED NULL,
  created_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (atendido_por) REFERENCES usuario(id) ON DELETE SET NULL,
  INDEX idx_contacto_tipo_estado (tipo, estado, created_at)
) ENGINE=InnoDB COMMENT='Solicitudes de contacto comercial enviadas desde la web pública (el soporte se movió a reporte_problema en 2.1)';

-- ── Reportes de problemas (2.1) — desde el panel de administradores e instructores ───────────
-- El usuario solo elige el tipo y escribe una nota; el servidor completa el resto desde su sesión/perfil y lo
-- guarda como «foto» del momento (nombre, correo, rol, cuenta, compañía, plan, versión). Las FK quedan en NULL
-- si luego se elimina al usuario o la cuenta, pero la foto se conserva. Los atiende el SUPERVISOR.
CREATE TABLE IF NOT EXISTS reporte_problema (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  usuario_id    BIGINT UNSIGNED NULL,
  sede_id       INT UNSIGNED    NULL,
  compania_id   INT UNSIGNED    NULL,
  nombre        VARCHAR(150) NOT NULL,
  email         VARCHAR(150) NOT NULL,
  rol           VARCHAR(30)  NOT NULL,
  tipo_cuenta   ENUM('PROFESIONAL','EMPRESARIAL') NULL,
  sede_nombre   VARCHAR(150) NULL,
  compania_nombre VARCHAR(150) NULL,
  plan          VARCHAR(40)  NULL,
  tipo          ENUM('ERROR','ACCESO','INCIDENTE_TECNICO','CONSULTA') NOT NULL,
  nota          TEXT NOT NULL,
  version_app   VARCHAR(20)  NULL,
  navegador     VARCHAR(255) NULL COMMENT 'User-Agent truncado',
  estado        ENUM('NUEVA','EN_GESTION','CERRADA') NOT NULL DEFAULT 'NUEVA',
  atendido_por  BIGINT UNSIGNED NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (usuario_id)   REFERENCES usuario(id)  ON DELETE SET NULL,
  FOREIGN KEY (sede_id)      REFERENCES sede(id)     ON DELETE SET NULL,
  FOREIGN KEY (compania_id)  REFERENCES compania(id) ON DELETE SET NULL,
  FOREIGN KEY (atendido_por) REFERENCES usuario(id)  ON DELETE SET NULL,
  INDEX idx_reporte_estado (estado, created_at),
  INDEX idx_reporte_usuario (usuario_id, created_at)
) ENGINE=InnoDB COMMENT='Reportes de problemas de los usuarios del panel (datos del reportante completados por el servidor)';

-- ─────────────────────────────────────────────
-- Salvaguardas de integridad multisede (defensa en profundidad)
-- ─────────────────────────────────────────────
-- La API ya valida estas reglas; los triggers impiden que un bug o un acceso
-- directo a la BD mezcle recursos de sedes distintas.
-- Reglas: instructor del grupo = misma sede; lugar del evento = sede del grupo;
-- inscripción = aspirante (vía su solicitud) y grupo de la misma sede Y del mismo curso
-- (se valida al insertar y al cambiar aspirante_id/grupo_id);
-- la sede de un grupo no cambia.
DELIMITER $$

DROP TRIGGER IF EXISTS trg_grupo_bi$$
CREATE TRIGGER trg_grupo_bi BEFORE INSERT ON grupo FOR EACH ROW
BEGIN
  IF NOT EXISTS (SELECT 1 FROM instructor i JOIN usuario u ON u.id = i.usuario_id
                 WHERE i.id = NEW.instructor_id AND u.sede_id = NEW.sede_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El instructor no pertenece a la sede del grupo';
  END IF;
END$$

DROP TRIGGER IF EXISTS trg_grupo_bu$$
CREATE TRIGGER trg_grupo_bu BEFORE UPDATE ON grupo FOR EACH ROW
BEGIN
  IF NEW.sede_id <> OLD.sede_id THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La sede de un grupo no puede cambiar';
  END IF;
  IF NEW.instructor_id <> OLD.instructor_id AND NOT EXISTS (
       SELECT 1 FROM instructor i JOIN usuario u ON u.id = i.usuario_id
       WHERE i.id = NEW.instructor_id AND u.sede_id = NEW.sede_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El instructor no pertenece a la sede del grupo';
  END IF;
END$$

DROP TRIGGER IF EXISTS trg_evento_bi$$
CREATE TRIGGER trg_evento_bi BEFORE INSERT ON evento FOR EACH ROW
BEGIN
  IF NEW.lugar_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM grupo g JOIN lugar l ON l.sede_id = g.sede_id
       WHERE g.id = NEW.grupo_id AND l.id = NEW.lugar_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El lugar del evento no pertenece a la sede del grupo';
  END IF;
END$$

DROP TRIGGER IF EXISTS trg_evento_bu$$
CREATE TRIGGER trg_evento_bu BEFORE UPDATE ON evento FOR EACH ROW
BEGIN
  IF NEW.lugar_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM grupo g JOIN lugar l ON l.sede_id = g.sede_id
       WHERE g.id = NEW.grupo_id AND l.id = NEW.lugar_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El lugar del evento no pertenece a la sede del grupo';
  END IF;
END$$

DROP TRIGGER IF EXISTS trg_inscripcion_bi$$
CREATE TRIGGER trg_inscripcion_bi BEFORE INSERT ON inscripcion FOR EACH ROW
BEGIN
  IF NOT EXISTS (SELECT 1 FROM aspirante a
                 JOIN solicitud s ON s.id = a.solicitud_id
                 JOIN grupo g     ON g.sede_id = s.sede_id
                 WHERE a.id = NEW.aspirante_id AND g.id = NEW.grupo_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El aspirante y el grupo pertenecen a sedes distintas';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM aspirante a
                 JOIN solicitud s ON s.id = a.solicitud_id
                 JOIN grupo g     ON g.curso_id = s.curso_id
                 WHERE a.id = NEW.aspirante_id AND g.id = NEW.grupo_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El grupo no corresponde al curso solicitado por el aspirante';
  END IF;
END$$

DROP TRIGGER IF EXISTS trg_inscripcion_bu$$
CREATE TRIGGER trg_inscripcion_bu BEFORE UPDATE ON inscripcion FOR EACH ROW
BEGIN
  -- Solo si cambia a quién o a qué grupo apunta; cambiar el estado no revalida.
  IF NEW.aspirante_id <> OLD.aspirante_id OR NEW.grupo_id <> OLD.grupo_id THEN
    IF NOT EXISTS (SELECT 1 FROM aspirante a
                   JOIN solicitud s ON s.id = a.solicitud_id
                   JOIN grupo g     ON g.sede_id = s.sede_id
                   WHERE a.id = NEW.aspirante_id AND g.id = NEW.grupo_id) THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El aspirante y el grupo pertenecen a sedes distintas';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM aspirante a
                   JOIN solicitud s ON s.id = a.solicitud_id
                   JOIN grupo g     ON g.curso_id = s.curso_id
                   WHERE a.id = NEW.aspirante_id AND g.id = NEW.grupo_id) THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El grupo no corresponde al curso solicitado por el aspirante';
    END IF;
  END IF;
END$$

DELIMITER ;
