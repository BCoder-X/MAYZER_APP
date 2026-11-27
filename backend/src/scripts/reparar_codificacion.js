/**
 * Detección y reparación CONTROLADA de texto con codificación dañada (mojibake: "Ã¡" por "á").
 * Ocurre cuando bytes UTF-8 se interpretaron como latin1 y se volvieron a guardar.
 *
 *   npm run db:codificacion                                   → solo informa
 *   npm run db:codificacion -- --aplicar --confirmo-respaldo  → repara las filas detectadas
 *   npm run db:codificacion -- --revertir=<tabla_respaldo>
 *
 * Solo repara un valor si el resultado es UTF-8 válido, si es más corto que el original y si
 * re-codificarlo reproduce exactamente el valor dañado (reversible). Los dudosos se listan sin cambiarlos.
 * Las columnas cifradas (hex) y JSON no se tocan. Cada cambio se guarda en `respaldo_codificacion_<fecha>`.
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env'), quiet: true });
const { pool } = require('../config/db');

const RE_SOSPECHOSO = /[ÃÂ][\u0080-\u00BF]/;

function repararTexto(valor) {
  if (typeof valor !== 'string' || !RE_SOSPECHOSO.test(valor)) return null;
  if ([...valor].some(ch => ch.codePointAt(0) > 0xFF)) return { dudoso: true };   // mezcla con otros caracteres: revisión manual
  const candidato = Buffer.from(valor, 'latin1').toString('utf8');
  if (candidato.includes('\uFFFD') || candidato.length >= valor.length) return { dudoso: true };
  if (Buffer.from(candidato, 'utf8').toString('latin1') !== valor) return { dudoso: true };
  return { reparado: candidato };
}

async function columnasTexto() {
  const [cols] = await pool.query(
    `SELECT table_name AS t, column_name AS c FROM information_schema.columns
     WHERE table_schema = DATABASE() AND data_type IN ('varchar','text','tinytext','mediumtext','longtext','char')
       AND table_name NOT LIKE 'respaldo\\_%'`);
  const out = [];
  for (const { t, c } of cols) {
    const [[pk]] = await pool.query(`SELECT COUNT(*) AS n FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND column_name = 'id'`, [t]);
    if (pk.n) out.push({ t, c });
  }
  return out;
}

async function main() {
  const args = process.argv.slice(2);
  const rev = (args.find(a => a.startsWith('--revertir=')) || '').split('=')[1];
  if (rev) {
    if (!/^respaldo_codificacion_\d{14}$/.test(rev)) throw new Error('Nombre de respaldo inválido');
    const [filas] = await pool.query(`SELECT * FROM ${rev}`);
    const [cols] = await pool.query('SELECT table_name t, column_name c FROM information_schema.columns WHERE table_schema = DATABASE()');
    const permitidas = new Set(cols.map(x => `${x.t}.${x.c}`));
    for (const f of filas) {
      if (!permitidas.has(`${f.tabla}.${f.columna}`)) throw new Error('Respaldo con columna inexistente');
      await pool.query(`UPDATE \`${f.tabla}\` SET \`${f.columna}\` = ? WHERE id = ?`, [f.valor_original, f.registro_id]);
    }
    console.info(`✔ ${filas.length} valor(es) restaurados desde ${rev}`);
    return;
  }
  const aplicar = args.includes('--aplicar');
  if (aplicar && !args.includes('--confirmo-respaldo')) throw new Error('Agrega --confirmo-respaldo (tras un respaldo completo).');

  const cambios = [], dudosos = [];
  for (const { t, c } of await columnasTexto()) {
    const [filas] = await pool.query(`SELECT id, \`${c}\` AS v FROM \`${t}\` WHERE \`${c}\` REGEXP '[ÃÂ]'`);
    for (const f of filas) {
      const r = repararTexto(f.v);
      if (!r) continue;
      if (r.dudoso) dudosos.push(`${t}.${c} #${f.id}`);
      else cambios.push({ t, c, id: f.id, original: f.v, nuevo: r.reparado });
    }
  }
  console.info(`Reparables: ${cambios.length}. Dudosos (revisión manual): ${dudosos.length}${dudosos.length ? ' → ' + dudosos.join(', ') : ''}`);
  if (!aplicar) { console.info('Simulación: no se modificó nada.'); return; }
  if (!cambios.length) return;

  const respaldo = `respaldo_codificacion_${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}`;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(`CREATE TABLE ${respaldo} (tabla VARCHAR(64), columna VARCHAR(64), registro_id BIGINT UNSIGNED, valor_original LONGTEXT, PRIMARY KEY (tabla, columna, registro_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
    for (const x of cambios) {
      await conn.query(`INSERT INTO ${respaldo} VALUES (?,?,?,?)`, [x.t, x.c, x.id, x.original]);
      await conn.query(`UPDATE \`${x.t}\` SET \`${x.c}\` = ? WHERE id = ?`, [x.nuevo, x.id]);
    }
    await conn.commit();
    console.info(`✔ ${cambios.length} valor(es) reparados. Respaldo: ${respaldo}. Revertir: --revertir=${respaldo}`);
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
}

if (require.main === module) {
  main().then(() => pool.end()).catch(async (e) => { console.error('[codificacion] ERROR:', e.message); await pool.end(); process.exit(1); });
}
module.exports = { repararTexto };
