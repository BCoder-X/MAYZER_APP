const bcrypt = require('bcryptjs');
const { pool, CAT }          = require('../config/db');
const { handleError }        = require('../utils/response.utils');
const { registrarAuditoria } = require('../middleware/audit.middleware');
const { errorPasswordNueva } = require('../utils/validacion.reglas');
const { enteroPositivo }     = require('../utils/sede.utils');
const { verificarCupoCuenta }  = require('../utils/compania.utils');
const { obtenerPlan, listarPlanes } = require('../utils/plan.utils');

// Gestión de COMPAÑÍAS (clientes de MAYZER). Solo el SUPERVISOR (operador de la plataforma).
//  · Una compañía agrupa cuentas institucionales (sedes) según su plan.
//  · El gerente empresarial (rol GERENTE) es un usuario SIN sede, ligado a UNA compañía, que solo consulta.
//  · No hay cobro automático: el plan es el registro de lo contratado y fija los límites.

const RE_SOLO_LETRAS = /^[a-zA-ZÁÉÍÓÚÑÜáéíóúñü\s]+$/;
const RE_USUARIO     = /^[a-zA-Z0-9._-]{3,50}$/;
const RE_EMAIL       = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const limpiar = (v) => (typeof v === 'string' ? v.trim() : '');

const auditar = (req, operacion, id, datoAntes, datoDespues) => registrarAuditoria({
  tabla: 'compania', operacion, registroId: id, usuarioId: req.usuario.id, sedeId: null, datoAntes, datoDespues, req,
});

async function listar(req, res) {
  try {
    const [filas] = await pool.execute(
      `SELECT co.id, co.nombre, co.tipo, co.plan, pl.nombre AS plan_nombre, pl.activo AS plan_activo,
              co.cuentas_contratadas, co.activo, co.created_at,
              (SELECT COUNT(*) FROM sede s WHERE s.compania_id = co.id) AS cuentas_usadas,
              g.id AS gerente_id, g.nombre_completo AS gerente_nombre, g.nombre_usuario AS gerente_usuario,
              g.email AS gerente_email, g.activo AS gerente_activo
       FROM compania co
       LEFT JOIN plan pl ON pl.codigo = co.plan
       LEFT JOIN usuario g ON g.compania_id = co.id AND g.rol_id = ?
       ORDER BY co.nombre, co.id`, [CAT.rol.GERENTE]);
    res.json(filas.map((f) => ({ ...f, plan_nombre: f.plan_nombre ?? f.plan })));
  } catch (e) { handleError(res, e, 'listar companias', 'Error al cargar las compañías'); }
}

async function crear(req, res) {
  const nombre = limpiar(req.body?.nombre);
  if (!nombre) return res.status(400).json({ error: 'El nombre de la compañía es obligatorio' });
  if (nombre.length > 150) return res.status(400).json({ error: 'El nombre admite máximo 150 caracteres' });
  try {
    const def = await obtenerPlan(pool, req.body?.plan);
    if (!def || !def.activo) {
      const opciones = (await listarPlanes(pool, { soloActivos: true })).map((p) => p.codigo).join(', ');
      return res.status(400).json({ error: `Plan inválido o no disponible. Opciones: ${opciones}` });
    }
    const [r] = await pool.execute(
      'INSERT INTO compania (nombre, tipo, plan, cuentas_contratadas) VALUES (?,?,?,?)',
      [nombre, def.segmento === 'B2C' ? 'PROFESIONAL' : 'EMPRESARIAL', def.codigo, def.cuentas]);
    await auditar(req, 'CREATE', r.insertId, null, { nombre, plan: def.codigo });
    res.status(201).json({ id: r.insertId, mensaje: 'Compañía creada' });
  } catch (e) { handleError(res, e, 'crear compania', 'Error al crear la compañía'); }
}

