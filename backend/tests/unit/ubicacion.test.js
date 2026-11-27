const test = require('node:test');
const assert = require('node:assert/strict');
const { validarNombreUbicacion, idDeCuerpo } = require('../../src/utils/ubicacion.utils');

test('nombres válidos: tildes, espacios, punto, apóstrofo y guion; se colapsan los espacios', () => {
  for (const n of ['Colombia', 'Bogotá D.C.', 'Cúcuta', "N'Djamena", 'Saint-Denis', 'San  Andrés   de Tumaco', 'Ñuñoa']) {
    const r = validarNombreUbicacion(n, 'El nombre');
    assert.equal(r.error, undefined, n);
    assert.equal(r.valor, n.replace(/\s+/g, ' '));
  }
  assert.equal(validarNombreUbicacion('  Perú  ', 'El nombre').valor, 'Perú');
});

test('nombres inválidos: vacío, corto, largo, dígitos, etiquetas y tipos que no son texto', () => {
  const malos = ['', '   ', 'A', '123', 'Perú1', '<b>x</b>', '-Perú', 'x'.repeat(101), null, undefined, 5, ['Perú'], { a: 1 }, true];
  for (const n of malos) assert.ok(validarNombreUbicacion(n, 'El nombre').error, String(JSON.stringify(n)).slice(0, 30));
  assert.equal(validarNombreUbicacion('x'.repeat(100), 'El nombre').error, undefined);
});

test('el mensaje usa la etiqueta recibida', () => {
  assert.match(validarNombreUbicacion('', 'El nombre del país').error, /^El nombre del país es obligatorio/);
});

test('idDeCuerpo acepta enteros positivos como número o texto, y nada más', () => {
  assert.equal(idDeCuerpo(7), 7);
  assert.equal(idDeCuerpo('7'), 7);
  for (const v of [0, -1, 1.5, '', 'abc', true, false, null, undefined, [7], { id: 7 }, NaN]) assert.equal(idDeCuerpo(v), null, JSON.stringify(v));
});
