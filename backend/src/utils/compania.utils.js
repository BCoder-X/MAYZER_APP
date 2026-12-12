const { CAT } = require('../config/db');
const { PLANES } = require('../config/planes');

// ── Contexto comercial de un usuario ─────────────────────────────────────────
// Se arma SIEMPRE desde la BD (consulta de login / perfil), nunca desde datos del cliente.
//   tipo_cuenta: 'PROFESIONAL' (B2C) | 'EMPRESARIAL' (B2B) | null (SUPERVISOR: opera la plataforma).
// Recibe una fila con los alias: compania_id, compania_nombre, compania_tipo, compania_plan, rol_id.
function contextoComercial(fila) {
  if (!fila || fila.rol_id === CAT.rol.SUPERVISOR || !fila.compania_id) {
    return { tipo_cuenta: null, compania_id: null, compania_nombre: null, plan: null, plan_nombre: null };
  }
  return {
    tipo_cuenta: fila.compania_tipo,
    compania_id: fila.compania_id,
    compania_nombre: fila.compania_nombre,
    plan: fila.compania_plan,
    plan_nombre: PLANES[fila.compania_plan]?.nombre ?? null,
  };
}

// Fragmento SQL reutilizable para traer la compañía de un usuario (vía su sede o, si es gerente, directa).
const JOIN_COMPANIA_USUARIO = `
  LEFT JOIN compania co ON co.id = COALESCE(s.compania_id, u.compania_id)`;
const COLUMNAS_COMPANIA = `
  co.id AS compania_id, co.nombre AS compania_nombre, co.tipo AS compania_tipo, co.plan AS compania_plan,
  co.activo AS compania_activa`;

// ── Límites del plan ─────────────────────────────────────────────────────────
// Verifica si la cuenta (sede) puede crear un recurso más. Debe llamarse DENTRO de la transacción que
// inserta el recurso: bloquea la fila de la compañía (FOR UPDATE) para que dos altas simultáneas no
// superen el tope. Devuelve { ok, limite, usados, plan }.
// El conteo se hace con lectura bloqueante (LOCK IN SHARE MODE): ve lo ÚLTIMO confirmado y no la «foto» de la
// transacción, que es lo que permite que dos altas simultáneas se serialicen de verdad.
const CONSULTAS_USO = {
  instructores: 'SELECT COUNT(*) AS n FROM instructor i JOIN usuario u ON u.id = i.usuario_id WHERE u.sede_id = ? AND i.deleted_at IS NULL LOCK IN SHARE MODE',
  cursos: 'SELECT COUNT(*) AS n FROM curso WHERE sede_id = ? AND activo = 1 AND deleted_at IS NULL LOCK IN SHARE MODE',
};
const CLAVE_LIMITE = { instructores: 'maxInstructores', cursos: 'maxCursos' };

async function verificarCupo(conn, sedeId, recurso) {
  const [[comp]] = await conn.execute(
    // Se bloquea la fila de la compañía (y la de la sede): una sola alta a la vez por cuenta.
    `SELECT c.id, c.plan FROM sede s JOIN compania c ON c.id = s.compania_id WHERE s.id = ? FOR UPDATE`, [sedeId]);
  if (!comp) return { ok: false, limite: 0, usados: 0, plan: null, sinCompania: true };
  const limite = PLANES[comp.plan]?.[CLAVE_LIMITE[recurso]] ?? null;
  if (limite === null) return { ok: true, limite: null, usados: null, plan: comp.plan };
  const [[uso]] = await conn.execute(CONSULTAS_USO[recurso], [sedeId]);
  return { ok: uso.n < limite, limite, usados: uso.n, plan: comp.plan };
}

function mensajeLimite(recurso, cupo) {
  const nombrePlan = PLANES[cupo.plan]?.nombre ?? 'actual';
  const etiqueta = recurso === 'instructores' ? 'instructores' : 'cursos activos';
  return `Tu plan ${nombrePlan} permite hasta ${cupo.limite} ${etiqueta} por cuenta y ya los alcanzaste. `
    + 'Contacta con ventas para ampliar tu plan.';
}

// ── Cuentas institucionales (sedes) contratadas ──────────────────────────────
// ¿Puede la compañía vincular una cuenta (sede) más? Bloquea la fila de la compañía (FOR UPDATE): llamar
// dentro de la transacción que crea o reasigna la sede. `excluirSedeId` evita contarse a sí misma al mover.
async function verificarCupoCuenta(conn, companiaId, excluirSedeId = 0) {
  const [[comp]] = await conn.execute(
    'SELECT id, nombre, tipo, plan, cuentas_contratadas, activo FROM compania WHERE id = ? FOR UPDATE', [companiaId]);
  if (!comp) return { ok: false, status: 400, error: 'La compañía seleccionada no existe' };
  if (!comp.activo) return { ok: false, status: 400, error: 'La compañía seleccionada está desactivada' };
  const [[uso]] = await conn.execute(
    'SELECT COUNT(*) AS n FROM sede WHERE compania_id = ? AND id <> ?', [companiaId, excluirSedeId]);
  if (uso.n >= comp.cuentas_contratadas) {
    return { ok: false, status: 409,
      error: `La compañía «${comp.nombre}» ya usa sus ${comp.cuentas_contratadas} cuenta(s) institucional(es) contratadas (plan ${PLANES[comp.plan]?.nombre ?? comp.plan}). Amplía el plan para agregar otra.` };
  }
  return { ok: true, compania: comp };
}

// Compañía que recibirá una cuenta nueva. El SUPERVISOR puede:
//  · indicar `compania_id` (compañía existente: se valida el cupo de cuentas), o
//  · indicar `compania: { nombre, plan }` para crearla en el mismo paso, o
//  · no indicar nada: se crea una compañía «Institucional» con el nombre de la sede (compatibilidad con
//    clientes anteriores a 2.0: toda cuenta queda siempre vinculada a una compañía).
// Devuelve { companiaId } o { status, error }.
async function resolverCompaniaParaCuenta(conn, body, nombreSede) {
  const id = Number(body?.compania_id);
  if (body?.compania_id !== undefined && body?.compania_id !== null && body?.compania_id !== '') {
    if (!Number.isInteger(id) || id <= 0) return { status: 400, error: 'Compañía inválida' };
    const cupo = await verificarCupoCuenta(conn, id);
    return cupo.ok ? { companiaId: id } : { status: cupo.status, error: cupo.error };
  }
  const nueva = body?.compania ?? {};
  const plan = nueva.plan ?? 'INSTITUCIONAL';
  const def = PLANES[plan];
  if (!def) return { status: 400, error: 'Plan inválido' };
  const nombre = (typeof nueva.nombre === 'string' && nueva.nombre.trim()) || nombreSede;
  if (nombre.length > 150) return { status: 400, error: 'El nombre de la compañía admite máximo 150 caracteres' };
  const [r] = await conn.execute(
    'INSERT INTO compania (nombre, tipo, plan, cuentas_contratadas) VALUES (?,?,?,?)',
    [nombre, def.tipoCompania, def.codigo, def.cuentas]);
  return { companiaId: r.insertId, creada: true };
}

module.exports = { verificarCupoCuenta, resolverCompaniaParaCuenta, contextoComercial, JOIN_COMPANIA_USUARIO, COLUMNAS_COMPANIA, verificarCupo, mensajeLimite };
