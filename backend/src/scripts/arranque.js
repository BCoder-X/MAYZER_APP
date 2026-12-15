/**
 * Punto de entrada del contenedor «backend» (Dockerfile: CMD node src/scripts/arranque.js).
 * 1) Ejecuta la inicialización idempotente (inicializar.js); un fallo o una demora NUNCA impiden arrancar el servidor.
 * 2) Arranca la aplicación (src/index.js).
 * MAYZER_SALTAR_INIT=true omite el paso 1. En desarrollo se sigue usando `npm run dev` (index.js directo).
 * Está escrito en Node (no en shell) para evitar problemas de saltos de línea CRLF en Windows.
 */
const LIMITE_MS = 150_000;

async function main() {
  if (process.env.MAYZER_SALTAR_INIT !== 'true') {
    let temporizador;
    try {
      const { inicializar } = require('./inicializar');
      await Promise.race([
        inicializar().then((r) => console.info('[init] Resumen:', JSON.stringify(r))),
        new Promise((_, rechazar) => { temporizador = setTimeout(() => rechazar(new Error('tiempo de espera agotado')), LIMITE_MS); }),
      ]);
    } catch (e) {
      console.error(`[init] La inicialización terminó con error (${e.message}); la aplicación arranca de todos modos.`);
    } finally { clearTimeout(temporizador); }
  }
  require('../index.js');
}

main();
