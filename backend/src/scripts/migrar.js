/**
 * Ejecuta TODAS las migraciones de base de datos en orden (cada una es idempotente y aditiva), en este mismo proceso.
 *   npm run db:migrar                 aplica las que falten
 *   npm run db:migrar -- --verificar  solo informa, sin cambiar nada (sale con código 1 si falta algo)
 * También lo usa la inicialización automática (inicializar.js) cuando MAYZER_AUTOMIGRAR=true.
 */
const SOLO_VERIFICAR = process.argv.includes('--verificar');

/** Devuelve true si todo quedó aplicado (o, en modo verificar, si no falta nada). Lanza error si una migración falla. */
async function ejecutarTodas({ verificar = SOLO_VERIFICAR } = {}) {
  const MIGRACIONES = [require('./migrar_2_0_0'), require('./migrar_2_1_0')];
  let falta = false;
  for (const m of MIGRACIONES) {
    try {
      const n = await m.main();
      if (verificar && n) falta = true;
    } catch (e) {
      if (!verificar) throw e;                      // al aplicar, se detiene en el primer fallo
      console.error(`[migrar] ERROR: ${e.message}`);  // al verificar se informa de todas
      falta = true;
    }
  }
  return !falta;
}

module.exports = { ejecutarTodas };

if (require.main === module) {
  ejecutarTodas().then((ok) => process.exit(ok ? 0 : 1))
    .catch((e) => { console.error(`[migrar] ERROR: ${e.message}`); process.exit(1); });
}