// PATCH /:id  { nombre?, plan? }  — cambiar de plan nunca deja menos cuentas que las ya vinculadas.
async function actualizar(req, res) {
  const id = enteroPositivo(req.params.id);
  if (!id) return res.status(400).json({ error: 'Compañía inválida' });
  const nombre = req.body?.nombre === undefined ? undefined : limpiar(req.body.nombre);
  const plan = req.body?.plan;
  if (nombre === undefined && plan === undefined) return res.status(400).json({ error: 'Indica el nombre o el plan a cambiar' });
  if (nombre !== undefined && (!nombre || nombre.length > 150)) return res.status(400).json({ error: 'Nombre de compañía inválido' });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[actual]] = await conn.execute('SELECT * FROM compania WHERE id = ? FOR UPDATE', [id]);
    if (!actual) { await conn.rollback(); return res.status(404).json({ error: 'Compañía no encontrada' }); }
    const def = await obtenerPlan(conn, plan ?? actual.plan);
    if (!def) { await conn.rollback(); return res.status(400).json({ error: 'Plan inválido' }); }
    // Solo se puede ASIGNAR un plan visible; conservar el actual (aunque luego se haya ocultado) siempre se permite.
    if (plan !== undefined && plan !== actual.plan && !def.activo) {
      await conn.rollback();
      return res.status(400).json({ error: 'Plan inválido o no disponible' });
    }
    if (plan !== undefined && plan !== actual.plan) {
      const [[{ n }]] = await conn.execute('SELECT COUNT(*) AS n FROM sede WHERE compania_id = ?', [id]);
      if (n > def.cuentas) {
        await conn.rollback();
        return res.status(409).json({ error: `El plan ${def.nombre} permite ${def.cuentas} cuenta(s) y la compañía ya tiene ${n}. Mueve cuentas a otra compañía primero.` });
      }
      const [[{ g }]] = await conn.execute('SELECT COUNT(*) AS g FROM usuario WHERE compania_id = ? AND rol_id = ?', [id, CAT.rol.GERENTE]);
      if (def.segmento === 'B2C' && g > 0) {
        await conn.rollback();
        return res.status(409).json({ error: 'El plan Profesional (B2C) no tiene gerente empresarial: desactiva o retira el gerente antes de cambiar de plan' });
      }
    }
    await conn.execute(
      'UPDATE compania SET nombre = ?, tipo = ?, plan = ?, cuentas_contratadas = ? WHERE id = ?',
      // Si NO se cambia de plan se conserva lo contratado (el SUPERVISOR puede haber editado el paquete después).
      [nombre ?? actual.nombre, def.segmento === 'B2C' ? 'PROFESIONAL' : 'EMPRESARIAL', def.codigo,
        plan !== undefined && plan !== actual.plan ? def.cuentas : actual.cuentas_contratadas, id]);
    await conn.commit();
    await auditar(req, 'UPDATE', id, { nombre: actual.nombre, plan: actual.plan }, { nombre: nombre ?? actual.nombre, plan: def.codigo });
    res.json({ mensaje: 'Compañía actualizada' });
  } catch (e) {
    await conn.rollback();
    handleError(res, e, 'actualizar compania', 'Error al actualizar la compañía');
  } finally { conn.release(); }
}

// Activar / desactivar compañía: al desactivar, todas sus cuentas (sedes y gerente) pierden el acceso al instante.
function cambiarEstado(activo) {
  return async (req, res) => {
    const id = enteroPositivo(req.params.id);
    if (!id) return res.status(400).json({ error: 'Compañía inválida' });
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [[c]] = await conn.execute('SELECT id, activo FROM compania WHERE id = ? FOR UPDATE', [id]);
      if (!c) { await conn.rollback(); return res.status(404).json({ error: 'Compañía no encontrada' }); }
      await conn.execute('UPDATE compania SET activo = ? WHERE id = ?', [activo ? 1 : 0, id]);
      if (!activo) {
        await conn.execute(
          `UPDATE refresh_tokens rt JOIN usuario u ON u.id = rt.usuario_id
           LEFT JOIN sede s ON s.id = u.sede_id
           SET rt.revocado = 1 WHERE s.compania_id = ? OR u.compania_id = ?`, [id, id]);
      }
      await conn.commit();
      await auditar(req, activo ? 'ACTIVAR' : 'DESACTIVAR', id);
      res.json({ mensaje: activo ? 'Compañía activada' : 'Compañía desactivada' });
    } catch (e) {
      await conn.rollback();
      handleError(res, e, 'estado compania', 'Error al cambiar el estado de la compañía');
    } finally { conn.release(); }
  };
}

