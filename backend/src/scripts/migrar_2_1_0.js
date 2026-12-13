/**
 * Migración 2.0.x → 2.1.0 (planes editables, paquetes personalizados, instituciones y reportes de problemas).
 *
 *   npm run db:migrar                 aplica TODAS las migraciones pendientes en orden (2.0.0 y 2.1.0)
 *   npm run db:migrar -- --verificar  solo informa qué falta, sin cambiar nada
 *
 * Requiere que 2.0.0 ya esté aplicada (el ejecutor `migrar.js` las corre en orden). Aditiva e idempotente;
 * no borra datos. HAGA UN RESPALDO ANTES (ver DOKPLOY.md).
 *
 *   1. Crea `plan` y siembra los 5 planes predeterminados (precios/límites actuales) si faltan.
 *   2. `compania.plan` pasa de ENUM a VARCHAR(40) con clave foránea a `plan.codigo` (así admite paquetes nuevos).
 *      Los valores existentes no cambian.
 *   3. `empresa.tipo_entidad`: «grupo SENA» pasa a «institucion». Las filas existentes se CONVIERTEN, no se pierden.
 *   4. `contacto_solicitud.plan_interes` (plan elegido en el formulario comercial).
 *   5. Crea `reporte_problema` (reportes de problemas desde el panel).
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env'), quiet: true });
const mysql = require('mysql2/promise');
const { PLANES_PREDETERMINADOS } = require('../config/planes');

const DB_NAME = process.env.DB_NAME || 'mayzer_db';
const SOLO_VERIFICAR = process.argv.includes('--verificar');

async function conectar() {
  return mysql.createConnection({
    host: process.env.DB_HOST || 'localhost', port: Number(process.env.DB_PORT) || 3306,
    socketPath: process.env.DB_SOCKET || undefined, user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD, database: DB_NAME, charset: 'utf8mb4',
  });
}
const uno = async (c, sql, p = []) => (await c.query(sql, p))[0][0];
const existeTabla = async (c, t) => !!(await uno(c, 'SELECT 1 x FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?', [DB_NAME, t]));
const existeColumna = async (c, t, col) => !!(await uno(c, 'SELECT 1 x FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?', [DB_NAME, t, col]));
const tipoColumna = async (c, t, col) => (await uno(c, 'SELECT COLUMN_TYPE ct FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?', [DB_NAME, t, col]))?.ct ?? '';
const existeRestriccion = async (c, t, n) => !!(await uno(c, 'SELECT 1 x FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND CONSTRAINT_NAME = ?', [DB_NAME, t, n]));

const SQL_PLAN = `
CREATE TABLE plan (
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
) ENGINE=InnoDB COMMENT='Planes comerciales y paquetes (precios de referencia, límites y características editables)'`;

const SQL_REPORTE = `
CREATE TABLE reporte_problema (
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
) ENGINE=InnoDB COMMENT='Reportes de problemas de los usuarios del panel (datos del reportante completados por el servidor)'`;

async function main() {
  const c = await conectar();
  const log = (m) => console.log(`[migrar 2.1.0] ${m}`);
  if (!(await existeTabla(c, 'compania'))) {
    await c.end();
    throw new Error('falta la migración 2.0.0 (tabla compania). Use «npm run db:migrar», que las aplica en orden.');
  }
  const pasos = [];

  pasos.push({
    titulo: 'tabla plan', pendiente: async () => !(await existeTabla(c, 'plan')),
    aplicar: async () => { await c.query(SQL_PLAN); },
  });
  pasos.push({
    titulo: 'planes predeterminados (solo los que faltan; no pisa precios editados)',
    pendiente: async () => {
      if (!(await existeTabla(c, 'plan'))) return true;
      for (const p of PLANES_PREDETERMINADOS) if (!(await uno(c, 'SELECT 1 x FROM plan WHERE codigo = ?', [p.codigo]))) return true;
      return false;
    },
    aplicar: async () => {
      for (const p of PLANES_PREDETERMINADOS) {
        await c.execute(
          `INSERT INTO plan (codigo, nombre, segmento, precio_mensual, cuentas, max_instructores, max_cursos, descripcion, caracteristicas, destacado, activo, predeterminado)
           SELECT ?,?,?,?,?,?,?,?,?,?,1,1 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM plan WHERE codigo = ?)`,
          [p.codigo, p.nombre, p.segmento, p.precioMensual, p.cuentas, p.maxInstructores, p.maxCursos, p.descripcion,
            JSON.stringify(p.caracteristicas), p.destacado ? 1 : 0, p.codigo]);
      }
    },
  });
  pasos.push({
    titulo: 'compania.plan → VARCHAR(40) + clave foránea a plan.codigo',
    pendiente: async () => /^enum/i.test(await tipoColumna(c, 'compania', 'plan')) || !(await existeRestriccion(c, 'compania', 'fk_compania_plan')),
    aplicar: async () => {
      const huerfanas = await uno(c, 'SELECT COUNT(*) n FROM compania co LEFT JOIN plan p ON p.codigo = co.plan WHERE p.id IS NULL');
      if (huerfanas.n) throw new Error(`${huerfanas.n} compañía(s) usan un plan que no existe en el catálogo`);
      if (/^enum/i.test(await tipoColumna(c, 'compania', 'plan'))) {
        await c.query("ALTER TABLE compania MODIFY plan VARCHAR(40) NOT NULL DEFAULT 'INSTITUCIONAL' COMMENT 'plan.codigo (catálogo editable)'");
      }
      if (!(await existeRestriccion(c, 'compania', 'fk_compania_plan'))) {
        await c.query('ALTER TABLE compania ADD CONSTRAINT fk_compania_plan FOREIGN KEY (plan) REFERENCES plan(codigo)');
      }
    },
  });
  pasos.push({
    titulo: "empresa.tipo_entidad: «grupo SENA» → «institucion» (las filas se convierten)",
    pendiente: async () => { const t = await tipoColumna(c, 'empresa', 'tipo_entidad'); return t.includes('grupo SENA') || !t.includes('institucion'); },
    aplicar: async () => {
      let t = await tipoColumna(c, 'empresa', 'tipo_entidad');
      if (!t.includes('institucion')) {
        await c.query("ALTER TABLE empresa MODIFY tipo_entidad ENUM('empresa','grupo SENA','institucion','persona') NOT NULL DEFAULT 'empresa'");
      }
      const [r] = await c.query("UPDATE empresa SET tipo_entidad = 'institucion' WHERE tipo_entidad = 'grupo SENA'");
      if (r.affectedRows) log(`   ${r.affectedRows} registro(s) convertido(s) a «institucion»`);
      t = await tipoColumna(c, 'empresa', 'tipo_entidad');
      if (t.includes('grupo SENA')) {
        await c.query("ALTER TABLE empresa MODIFY tipo_entidad ENUM('empresa','institucion','persona') NOT NULL DEFAULT 'empresa'");
      }
      await c.query("ALTER TABLE empresa COMMENT = 'Empresas, instituciones y personas independientes que solicitan formación'");
    },
  });
  pasos.push({
    titulo: 'columna contacto_solicitud.plan_interes',
    pendiente: async () => !(await existeColumna(c, 'contacto_solicitud', 'plan_interes')),
    aplicar: async () => { await c.query("ALTER TABLE contacto_solicitud ADD COLUMN plan_interes VARCHAR(40) NULL COMMENT 'plan.codigo elegido en el formulario (sin FK: el plan puede eliminarse)' AFTER cuentas_requeridas"); },
  });
  pasos.push({
    titulo: 'tabla reporte_problema', pendiente: async () => !(await existeTabla(c, 'reporte_problema')),
    aplicar: async () => { await c.query(SQL_REPORTE); },
  });

  let n = 0;
  for (const p of pasos) {
    if (!(await p.pendiente())) { log(`✔ ya aplicado: ${p.titulo}`); continue; }
    if (SOLO_VERIFICAR) { log(`✘ PENDIENTE: ${p.titulo}`); n++; continue; }
    log(`→ aplicando: ${p.titulo}`); await p.aplicar(); n++;
  }
  await c.end();
  log(SOLO_VERIFICAR ? (n ? `Faltan ${n} paso(s).` : 'La base ya está en 2.1.0.') : (n ? `Migración completada (${n} paso(s)).` : 'Nada que migrar: la base ya está en 2.1.0.'));
  return n;
}

module.exports = { main };

if (require.main === module) {
  main().then((n) => { process.exitCode = SOLO_VERIFICAR && n ? 1 : 0; })
    .catch((e) => { console.error('[migrar 2.1.0] ERROR:', e.message); process.exit(1); });
}
