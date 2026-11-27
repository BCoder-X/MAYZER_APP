/**
 * Auditoría y migración CONTROLADA de datos sensibles al formato v2 (AES-256-GCM).
 *
 *   npm run db:cifrado                                   → solo informa (no modifica nada)
 *   npm run db:cifrado -- --aplicar --confirmo-respaldo  → cifra los valores en TEXTO PLANO heredado
 *   ... --incluir-cbc                                    → además convierte el formato CBC (v1) a v2
 *   npm run db:cifrado -- --revertir=<tabla_respaldo>    → restaura los valores originales
 *
 * Seguridad del procedimiento:
 *  · Por defecto es una simulación. Para modificar exige --confirmo-respaldo: hacer ANTES un
 *    respaldo completo (mysqldump) y usar la MISMA ENCRYPTION_KEY que la aplicación.
 *  · Solo toca valores 'plano_heredado' (y 'ok_v1' con --incluir-cbc). Nunca re-cifra un v2 ni
 *    toca valores corruptos (se listan por id para revisión manual, sin imprimir su contenido).
 *  · Cada cambio se verifica (descifrar(cifrar(x)) === x) y se guarda el valor original en una
 *    tabla de respaldo `respaldo_cifrado_<fecha>`; --revertir lo restaura.
 *  · Todo en una transacción por tabla: si algo falla no queda nada a medias.
 *  · Si el documento cambia, también se recalcula numero_documento_hash.
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env'), quiet: true });
const { pool } = require('../config/db');
const { cifrar, descifrarDetallado, hashBusqueda } = require('../utils/crypto.utils');

const COLUMNAS = {
  aspirante:        ['numero_documento', 'email', 'telefono'],
  aspirante_medico: ['eps', 'arl', 'antecedentes', 'medicamentos'],
};

async function main() {
  const args = process.argv.slice(2);
  const tiene = (f) => args.includes(f);
  const revertir = (args.find(a => a.startsWith('--revertir=')) || '').split('=')[1];

  if (revertir) return revertirRespaldo(revertir);

  const aplicar = tiene('--aplicar');
  if (aplicar && !tiene('--confirmo-respaldo')) {
    throw new Error('Para modificar datos agrega --confirmo-respaldo (tras hacer un respaldo completo de la base).');
  }
  const incluirCbc = tiene('--incluir-cbc');
  const resumen = {};
  const plan = [];       // { tabla, columna, id, nuevo, hash? }
  const corruptos = [];  // { tabla, columna, id }

  for (const [tabla, cols] of Object.entries(COLUMNAS)) {
    const [filas] = await pool.query(`SELECT id, ${cols.join(', ')} FROM ${tabla}`);
    for (const f of filas) {
      for (const col of cols) {
        const r = descifrarDetallado(f[col], `${tabla}.${col}`);
        const k = `${tabla}.${col}`;
        resumen[k] = resumen[k] || {};
        resumen[k][r.estado] = (resumen[k][r.estado] || 0) + 1;
        if (r.estado === 'corrupto') { corruptos.push({ tabla, columna: col, id: f.id }); continue; }
        const migrar = r.estado === 'plano_heredado' || (incluirCbc && r.estado === 'ok_v1');
        if (!migrar) continue;
        const nuevo = cifrar(r.valor);
        if (descifrarDetallado(nuevo).valor !== r.valor) throw new Error(`Verificación fallida en ${k} id=${f.id}; se aborta.`);
        plan.push({ tabla, columna: col, id: f.id, original: f[col], nuevo, hash: col === 'numero_documento' ? hashBusqueda(r.valor) : null });
      }
    }
  }

  console.info('\nEstado de los datos sensibles (conteo por columna):');
  console.table(resumen);
  console.info(`A migrar: ${plan.length} valor(es).  Corruptos/ilegibles: ${corruptos.length}.`);
  if (corruptos.length) console.warn('Revisar manualmente (tabla.columna id):', corruptos.map(c => `${c.tabla}.${c.columna} #${c.id}`).join(', '));
  if (!aplicar) { console.info('\nSimulación: no se modificó nada. Usa --aplicar --confirmo-respaldo para aplicar.'); return; }
  if (!plan.length) { console.info('Nada que migrar.'); return; }

  const sello = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
  const respaldo = `respaldo_cifrado_${sello}`;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(`CREATE TABLE ${respaldo} (tabla VARCHAR(40) NOT NULL, columna VARCHAR(40) NOT NULL, registro_id BIGINT UNSIGNED NOT NULL,
      valor_original VARBINARY(4096) NULL, hash_original CHAR(64) NULL, PRIMARY KEY (tabla, columna, registro_id)) ENGINE=InnoDB`);
    for (const p of plan) {
      let hashOrig = null;
      if (p.hash) [[{ h: hashOrig }]] = await conn.query('SELECT numero_documento_hash AS h FROM aspirante WHERE id = ?', [p.id]);
      await conn.query(`INSERT INTO ${respaldo} (tabla, columna, registro_id, valor_original, hash_original) VALUES (?,?,?,?,?)`,
        [p.tabla, p.columna, p.id, p.original, hashOrig]);
      await conn.query(`UPDATE ${p.tabla} SET ${p.columna} = ? WHERE id = ?`, [p.nuevo, p.id]);
      if (p.hash) await conn.query('UPDATE aspirante SET numero_documento_hash = ? WHERE id = ?', [p.hash, p.id]);
    }
    await conn.commit();
    console.info(`\n✔ ${plan.length} valor(es) migrados. Respaldo de los originales en la tabla ${respaldo}.`);
    console.info(`  Para revertir: npm run db:cifrado -- --revertir=${respaldo}`);
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

async function revertirRespaldo(nombre) {
  if (!/^respaldo_cifrado_\d{14}$/.test(nombre)) throw new Error('Nombre de tabla de respaldo inválido');
  const [filas] = await pool.query(`SELECT * FROM ${nombre}`);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    for (const f of filas) {
      if (!COLUMNAS[f.tabla]?.includes(f.columna)) throw new Error('Respaldo con columna no permitida');
      await conn.query(`UPDATE ${f.tabla} SET ${f.columna} = ? WHERE id = ?`, [f.valor_original, f.registro_id]);
      if (f.columna === 'numero_documento') await conn.query('UPDATE aspirante SET numero_documento_hash = ? WHERE id = ?', [f.hash_original, f.registro_id]);
    }
    await conn.commit();
    console.info(`✔ ${filas.length} valor(es) restaurados desde ${nombre}. (La tabla de respaldo se conserva.)`);
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
}

main().then(() => pool.end()).catch(async (e) => { console.error('[cifrado] ERROR:', e.message); await pool.end(); process.exit(1); });