// PATCH /cuentas/:sedeId  { compania_id } — vincula una cuenta institucional existente a otra compañía.
async function moverCuenta(req, res) {
  const sedeId = enteroPositivo(req.params.sedeId);
  const destino = enteroPositivo(req.body?.compania_id);
  if (!sedeId || !destino) return res.status(400).json({ error: 'Cuenta o compañía inválida' });
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[sede]] = await conn.execute('SELECT id, compania_id FROM sede WHERE id = ? FOR UPDATE', [sedeId]);
    if (!sede) { await conn.rollback(); return res.status(404).json({ error: 'Cuenta institucional no encontrada' }); }
    if (sede.compania_id === destino) { await conn.rollback(); return res.status(409).json({ error: 'La cuenta ya pertenece a esa compañía' }); }
    const cupo = await verificarCupoCuenta(conn, destino, sedeId);
    if (!cupo.ok) { await conn.rollback(); return res.status(cupo.status).json({ error: cupo.error }); }
    await conn.execute('UPDATE sede SET compania_id = ? WHERE id = ?', [destino, sedeId]);
    await conn.commit();
    await registrarAuditoria({ tabla: 'sede', operacion: 'CAMBIO_COMPANIA', registroId: sedeId, usuarioId: req.usuario.id,
      sedeId, datoAntes: { compania_id: sede.compania_id }, datoDespues: { compania_id: destino }, req });
    res.json({ mensaje: 'Cuenta vinculada a la nueva compañía' });
  } catch (e) {
    await conn.rollback();
    handleError(res, e, 'mover cuenta', 'Error al mover la cuenta');
  } finally { conn.release(); }
}

// POST /:id/gerente — crea el gerente empresarial (uno por compañía; solo compañías EMPRESARIAL).
async function crearGerente(req, res) {
  const id = enteroPositivo(req.params.id);
  if (!id) return res.status(400).json({ error: 'Compañía inválida' });
  const nombre_completo = limpiar(req.body?.nombre_completo);
  const nombre_usuario  = limpiar(req.body?.nombre_usuario);
  const email           = limpiar(req.body?.email);
  const contrasena      = limpiar(req.body?.contrasena);
  if (!nombre_completo || !nombre_usuario || !email || !contrasena) {
    return res.status(400).json({ error: 'Nombre, usuario, correo y contraseña son obligatorios' });
  }
  if (nombre_completo.length > 150 || !RE_SOLO_LETRAS.test(nombre_completo)) return res.status(400).json({ error: 'El nombre solo debe contener letras (máx. 150)' });
  if (!RE_USUARIO.test(nombre_usuario)) return res.status(400).json({ error: 'El usuario debe tener 3-50 caracteres (letras, números, . _ -)' });
  if (email.length > 150 || !RE_EMAIL.test(email)) return res.status(400).json({ error: 'Correo electrónico inválido' });
  const falloPass = errorPasswordNueva(contrasena);
  if (falloPass) return res.status(400).json({ error: falloPass });

  const conn = await pool.getConnection();
  try {
    const hash = await bcrypt.hash(contrasena, 12);
    await conn.beginTransaction();
    const [[c]] = await conn.execute('SELECT id, tipo FROM compania WHERE id = ? FOR UPDATE', [id]);
    if (!c) { await conn.rollback(); return res.status(404).json({ error: 'Compañía no encontrada' }); }
    if (c.tipo !== 'EMPRESARIAL') {
      await conn.rollback();
      return res.status(409).json({ error: 'Solo las compañías empresariales (B2B) tienen gerente empresarial' });
    }
    const [r] = await conn.execute(
      'INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id, compania_id) VALUES (?,?,?,?,?,NULL,?)',
      [nombre_completo, nombre_usuario, email, hash, CAT.rol.GERENTE, id]);
    await conn.commit();
    await registrarAuditoria({ tabla: 'usuario', operacion: 'CREATE', registroId: r.insertId, usuarioId: req.usuario.id,
      sedeId: null, datoDespues: { rol: 'GERENTE', compania_id: id, nombre_usuario }, req });
    res.status(201).json({ id: r.insertId, mensaje: 'Gerente empresarial creado' });
  } catch (e) {
    await conn.rollback();
    if (e.code === 'ER_DUP_ENTRY') {
      if ((e.sqlMessage || '').includes('uq_usuario_gerente_compania')) return res.status(409).json({ error: 'Esta compañía ya tiene un gerente empresarial' });
      return res.status(400).json({ error: 'El usuario o el correo ya existen' });
    }
    handleError(res, e, 'crear gerente', 'Error al crear el gerente empresarial');
  } finally { conn.release(); }
}

