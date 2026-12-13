const test = require('node:test');
const assert = require('node:assert/strict');
const { PLANES_PREDETERMINADOS, PLANES_PROTEGIDOS } = require('../../src/config/planes');
const { formatearPlan, validarPlan, parsearCaracteristicas } = require('../../src/utils/plan.utils');
const { contextoComercial } = require('../../src/utils/compania.utils');
const { alcanceSede, filtroSede } = require('../../src/utils/sede.utils');
const { normalizarTipoEntidad, etiquetaTipoEntidad } = require('../../src/utils/tipoEntidad.utils');
const { TIPOS_ENTIDAD_PUBLICOS, validarEmpresa } = require('../../src/utils/validacion.reglas');
const { CAT } = require('../../src/config/db');

const fila = (p) => ({ codigo: p.codigo, nombre: p.nombre, segmento: p.segmento, precio_mensual: p.precioMensual, cuentas: p.cuentas,
  max_instructores: p.maxInstructores, max_cursos: p.maxCursos, descripcion: p.descripcion, caracteristicas: JSON.stringify(p.caracteristicas),
  destacado: p.destacado, activo: 1, predeterminado: 1, companias_usando: 0 });

test('planes predeterminados: precios de referencia y cuentas', () => {
  assert.deepEqual(PLANES_PREDETERMINADOS.map((p) => p.codigo), ['PROFESIONAL', 'INSTITUCIONAL', 'EMPRESARIAL', 'EMPRESARIAL_PLUS', 'CORPORATIVO']);
  assert.deepEqual(PLANES_PREDETERMINADOS.map((p) => p.precioMensual), [79900, 179900, 799500, 1499000, 2798000]);
  assert.deepEqual(PLANES_PREDETERMINADOS.map((p) => p.cuentas), [1, 1, 5, 10, 20]);
  assert.deepEqual(PLANES_PROTEGIDOS, ['PROFESIONAL', 'INSTITUCIONAL']);
});

test('planes predeterminados: solo el Profesional (B2C) limita instructores y cursos', () => {
  const p = Object.fromEntries(PLANES_PREDETERMINADOS.map((x) => [x.codigo, x]));
  assert.equal(p.PROFESIONAL.segmento, 'B2C');
  assert.equal(p.PROFESIONAL.maxInstructores, 2);
  assert.equal(p.PROFESIONAL.maxCursos, 3);
  for (const x of PLANES_PREDETERMINADOS.filter((y) => y.codigo !== 'PROFESIONAL')) {
    assert.equal(x.segmento, 'B2B'); assert.equal(x.maxInstructores, null); assert.equal(x.maxCursos, null);
  }
});

test('formatearPlan: precio por cuenta (descuento por volumen) y tipo de compañía', () => {
  const f = Object.fromEntries(PLANES_PREDETERMINADOS.map((p) => [p.codigo, formatearPlan(fila(p))]));
  assert.deepEqual(Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.precioPorCuenta])),
    { PROFESIONAL: 79900, INSTITUCIONAL: 179900, EMPRESARIAL: 159900, EMPRESARIAL_PLUS: 149900, CORPORATIVO: 139900 });
  assert.equal(f.PROFESIONAL.tipoCompania, 'PROFESIONAL');
  assert.equal(f.EMPRESARIAL.tipoCompania, 'EMPRESARIAL');
});

test('formatearPlan: los límites numéricos se anteponen a las características (nunca se contradicen)', () => {
  const pro = formatearPlan(fila(PLANES_PREDETERMINADOS[0]));
  assert.deepEqual(pro.caracteristicas.slice(0, 2), ['Hasta 2 instructores', 'Hasta 3 cursos activos']);
  assert.equal(pro.caracteristicas.includes('Una cuenta individual'), true);
  const uno = formatearPlan({ ...fila(PLANES_PREDETERMINADOS[1]), max_instructores: 1, max_cursos: 1, caracteristicas: '[]' });
  assert.deepEqual(uno.caracteristicas, ['Hasta 1 instructor', 'Hasta 1 curso activo']);
  const completo = formatearPlan(fila(PLANES_PREDETERMINADOS[2]), { completo: true });
  assert.equal(completo.predeterminado, true); assert.equal(completo.protegido, false); assert.equal(completo.companiasUsando, 0);
  assert.equal(formatearPlan(fila(PLANES_PREDETERMINADOS[2])).protegido, undefined);   // la vista pública no expone administración
});

test('parsearCaracteristicas: tolera datos corruptos', () => {
  assert.deepEqual(parsearCaracteristicas('["a"," b ",""]'), ['a', 'b']);
  assert.deepEqual(parsearCaracteristicas('no es json'), []);
  assert.deepEqual(parsearCaracteristicas(null), []);
});

