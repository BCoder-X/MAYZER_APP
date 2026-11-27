/**
 * Privacidad en registros persistentes: enmascarado de correos (correo_log) y redacción de
 * claves sensibles en auditoria_log. Funciones puras: no necesitan base de datos.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { enmascararCorreo, enmascararCorreosEnTexto, SIN_CORREO_VALIDO } = require('../../src/utils/formato.utils');
const { redactarSensibles, REDACTADO } = require('../../src/utils/auditoria.utils');

test('enmascararCorreo: conserva inicial y dominio, oculta el resto', () => {
  assert.equal(enmascararCorreo('maria.lopez@empresa.com'), 'm***@empresa.com');
  assert.equal(enmascararCorreo('  Ana@Sena.edu.co  '), 'A***@Sena.edu.co');
  assert.equal(enmascararCorreo('a@x.co'), 'a***@x.co');
  assert.equal(enmascararCorreo('juan+tag@sub.dominio.org'), 'j***@sub.dominio.org');
  assert.ok(!enmascararCorreo('maria.lopez@empresa.com').includes('maria'));
});

test('enmascararCorreo: lo que no es un correo devuelve vacío (nunca se refleja el texto original)', () => {
  for (const v of ['', '   ', null, undefined, 'no-es-correo', '@sin-local.com', 'dos@@arrobas.com', 'con espacio@x.com', 'a@b.com, c@d.com', '3001234567'])
    assert.equal(enmascararCorreo(v), '', JSON.stringify(v));
  assert.equal(SIN_CORREO_VALIDO, '(sin correo válido)');
});

test('enmascararCorreosEnTexto: enmascara toda dirección dentro de errores SMTP y deja el resto', () => {
  assert.equal(enmascararCorreosEnTexto('550 5.1.1 <ana.ruiz@x.com>: Recipient address rejected'), '550 5.1.1 <a***@x.com>: Recipient address rejected');
  assert.equal(enmascararCorreosEnTexto('copia a bob@y.org y carla@z.net.'), 'copia a b***@y.org y c***@z.net.');
  assert.equal(enmascararCorreosEnTexto('Unexpected socket close'), 'Unexpected socket close');
  assert.equal(enmascararCorreosEnTexto(null), '');
  const sucio = '554 rechazado: "luis.perez@empresa.com"; reintente (lp@otra.co)';
  assert.ok(!/luis\.perez|\blp@/.test(enmascararCorreosEnTexto(sucio)));
});

test('redactarSensibles: oculta contraseñas, hashes, tokens y datos sensibles del aspirante, a cualquier profundidad', () => {
  const r = redactarSensibles({
    nombre_usuario: 'ana', contrasena_hash: '$2b$12$xxx', password: 'p', refresh_token: 't', JWT_SECRET: 's',
    numero_documento: '123', numero_documento_hash: 'h', antecedentes: 'a', medicamentos: 'm', eps: 'e', arl: 'r',
    anidado: { token: 'x', ok: 1, lista: [{ contrasena: 'c', estado_id: 2 }] },
  });
  for (const k of ['contrasena_hash', 'password', 'refresh_token', 'JWT_SECRET', 'numero_documento', 'numero_documento_hash', 'antecedentes', 'medicamentos', 'eps', 'arl'])
    assert.equal(r[k], REDACTADO, k);
  assert.equal(r.nombre_usuario, 'ana');
  assert.deepEqual(r.anidado, { token: REDACTADO, ok: 1, lista: [{ contrasena: REDACTADO, estado_id: 2 }] });
});

test('redactarSensibles: no altera lo que hoy se audita (ids, estados, nombres de campos, fechas)', () => {
  const f = new Date('2026-01-02T03:04:05Z');
  const entrada = { estado_id: 2, grupo_id: 7, motivo_rechazo: 'Falta documento', campos: ['email', 'telefono'], refresh_revocados: 3, en: f, nada: null };
  const salida = redactarSensibles(entrada);
  assert.deepEqual(salida, entrada);
  assert.equal(salida.en, f);                                        // la fecha conserva su tipo
  assert.equal(redactarSensibles(null), null);
  assert.equal(redactarSensibles('texto'), 'texto');
});

test('redactarSensibles: no se rompe con ciclos ni muta la entrada', () => {
  const a = { x: 1, contrasena: 'secreto' }; a.yo = a;
  const r = redactarSensibles(a);
  assert.equal(r.contrasena, REDACTADO);
  assert.equal(a.contrasena, 'secreto');                             // la entrada original no cambia
  assert.doesNotThrow(() => JSON.stringify(r));
});
