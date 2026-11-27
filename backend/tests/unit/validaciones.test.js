// Pruebas unitarias de validaciones de entrada (Fase 11). No requieren base de datos ni servidor.
const test = require('node:test');
const assert = require('node:assert/strict');
const { errorPasswordNueva, validarFormaSolicitud } = require('../../src/utils/validacion.reglas');
const { normalizarPaginacion, construirFiltroPeriodo } = require('../../src/utils/db.utils');

const solicitud = () => ({
  sede_id: 1, ciudad_sede_id: 1, curso_id: 1, tipo_entidad: 'empresa',
  empresa: { nombre: 'Empresa', nit: '900', email: 'e@x.co', telefono: '3001234567', ciudad_id: 1 },
  aspirantes: [{ nombre1: 'Ana', apellido1: 'Perez', numero_documento: '123', email: 'a@x.co', telefono: '3001234567',
    fecha_nacimiento: '2000-01-01', contacto: { nombre: 'M', telefono: '3001234567' }, laboral: { nivel_academico: 'Bachiller' } }],
});

test('contraseñas: acepta letra+número de 8 a 72 bytes y rechaza el resto', () => {
  assert.equal(errorPasswordNueva('ClaveSegura1'), null);
  for (const mala of ['corta1', 'sololetrasaaaa', '1234567890', 12345678, ['a1b2c3d4e5'], { a: 1 }, null, undefined, 'a1'.repeat(40)]) {
    assert.ok(errorPasswordNueva(mala), `debía rechazar ${JSON.stringify(mala)?.slice(0, 20)}`);
  }
});

test('solicitud pública: una solicitud correcta no devuelve error', () => {
  assert.equal(validarFormaSolicitud(solicitud()), null);
});

test('solicitud pública: tipos inesperados se rechazan (nunca lanzan excepción)', () => {
  const variantes = [
    null, [], 'x', 42, { ...solicitud(), empresa: 5 },
    (() => { const d = solicitud(); d.empresa.nombre = ['a']; return d; })(),
    (() => { const d = solicitud(); d.empresa.nit = { a: 1 }; return d; })(),
    (() => { const d = solicitud(); d.empresa.telefono = 3001234567; return d; })(),
    (() => { const d = solicitud(); d.aspirantes = 'abc'; return d; })(),
    (() => { const d = solicitud(); d.aspirantes = [null]; return d; })(),
    (() => { const d = solicitud(); d.aspirantes[0].nombre1 = 7; return d; })(),
    (() => { const d = solicitud(); d.aspirantes[0].contacto = 'x'; return d; })(),
    (() => { const d = solicitud(); d.curso_id = { $gt: 0 }; return d; })(),
    (() => { const d = solicitud(); d.curso_id = '1 OR 1=1'; return d; })(),
    (() => { const d = solicitud(); d.sede_id = [1, 2]; return d; })(),
    (() => { const d = solicitud(); d.aspirantes[0].fecha_nacimiento = '2000-13-45'; return d; })(),
    (() => { const d = solicitud(); d.aspirantes[0].medico = { antecedentes: 'x'.repeat(5000) }; return d; })(),
    (() => { const d = solicitud(); d.empresa.nombre = 'E'.repeat(5000); return d; })(),
  ];
  for (const v of variantes) assert.ok(validarFormaSolicitud(v), `debía rechazar ${JSON.stringify(v)?.slice(0, 60)}`);
});

test('solicitud pública: los topes de bytes de campos cifrados cuentan bytes, no caracteres', () => {
  const d = solicitud(); d.aspirantes[0].medico = { eps: 'ñ'.repeat(150) }; // 300 bytes > 200
  assert.ok(validarFormaSolicitud(d));
});

test('paginación: siempre enteros finitos y acotados', () => {
  for (const q of [{}, { limit: 'abc', page: 'xyz' }, { limit: '1e999', page: '1.5' }, { limit: '-5', page: '-3' }, { limit: [1], page: {} }, { limit: '10', page: '1000000000' }]) {
    const p = normalizarPaginacion(q);
    for (const k of ['limit', 'offset', 'pagina']) assert.ok(Number.isInteger(p[k]) && p[k] >= 0, `${k} inválido para ${JSON.stringify(q)}: ${p[k]}`);
    assert.ok(p.limit >= 1 && p.limit <= 500);
  }
  assert.deepEqual(normalizarPaginacion({ page: '3', limit: '10' }), { limit: 10, offset: 20, pagina: 3 });
});

test('filtro de periodo: años y meses no válidos se ignoran en lugar de generar SQL inválido', () => {
  assert.deepEqual(construirFiltroPeriodo('abc', '5'), { filtro: '', params: [] });
  assert.deepEqual(construirFiltroPeriodo('2026', '99').params, ['2026-01-01', '2027-01-01']);
  assert.deepEqual(construirFiltroPeriodo('2026', '2').params, ['2026-02-01', '2026-03-01']);
  assert.deepEqual(construirFiltroPeriodo('', ''), { filtro: '', params: [] });
});