test('validarPlan: crear un paquete exige nombre, precio y cuentas válidos', () => {
  assert.deepEqual(Object.keys(validarPlan({}, { creacion: true }).errores).sort(), ['cuentas', 'nombre', 'precioMensual']);
  const ok = validarPlan({ nombre: ' Paquete  7 ', precioMensual: '1100000', cuentas: 7, caracteristicas: 'Uno\n\n  Dos  \n' }, { creacion: true });
  assert.deepEqual(ok.errores, {});
  assert.equal(ok.datos.nombre, 'Paquete 7'); assert.equal(ok.datos.precio_mensual, 1100000); assert.equal(ok.datos.cuentas, 7);
  assert.equal(ok.datos.caracteristicas, JSON.stringify(['Uno', 'Dos']));
});

test('validarPlan: rechaza valores fuera de rango y no acepta campos de administración', () => {
  for (const cuentas of [0, -3, 1001, 2.5, 'abc']) assert.ok(validarPlan({ nombre: 'X1', precioMensual: 10, cuentas }, { creacion: true }).errores.cuentas, `cuentas=${cuentas}`);
  for (const precio of [0, -1, 1e10, 1.5, 'gratis']) assert.ok(validarPlan({ nombre: 'X1', precioMensual: precio, cuentas: 2 }, { creacion: true }).errores.precioMensual, `precio=${precio}`);
  assert.ok(validarPlan({ caracteristicas: Array(16).fill('x') }, { creacion: false }).errores.caracteristicas);
  assert.ok(validarPlan({ caracteristicas: ['x'.repeat(121)] }, { creacion: false }).errores.caracteristicas);
  assert.ok(validarPlan({ maxCursos: 0 }, { creacion: false }).errores.maxCursos);
  assert.equal(validarPlan({ maxCursos: '' }, { creacion: false }).datos.max_cursos, null);   // vacío = sin tope
  const d = validarPlan({ nombre: 'Nuevo', codigo: 'HACK', segmento: 'B2C', predeterminado: true }, { creacion: false }).datos;
  assert.deepEqual(Object.keys(d), ['nombre']);   // codigo / segmento / predeterminado jamás vienen del cliente
});

test('contextoComercial: el tipo de cuenta sale de la compañía y el nombre del plan del catálogo', () => {
  const f = { rol_id: CAT.rol.ADMIN, compania_id: 7, compania_nombre: 'ACME', compania_tipo: 'EMPRESARIAL', compania_plan: 'PAQUETE_7', plan_nombre: 'Paquete 7' };
  assert.deepEqual(contextoComercial(f), { tipo_cuenta: 'EMPRESARIAL', compania_id: 7, compania_nombre: 'ACME', plan: 'PAQUETE_7', plan_nombre: 'Paquete 7' });
  assert.equal(contextoComercial({ ...f, compania_tipo: 'PROFESIONAL' }).tipo_cuenta, 'PROFESIONAL');
  assert.equal(contextoComercial({ ...f, rol_id: CAT.rol.SUPERVISOR }).tipo_cuenta, null);
  assert.equal(contextoComercial(null).tipo_cuenta, null);
});

test('alcance de sede: un usuario sin sede (gerente) nunca queda «sin filtro»', () => {
  const req = { usuario: { rol_id: CAT.rol.GERENTE, sede_id: null }, query: { sede_id: '3' } };
  assert.deepEqual(alcanceSede(req), { global: false, sedeId: 0 });
  const params = [];
  assert.equal(filtroSede(req, 's.id', params), ' AND s.id = ?');
  assert.deepEqual(params, [0]);
  assert.deepEqual(alcanceSede({ usuario: { rol_id: CAT.rol.SUPERVISOR }, query: {} }), { global: true, sedeId: null });
});

test('tipo de solicitante: Empresa, Institución e Independiente; «grupo SENA» se traduce', () => {
  assert.deepEqual(TIPOS_ENTIDAD_PUBLICOS, ['empresa', 'institucion', 'persona']);
  assert.equal(normalizarTipoEntidad('grupo SENA'), 'institucion');
  assert.equal(normalizarTipoEntidad('empresa'), 'empresa');
  assert.deepEqual(['empresa', 'institucion', 'persona', 'grupo SENA'].map(etiquetaTipoEntidad), ['Empresa', 'Institución', 'Independiente', 'Institución']);
  const emp = { nombre: 'Colegio X', nombre_contacto: 'Ana Pérez', nit: '900', email: 'a@b.co', telefono: '3001234567', ciudad_id: 1 };
  assert.equal(validarEmpresa(emp, 'institucion', [{}]), null);
  assert.equal(validarEmpresa(emp, 'grupo SENA', [{}]), 'Tipo de registro inválido');   // el controlador lo normaliza antes
});
