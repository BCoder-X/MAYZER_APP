/**
 * Ejecuta TODAS las migraciones de base de datos en orden (cada una es idempotente y aditiva), en este mismo proceso.
 *   npm run db:migrar                 aplica las que falten
 *   npm run db:migrar -- --verificar  solo informa, sin cambiar nada (sale con código 1 si falta algo)
 */
const SOLO_VERIFICAR = process.argv.includes('--verificar');
const MIGRACIONES = [require('./migrar_2_0_0'), require('./migrar_2_1_0')];

(async () => {
  let falta = false;
  for (const m of MIGRACIONES) {
    try {
      const n = await m.main();
      if (SOLO_VERIFICAR && n) falta = true;
    } catch (e) {
      console.error(`[migrar] ERROR: ${e.message}`);
      if (!SOLO_VERIFICAR) process.exit(1);   // al aplicar, se detiene en el primer fallo; al verificar se informa de todas
      falta = true;
    }
  }
  process.exit(falta ? 1 : 0);
})();
