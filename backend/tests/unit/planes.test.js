const test = require('node:test');
const assert = require('node:assert/strict');
const { PLANES, CODIGOS_PLAN, planesPublicos } = require('../../src/config/planes');
const { contextoComercial } = require('../../src/utils/compania.utils');
const { alcanceSede, filtroSede } = require('../../src/utils/sede.utils');
const { CAT } = require('../../src/config/db');

test('planes: precios de referencia y cuentas contratadas', () => {
  assert.deepEqual(CODIGOS_PLAN, ['PROFESIONAL', 'INSTITUCIONAL', 'EMPRESARIAL', 'EMPRESARIAL_PLUS', 'CORPORATIVO']);
  assert.deepEqual(CODIGOS_PLAN.map((c) => PLANES[c].precioMensual), [79900, 179900, 799500, 1499000, 2798000]);
  assert.deepEqual(CODIGOS_PLAN.map((c) => PLANES[c].cuentas), [1, 1, 5, 10, 20]);
});

test('planes: solo el Profesional (B2C) limita instructores y cursos', () => {
  assert.equal(PLANES.PROFESIONAL.segmento, 'B2C');
  assert.equal(PLANES.PROFESIONAL.maxInstructores, 2);
  assert.equal(PLANES.PROFESIONAL.maxCursos, 3);
  for (const c of CODIGOS_PLAN.filter((x) => x !== 'PROFESIONAL')) {
    assert.equal(PLANES[c].segmento, 'B2B');
    assert.equal(PLANES[c].maxInstructores, null);
    assert.equal(PLANES[c].maxCursos, null);
  }
});

test('planes: precio por cuenta con descuento por volumen', () => {
  const p = Object.fromEntries(planesPublicos().map((x) => [x.codigo, x.precioPorCuenta]));
  assert.deepEqual(p, { PROFESIONAL: 79900, INSTITUCIONAL: 179900, EMPRESARIAL: 159900, EMPRESARIAL_PLUS: 149900, CORPORATIVO: 139900 });
});

test('contextoComercial: el tipo de cuenta sale de la compañía; el supervisor no tiene', () => {
  const fila = { rol_id: CAT.rol.ADMIN, compania_id: 7, compania_nombre: 'ACME', compania_tipo: 'EMPRESARIAL', compania_plan: 'EMPRESARIAL' };
  assert.deepEqual(contextoComercial(fila), { tipo_cuenta: 'EMPRESARIAL', compania_id: 7, compania_nombre: 'ACME', plan: 'EMPRESARIAL', plan_nombre: 'Empresarial' });
  assert.equal(contextoComercial({ ...fila, compania_tipo: 'PROFESIONAL', compania_plan: 'PROFESIONAL' }).tipo_cuenta, 'PROFESIONAL');
  assert.equal(contextoComercial({ ...fila, rol_id: CAT.rol.SUPERVISOR }).tipo_cuenta, null);
  assert.equal(contextoComercial(null).tipo_cuenta, null);
});

test('alcance de sede: un usuario sin sede (gerente) nunca queda «sin filtro»', () => {
  const req = { usuario: { rol_id: CAT.rol.GERENTE, sede_id: null }, query: { sede_id: '3' } };
  assert.deepEqual(alcanceSede(req), { global: false, sedeId: 0 });
  const params = [];
  assert.equal(filtroSede(req, 's.id', params), ' AND s.id = ?');
  assert.deepEqual(params, [0]);
  // el supervisor sigue con alcance global
  assert.deepEqual(alcanceSede({ usuario: { rol_id: CAT.rol.SUPERVISOR }, query: {} }), { global: true, sedeId: null });
});