// Localiza al gerente de una compañía (solo ese rol: este controlador no toca otras cuentas).
async function gerenteDe(req, res) {
  const id = enteroPositivo(req.params.id);
  if (!id) { res.status(400).json({ error: 'Compañía inválida' }); return null; }
  const [[g]] = await pool.execute('SELECT id FROM usuario WHERE compania_id = ? AND rol_id = ?', [id, CAT.rol.GERENTE]);
  if (!g) { res.status(404).json({ error: 'La compañía no tiene gerente empresarial' }); return null; }
  return g;
}

function estadoGerente(activo) {
  return async (req, res) => {
    try {
      const g = await gerenteDe(req, res); if (!g) return;
      await pool.execute('UPDATE usuario SET activo = ? WHERE id = ?', [activo ? 1 : 0, g.id]);
      if (!activo) await pool.execute('UPDATE refresh_tokens SET revocado = 1 WHERE usuario_id = ?', [g.id]);
      await registrarAuditoria({ tabla: 'usuario', operacion: activo ? 'ACTIVAR' : 'DESACTIVAR', registroId: g.id,
        usuarioId: req.usuario.id, sedeId: null, req });
      res.json({ mensaje: activo ? 'Gerente activado' : 'Gerente desactivado' });
    } catch (e) { handleError(res, e, 'estado gerente', 'Error al actualizar el gerente'); }
  };
}

async function passwordGerente(req, res) {
  try {
    const g = await gerenteDe(req, res); if (!g) return;
    const contrasena = limpiar(req.body?.contrasena);
    const falloPass = errorPasswordNueva(contrasena);
    if (falloPass) return res.status(400).json({ error: falloPass });
    await pool.execute('UPDATE usuario SET contrasena_hash = ? WHERE id = ?', [await bcrypt.hash(contrasena, 12), g.id]);
    await pool.execute('UPDATE refresh_tokens SET revocado = 1 WHERE usuario_id = ?', [g.id]);
    await registrarAuditoria({ tabla: 'usuario', operacion: 'CAMBIO_PASSWORD', registroId: g.id, usuarioId: req.usuario.id, sedeId: null, req });
    res.json({ mensaje: 'Contraseña actualizada correctamente' });
  } catch (e) { handleError(res, e, 'password gerente', 'Error al cambiar la contraseña'); }
}

module.exports = {
  listar, crear, actualizar,
  activar: cambiarEstado(true), desactivar: cambiarEstado(false),
  moverCuenta, crearGerente,
  activarGerente: estadoGerente(true), desactivarGerente: estadoGerente(false), passwordGerente,
};
