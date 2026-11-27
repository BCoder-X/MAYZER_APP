const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const R = require('../../src/utils/respaldo.utils');
const { periodoAnterior } = require('../../src/utils/reporte.validacion');

const AHORA = Date.parse('2026-10-15T12:00:00Z');
const horas = (h) => new Date(AHORA - h * 3_600_000).toISOString();
const estadoVivo = { latido: new Date(AHORA - 5_000).toISOString() };
const bueno = (id, h) => ({ id, estado: 'ok', verificado: true, creado: horas(h) });

test('esIdValido acepta solo AAAAMMDD_HHMMSS (evita rutas maliciosas)', () => {
  assert.equal(R.esIdValido('20261015_020000'), true);
  for (const x of ['../../etc/passwd', '20261015_02000', '2026-10-15', '', null, undefined, '20261015_020000/../x']) {
    assert.equal(R.esIdValido(x), false);
  }
});

test('servicioActivo: latido reciente sí, viejo o ausente no', () => {
  assert.equal(R.servicioActivo(estadoVivo, AHORA), true);
  assert.equal(R.servicioActivo({ latido: new Date(AHORA - 5 * 60_000).toISOString() }, AHORA), false);
  assert.equal(R.servicioActivo(null, AHORA), false);
  assert.equal(R.servicioActivo({ latido: 'x' }, AHORA), false);
});

test('evaluarSalud: ok / alerta / crítico', () => {
  assert.equal(R.evaluarSalud({ respaldos: [bueno('a', 3)], estado: estadoVivo, ahora: AHORA }).nivel, 'ok');
  assert.equal(R.evaluarSalud({ respaldos: [bueno('a', 30)], estado: estadoVivo, ahora: AHORA }).nivel, 'alerta');
  assert.equal(R.evaluarSalud({ respaldos: [bueno('a', 60)], estado: estadoVivo, ahora: AHORA }).nivel, 'critico');
  assert.equal(R.evaluarSalud({ respaldos: [], estado: estadoVivo, ahora: AHORA }).nivel, 'critico');
  assert.equal(R.evaluarSalud({ respaldos: [bueno('a', 1)], estado: null, ahora: AHORA }).nivel, 'critico');
});

test('evaluarSalud: un intento fallido reciente o sin verificar da alerta aunque exista uno bueno', () => {
  const fallido = { id: 'b', estado: 'error', verificado: false, creado: horas(1), error: 'mysqldump falló' };
  const r = R.evaluarSalud({ respaldos: [fallido, bueno('a', 5)], estado: estadoVivo, ahora: AHORA });
  assert.equal(r.nivel, 'alerta');
  assert.match(r.mensajes.join(' '), /falló/);
  const sinVerificar = { id: 'c', estado: 'ok', verificado: false, creado: horas(1) };
  assert.equal(R.evaluarSalud({ respaldos: [sinVerificar, bueno('a', 5)], estado: estadoVivo, ahora: AHORA }).nivel, 'alerta');
  // un respaldo SIN verificar nunca cuenta como «último verificado»
  assert.equal(R.evaluarSalud({ respaldos: [sinVerificar], estado: estadoVivo, ahora: AHORA }).nivel, 'critico');
});

test('evaluarSalud: poco disco da alerta', () => {
  const disco = { libre_bytes: 500 * 1024 ** 2, total_bytes: 100 * 1024 ** 3 };
  assert.equal(R.evaluarSalud({ respaldos: [bueno('a', 1)], estado: estadoVivo, disco, ahora: AHORA }).nivel, 'alerta');
});

test('archivos: listar, rutaDescargable y solicitud', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'resp-'));
  try {
    const id = '20261015_020000';
    fs.writeFileSync(path.join(dir, `mayzer_${id}.tar.gz.enc`), 'x');
    fs.writeFileSync(path.join(dir, `mayzer_${id}.json`),
      JSON.stringify({ id, estado: 'ok', verificado: true, archivo: `mayzer_${id}.tar.gz.enc`, creado: horas(1) }));
    // JSON cuyo id no coincide con su nombre → se ignora
    fs.writeFileSync(path.join(dir, 'mayzer_20261014_020000.json'), JSON.stringify({ id: 'otro' }));
    // JSON manipulado que intenta salir de la carpeta
    fs.writeFileSync(path.join(dir, 'mayzer_20261013_020000.json'),
      JSON.stringify({ id: '20261013_020000', estado: 'ok', archivo: '../../../etc/passwd' }));

    const lista = R.listarRespaldos(dir);
    assert.deepEqual(lista.map((m) => m.id), [id, '20261013_020000']);
    assert.ok(R.rutaDescargable(dir, lista[0]));
    assert.equal(R.rutaDescargable(dir, lista[1]), null);
    assert.equal(R.publicar(dir, lista[0]).descargable, true);
    assert.equal('archivo' in R.publicar(dir, lista[0]), false);   // nunca se expone el nombre interno

    assert.equal(R.hayCola(dir), false);
    R.crearSolicitud(dir, 7);
    assert.equal(R.hayCola(dir), true);
    const sol = fs.readdirSync(path.join(dir, 'solicitudes')).find((n) => n.endsWith('.solicitud'));
    assert.match(fs.readFileSync(path.join(dir, 'solicitudes', sol), 'utf8'), /^solicitado_por=7$/m);
    assert.equal(fs.readdirSync(path.join(dir, 'solicitudes')).some((n) => n.endsWith('.tmp')), false);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('periodoAnterior', () => {
  assert.deepEqual(periodoAnterior(2026, '1'), { anio: 2025, mes: 12 });
  assert.deepEqual(periodoAnterior(2026, 5), { anio: 2026, mes: 4 });
  assert.deepEqual(periodoAnterior(2026, ''), { anio: 2025, mes: '' });
  assert.equal(periodoAnterior('x', 1), null);
});
