const test = require('node:test');
const assert = require('node:assert/strict');

Object.assign(process.env, {
  NODE_ENV: 'development', DB_HOST: '127.0.0.1', DB_USER: 'x', DB_PASSWORD: 'x', DB_NAME: 'x',
  JWT_SECRET: 'x'.repeat(40), ENCRYPTION_KEY: 'mayzer-demo-key-solo-pruebas-0001',
});

const ReporteData = require('../../src/services/reporte.service');
const ctrl = require('../../src/controllers/reporte.controller');

// «res» mínimo. headersSent pasa a true en cuanto se escribe algo, como en Express.
function crearRes() {
  const res = {
    headers: {}, statusCode: 200, body: Buffer.alloc(0), json: null, terminada: false, headersSent: false,
    setHeader(k, v) { this.headers[k] = v; },
    status(n) { this.statusCode = n; return this; },
    write(c) { this.headersSent = true; this.body = Buffer.concat([this.body, Buffer.from(c)]); return true; },
    end(c) { if (c) this.write(c); this.terminada = true; this.fin?.(); return this; },
    on() { return this; }, once() { return this; }, emit() {}, removeListener() { return this; },
  };
  res.json = function (d) { this.headers['Content-Type'] = 'application/json'; this.payload = d; this.headersSent = true; this.terminada = true; this.fin?.(); return this; };
  return res;
}
const esperar = (res, ms = 4000) => new Promise((ok) => { if (res.terminada) return ok(true); res.fin = () => ok(true); setTimeout(() => ok(false), ms); });
const req = (tipo) => ({ query: { anio: '2026', tipo }, usuario: { id: 1, rol_id: 1, sede_id: 1 } });

const filas = Array.from({ length: 40 }, (_, i) => ({
  nombre_completo: `Aspirante ${i}`, tipo_documento: 'CC', estado: 'Asignado', empresa: 'Empresa', curso: 'Curso',
  fecha_solicitud: '01/10/2026', grupo_asignado: null,
}));
const stats = { total: 40, pendientes: 1, pre_aprobados: 2, asignados: 3 };

test('PDF de aspirantes: se entrega completo, con Content-Length y sin dejar la conexión abierta', async () => {
  const o1 = ReporteData.consultarAspirantes, o2 = ReporteData.consultarEstadisticasAspirantes;
  ReporteData.consultarAspirantes = async () => filas;
  ReporteData.consultarEstadisticasAspirantes = async () => stats;
  try {
    const res = crearRes();
    await ctrl.exportarPDF(req('aspirantes'), res);
    assert.equal(await esperar(res), true, 'la respuesta debe terminar');
    assert.equal(res.statusCode, 200);
    assert.equal(res.headers['Content-Type'], 'application/pdf');
    assert.equal(Number(res.headers['Content-Length']), res.body.length);
    assert.equal(res.body.subarray(0, 5).toString(), '%PDF-');
    assert.match(res.body.subarray(-16).toString('latin1'), /%%EOF/);
  } finally { ReporteData.consultarAspirantes = o1; ReporteData.consultarEstadisticasAspirantes = o2; }
});

test('PDF: si la base de datos falla a mitad de camino responde 500 JSON limpio (no se queda colgado ni manda un PDF a medias)', async () => {
  const o1 = ReporteData.consultarAspirantes, o2 = ReporteData.consultarEstadisticasAspirantes;
  ReporteData.consultarAspirantes = async () => filas;
  ReporteData.consultarEstadisticasAspirantes = async () => { await new Promise((r) => setTimeout(r, 30)); throw new Error('ER_LOCK_DEADLOCK simulado'); };
  const log = console.error; console.error = () => {};
  try {
    const res = crearRes();
    await ctrl.exportarPDF(req('aspirantes'), res);
    assert.equal(await esperar(res), true, 'la respuesta debe terminar aunque falle la consulta');
    assert.equal(res.statusCode, 500);
    assert.match(res.payload?.error ?? '', /PDF/);
    assert.equal(res.body.length, 0, 'no debe haberse escrito ningún byte de PDF');
  } finally { console.error = log; ReporteData.consultarAspirantes = o1; ReporteData.consultarEstadisticasAspirantes = o2; }
});

test('PDF: parámetros inválidos → 400', async () => {
  const res = crearRes();
  await ctrl.exportarPDF({ query: { anio: 'x', tipo: 'aspirantes' }, usuario: { id: 1, rol_id: 1, sede_id: 1 } }, res);
  assert.equal(res.statusCode, 400);
});
