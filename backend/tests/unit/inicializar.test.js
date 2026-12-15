const test = require('node:test');
const assert = require('node:assert/strict');
const { leerSuperAdmin } = require('../../src/scripts/inicializar');

const OK = { SUPERADMIN_USUARIO: 'superadmin', SUPERADMIN_EMAIL: 'Admin@Empresa.co', SUPERADMIN_NOMBRE: 'Ana Pérez', SUPERADMIN_PASSWORD: 'UnaClave-Fuerte-2026' };

test('superadmin inicial: sin variables se omite (no es un error)', () => {
  assert.equal(leerSuperAdmin({}).estado, 'omitido');
  assert.equal(leerSuperAdmin({ SUPERADMIN_USUARIO: '  ', SUPERADMIN_PASSWORD: '' }).estado, 'omitido');
});

test('superadmin inicial: variables incompletas se informan por nombre', () => {
  const r = leerSuperAdmin({ SUPERADMIN_USUARIO: 'root', SUPERADMIN_EMAIL: 'a@b.co' });
  assert.equal(r.estado, 'incompleto');
  assert.match(r.errores[0], /SUPERADMIN_NOMBRE.*SUPERADMIN_PASSWORD/);
});

test('superadmin inicial: valores válidos (el correo se normaliza a minúsculas y no se expone la clave en errores)', () => {
  const r = leerSuperAdmin(OK);
  assert.equal(r.estado, 'ok');
  assert.equal(r.datos.email, 'admin@empresa.co');
  assert.equal(r.datos.usuario, 'superadmin');
});

test('superadmin inicial: rechaza usuario, correo, nombre y clave inválidos', () => {
  const malos = [
    [{ SUPERADMIN_USUARIO: 'ab' }, /SUPERADMIN_USUARIO/],
    [{ SUPERADMIN_USUARIO: 'con espacios' }, /SUPERADMIN_USUARIO/],
    [{ SUPERADMIN_EMAIL: 'no-es-correo' }, /SUPERADMIN_EMAIL no es un correo/],
    [{ SUPERADMIN_EMAIL: 'admin@mayzer.test' }, /demostración/],
    [{ SUPERADMIN_NOMBRE: 'x'.repeat(151) }, /SUPERADMIN_NOMBRE/],
    [{ SUPERADMIN_PASSWORD: '123' }, /SUPERADMIN_PASSWORD/],
    [{ SUPERADMIN_PASSWORD: 'soloLetrasSinNumero' }, /SUPERADMIN_PASSWORD/],
    [{ SUPERADMIN_PASSWORD: 'a1'.repeat(40) }, /SUPERADMIN_PASSWORD/],
  ];
  for (const [cambio, patron] of malos) {
    const r = leerSuperAdmin({ ...OK, ...cambio });
    assert.equal(r.estado, 'invalido', JSON.stringify(cambio));
    assert.match(r.errores.join(' | '), patron);
    assert.ok(!r.errores.join(' ').includes('UnaClave-Fuerte-2026'));   // jamás se imprime la clave
  }
});
