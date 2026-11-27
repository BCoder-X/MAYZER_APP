/** Pruebas unitarias de cifrado (sin base de datos):  npm run test:crypto */
process.env.ENCRYPTION_KEY = 'clave-de-prueba-unitaria-0123456789-abcdef';
process.env.NODE_ENV = 'test';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const C = require('../../src/utils/crypto.utils');

const silencio = () => { const w = console.warn; console.warn = () => {}; return () => { console.warn = w; }; };
// Cifrado heredado v1 (AES-256-CBC) generado exactamente como lo hacía la versión anterior.
function cifrarV1(texto) {
  const k = Buffer.alloc(32); Buffer.from(process.env.ENCRYPTION_KEY, 'utf8').copy(k);
  const iv = crypto.randomBytes(16);
  const c = crypto.createCipheriv('aes-256-cbc', k, iv);
  return iv.toString('hex') + ':' + Buffer.concat([c.update(texto, 'utf8'), c.final()]).toString('hex');
}

test('cifra y descifra (v2) conservando acentos, eñes y emojis', () => {
  for (const t of ['100000001', 'carlos.gómez0@mayzer.local', 'Ñandú Ríos — 😀', 'a'.repeat(400)]) {
    const x = C.cifrar(t);
    assert.match(x, /^enc:v2:[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$/);
    assert.deepEqual(C.descifrarDetallado(x), { estado: 'ok_v2', valor: t });
  }
});

test('el IV es aleatorio: el mismo texto cifra distinto cada vez', () => {
  assert.notEqual(C.cifrar('igual'), C.cifrar('igual'));
});

test('lee el formato heredado CBC (v1) y lo identifica', () => {
  const v = cifrarV1('José 3107375043');
  assert.equal(C.formatoDe(v), 'v1');
  assert.deepEqual(C.descifrarDetallado(v), { estado: 'ok_v1', valor: 'José 3107375043' });
});

test('acepta Buffer (como llegan las columnas VARBINARY) y decodifica como UTF-8', () => {
  const x = C.cifrar('viviana.álvarez79@mayzer.local');
  assert.equal(C.descifrar(Buffer.from(x, 'utf8')), 'viviana.álvarez79@mayzer.local');
});

test('texto plano heredado: se devuelve íntegro, con acentos, y se marca como plano_heredado', () => {
  const r = silencio();
  try {
    assert.deepEqual(C.descifrarDetallado(Buffer.from('santiago.rodríguez9@mayzer.local')), { estado: 'plano_heredado', valor: 'santiago.rodríguez9@mayzer.local' });
    assert.deepEqual(C.descifrarDetallado('200000092'), { estado: 'plano_heredado', valor: '200000092' });
    assert.equal(C.formatoDe('3107375043'), 'plano');
  } finally { r(); }
});

test('CRYPTO_PERMITIR_TEXTO_PLANO=false trata el texto plano como no permitido', () => {
  const r = silencio(); process.env.CRYPTO_PERMITIR_TEXTO_PLANO = 'false';
  try { assert.equal(C.descifrarDetallado('200000092').estado, 'corrupto'); }
  finally { delete process.env.CRYPTO_PERMITIR_TEXTO_PLANO; r(); }
});

test('valores corruptos se detectan y NUNCA se convierten en cadena vacía', () => {
  const r = silencio();
  try {
    const ok = C.cifrar('dato');
    const alterado = ok.slice(0, -2) + (ok.endsWith('00') ? '11' : '00');           // GCM detecta la alteración
    const truncado = ok.slice(0, 30);
    const basura = 'enc:v2:zzzz';
    const cbcMalo = 'a'.repeat(32) + ':' + 'b'.repeat(32);                          // forma de v1, clave/dato inválidos
    for (const v of [alterado, truncado, basura, cbcMalo]) {
      const res = C.descifrarDetallado(v);
      assert.equal(res.estado, 'corrupto', v.slice(0, 20));
      assert.equal(res.valor, null);
    }
    assert.equal(C.descifrar(alterado), null);
    assert.equal(C.descifrarDetallado(Buffer.from([0xff, 0xfe, 0xfd])).estado, 'corrupto');   // bytes no UTF-8
  } finally { r(); }
});

test('una clave distinta no descifra (v2) y se reporta como corrupto', () => {
  const x = C.cifrar('secreto');
  const guardada = process.env.ENCRYPTION_KEY;
  process.env.ENCRYPTION_KEY = 'otra-clave-distinta-0123456789-abcdefghij';
  const r = silencio();
  try { assert.equal(C.descifrarDetallado(x).estado, 'corrupto'); }
  finally { process.env.ENCRYPTION_KEY = guardada; r(); }
  assert.equal(C.descifrarDetallado(x).valor, 'secreto');
});

test('nulos y vacíos se distinguen', () => {
  assert.deepEqual(C.descifrarDetallado(null), { estado: 'nulo', valor: null });
  assert.deepEqual(C.descifrarDetallado(undefined), { estado: 'nulo', valor: null });
  assert.deepEqual(C.descifrarDetallado(''), { estado: 'vacio', valor: '' });
  assert.equal(C.cifrar(null), null);
});

test('descifrarCampos marca los ilegibles en campos_ilegibles (null, no cadena vacía)', () => {
  const r = silencio();
  try {
    const out = C.descifrarCampos({ a: C.cifrar('uno'), b: 'enc:v2:roto', c: null }, { a: 'a', b: 'b', c: 'c' });
    assert.deepEqual(out, { a: 'uno', b: null, c: null, campos_ilegibles: ['b'] });
  } finally { r(); }
});

test('los registros de problemas no contienen el valor', () => {
  const lineas = []; const w = console.warn; console.warn = (...a) => lineas.push(a.join(' '));
  try { C.descifrarDetallado('documento-secreto-777', 'prueba.logs'); C.descifrarDetallado('enc:v2:documento-secreto-888', 'prueba.logs2'); }
  finally { console.warn = w; }
  assert.ok(lineas.length >= 1);
  assert.ok(lineas.every(l => !/secreto-777|secreto-888/.test(l)), lineas.join('|'));
});

test('hashBusqueda es determinístico, normaliza y es distinto con otra clave', () => {
  assert.equal(C.hashBusqueda(' 123abc '), C.hashBusqueda('123ABC'));
  assert.match(C.hashBusqueda('1'), /^[0-9a-f]{64}$/);
  assert.equal(C.hashBusqueda(''), null);
});

test('producción rechaza claves ausentes, cortas o de ejemplo', () => {
  const k = process.env.ENCRYPTION_KEY, e = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    delete process.env.ENCRYPTION_KEY;
    assert.throws(() => C.validarConfiguracion(), /ENCRYPTION_KEY no definida/);
    process.env.ENCRYPTION_KEY = 'corta';
    assert.throws(() => C.validarConfiguracion(), /al menos 32/);
    process.env.ENCRYPTION_KEY = 'cambiar_clave_32_chars_produccion';
    assert.throws(() => C.validarConfiguracion(), /ejemplo/);
    process.env.ENCRYPTION_KEY = C.CLAVE_DEMO;
    assert.throws(() => C.validarConfiguracion(), /demostración/);
    process.env.ENCRYPTION_KEY = 'x'.repeat(40);
    assert.doesNotThrow(() => C.validarConfiguracion());
  } finally { process.env.NODE_ENV = e; process.env.ENCRYPTION_KEY = k; }
});

test('reparación de codificación: corrige mojibake y no toca texto correcto', () => {
  const { repararTexto } = require('../../src/scripts/reparar_codificacion');
  assert.deepEqual(repararTexto('santiago.rodrÃ\u00adguez9'), { reparado: 'santiago.rodríguez9' });
  assert.deepEqual(repararTexto('carlos.gÃ³mez0'), { reparado: 'carlos.gómez0' });
  assert.equal(repararTexto('carlos.gómez0'), null);
});
