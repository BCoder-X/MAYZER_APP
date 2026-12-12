const bcrypt = require('bcryptjs');
const { pool, CAT }          = require('../config/db');
const { handleError }        = require('../utils/response.utils');
const { registrarAuditoria } = require('../middleware/audit.middleware');
const { errorPasswordNueva } = require('../utils/validacion.reglas');
const { alcanceSede, esSupervisor, enteroPositivo, sincronizarEstadoSede } = require('../utils/sede.utils');
const { idDeCuerpo } = require('../utils/ubicacion.utils');
const { resolverCompaniaParaCuenta } = require('../utils/compania.utils');

// Gestión de cuentas ADMIN. Regla de negocio: cada sede tiene UN único administrador.
//  · Solo el SUPERVISOR crea administradores, y siempre junto con su sede nueva
//    (sede + usuario en una sola transacción).
//  · ADMIN: ve/gestiona (nombre, contraseña) solo las cuentas ADMIN de SU sede.
//  · SUPERVISOR: cuentas ADMIN de cualquier sede.
// Nadie crea SUPERVISOR desde la API, y el rol del usuario nuevo lo fija el
// servidor (siempre ADMIN): el cliente no puede escalar privilegios.
// El estado de la sede sigue al del administrador: sin administrador activo, la
// sede queda inactiva (no recibe solicitudes) y se recupera al reactivarlo.

const RE_SOLO_LETRAS = /^[a-zA-ZÁÉÍÓÚÑÜáéíóúñü\s]+$/;
const RE_USUARIO     = /^[a-zA-Z0-9._-]{3,50}$/;
const RE_EMAIL       = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RE_TELEFONO   = /^[0-9+()\-\s]{7,20}$/;

// Los permisos de gestión de cuentas son sensibles: se revalida al actor contra la
// BD (no basta con los claims del token, que pueden tener hasta 15 min de antigüedad).
async function actorVigente(req) {
  const [[u]] = await pool.execute(
    `SELECT u.activo, u.rol_id, u.sede_id, s.activo AS sede_activa
     FROM usuario u LEFT JOIN sede s ON s.id = u.sede_id WHERE u.id = ?`,
    [req.usuario.id]
  );
  if (!u || !u.activo || u.rol_id !== req.usuario.rol_id) return false;
  if (u.rol_id === CAT.rol.SUPERVISOR) return true;
  return u.sede_id === req.usuario.sede_id && !!u.sede_activa;
}

async function listar(req, res) {
  try {
    const params = [CAT.rol.ADMIN];
    let cond = '';
    const { sedeId } = alcanceSede(req);
    if (sedeId != null) { cond = ' AND u.sede_id = ?'; params.push(sedeId); }

    const [filas] = await pool.execute(
      `SELECT u.id, u.nombre_completo, u.nombre_usuario, u.email,
              u.activo, u.ultimo_login, u.created_at,
              r.nombre AS rol, u.sede_id, s.nombre AS sede_nombre, c.nombre AS ciudad_nombre,
              c.pais, s.direccion AS sede_direccion, s.telefono AS sede_telefono,
              s.email AS sede_email, s.activo AS sede_activa,
              co.id AS compania_id, co.nombre AS compania_nombre, co.tipo AS compania_tipo, co.plan AS compania_plan
       FROM usuario u
       JOIN rol r         ON u.rol_id = r.id
       LEFT JOIN sede s   ON s.id = u.sede_id
       LEFT JOIN compania co ON co.id = s.compania_id
       LEFT JOIN ciudad c ON c.id = s.ciudad_id
       WHERE u.rol_id = ?${cond}
       ORDER BY s.nombre, u.nombre_completo`,
      params
    );
    res.json(filas);
  } catch (e) {
    handleError(res, e, 'listar adminUsuarios', 'Error al cargar administradores');
  }
}

const limpiar = (v) => (typeof v === 'string' ? v.trim() : '');

// Valida los datos de la sede nueva. Devuelve { datos } o { error }. El país y la ciudad no
// son texto libre: se elige una ciudad del catálogo (el país es el de esa ciudad).
function validarSede(b) {
  const d = {
    ciudad_id: idDeCuerpo(b?.ciudad_id),
    nombre: limpiar(b?.nombre), direccion: limpiar(b?.direccion),
    telefono: limpiar(b?.telefono), email: limpiar(b?.email),
  };
  if (!d.ciudad_id) return { error: 'Selecciona el país y la ciudad de la sede' };
  if (!d.nombre || !d.direccion || !d.telefono || !d.email) {
    return { error: 'Ciudad, nombre, dirección, teléfono y correo de la sede son obligatorios' };
  }
  if (d.nombre.length > 150) return { error: 'El nombre de la sede admite máximo 150 caracteres' };
  if (d.direccion.length > 200) return { error: 'La dirección admite máximo 200 caracteres' };
  if (!RE_TELEFONO.test(d.telefono)) return { error: 'Teléfono de la sede inválido (7 a 20 dígitos)' };
  if (d.email.length > 150 || !RE_EMAIL.test(d.email)) return { error: 'Correo electrónico de la sede inválido' };
  return { datos: d };
}

// POST /api/admin-usuarios — solo SUPERVISOR. Crea la sede y su administrador a la vez.
async function crear(req, res) {
  if (!esSupervisor(req)) {
    return res.status(403).json({ error: 'Solo el Supervisor puede crear administradores (cada sede tiene un único administrador)' });
  }
  if (req.body?.sede_id !== undefined && req.body?.sede_id !== null && req.body?.sede_id !== '') {
    return res.status(400).json({ error: 'Cada sede tiene un único administrador: se crea junto con la sede nueva, no se asigna a una existente' });
  }
  const nombre_completo = limpiar(req.body?.nombre_completo);
  const nombre_usuario  = limpiar(req.body?.nombre_usuario);
  const email           = limpiar(req.body?.email);
  const contrasena      = limpiar(req.body?.contrasena);

  if (!nombre_completo || !nombre_usuario || !email || !contrasena) {
    return res.status(400).json({ error: 'Nombre, usuario, correo y contraseña son obligatorios' });
  }
  if (nombre_completo.length > 150 || !RE_SOLO_LETRAS.test(nombre_completo)) {
    return res.status(400).json({ error: 'El nombre solo debe contener letras (máx. 150)' });
  }
  if (!RE_USUARIO.test(nombre_usuario)) {
    return res.status(400).json({ error: 'El usuario debe tener 3-50 caracteres (letras, números, . _ -)' });
  }
  if (email.length > 150 || !RE_EMAIL.test(email)) {
    return res.status(400).json({ error: 'Correo electrónico del administrador inválido' });
  }
  { const falloPass = errorPasswordNueva(contrasena); if (falloPass) return res.status(400).json({ error: falloPass }); }
  const v = validarSede(req.body?.sede);
  if (v.error) return res.status(400).json({ error: v.error });
  const sede = v.datos;

  let conn;
  try {
    if (!(await actorVigente(req))) return res.status(401).json({ error: 'Sesión no vigente' });
    const hash = await bcrypt.hash(contrasena, 12);

    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [[ciudad]] = await conn.execute('SELECT id FROM ciudad WHERE id = ?', [sede.ciudad_id]);
    if (!ciudad) { await conn.rollback(); return res.status(400).json({ error: 'La ciudad seleccionada no existe' }); }

    // Toda cuenta institucional (sede) pertenece a una compañía: existente (con cupo), nueva o la
    // «Institucional» automática. El tipo PROFESIONAL (B2C) admite una única cuenta.
    const comp = await resolverCompaniaParaCuenta(conn, req.body, sede.nombre);
    if (comp.error) { await conn.rollback(); return res.status(comp.status).json({ error: comp.error }); }

    const [rs] = await conn.execute(
      'INSERT INTO sede (compania_id, ciudad_id, nombre, direccion, telefono, email) VALUES (?,?,?,?,?,?)',
      [comp.companiaId, ciudad.id, sede.nombre, sede.direccion, sede.telefono, sede.email]
    );
    const sedeId = rs.insertId;
    const [ru] = await conn.execute(
      'INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id) VALUES (?,?,?,?,?,?)',
      [nombre_completo, nombre_usuario, email, hash, CAT.rol.ADMIN, sedeId]
    );
    await conn.commit();

    await registrarAuditoria({ tabla: 'sede', operacion: 'CREATE', registroId: sedeId,
      usuarioId: req.usuario.id, sedeId, datoDespues: { ...sede, compania_id: comp.companiaId, administrador_id: ru.insertId }, req });
    await registrarAuditoria({ tabla: 'usuario', operacion: 'CREATE', registroId: ru.insertId,
      usuarioId: req.usuario.id, sedeId, datoDespues: { rol: 'ADMIN', sede_id: sedeId, nombre_usuario }, req });
    res.status(201).json({ id: ru.insertId, sede_id: sedeId, mensaje: 'Administrador y sede creados' });
  } catch (e) {
    if (conn) { try { await conn.rollback(); } catch {} }
    if (e.code === 'ER_DUP_ENTRY') {
      const m = e.sqlMessage || '';
      if (m.includes('uq_sede_ciudad_nombre')) return res.status(400).json({ error: 'Ya existe una sede con ese nombre en esa ciudad' });
      if (m.includes('uq_usuario_admin_sede')) return res.status(400).json({ error: 'Esa sede ya tiene un administrador' });
      return res.status(400).json({ error: 'El usuario o el correo del administrador ya existen' });
    }
    handleError(res, e, 'crear adminUsuario', 'Error al crear el administrador y la sede');
  } finally {
    if (conn) conn.release();
  }
}

// Localiza la cuenta objetivo SOLO dentro del alcance del actor. Una cuenta de otra
// sede responde 404, igual que una inexistente (no se revela que existe).
async function cuentaObjetivo(req, res) {
  if (!(await actorVigente(req))) { res.status(401).json({ error: 'Sesión no vigente' }); return null; }
  const id = enteroPositivo(req.params.id);
  const [filas] = await pool.execute('SELECT id, rol_id, sede_id FROM usuario WHERE id = ?', [id]);
  const objetivo = filas[0];
  const { sedeId, global } = alcanceSede(req);
  const dentro = objetivo && (global || objetivo.sede_id === sedeId);
  if (!dentro) { res.status(404).json({ error: 'Usuario no encontrado' }); return null; }
  if (objetivo.rol_id !== CAT.rol.ADMIN) {
    res.status(403).json({ error: 'Solo se pueden gestionar cuentas de administrador' });
    return null;
  }
  return objetivo;
}

const auditar = (req, objetivo, operacion) => registrarAuditoria({
  tabla: 'usuario', operacion, registroId: objetivo.id,
  usuarioId: req.usuario.id, sedeId: objetivo.sede_id, req,
});

// Cambia el estado de la cuenta y de la sede en una sola transacción.
function cambiarEstado(activo) {
  return async (req, res) => {
    let conn;
    try {
      const objetivo = await cuentaObjetivo(req, res);
      if (!objetivo) return;
      if (!activo && objetivo.id === req.usuario.id) {
        return res.status(400).json({ error: 'No puedes desactivar tu propia cuenta' });
      }
      conn = await pool.getConnection();
      await conn.beginTransaction();
      await conn.execute('UPDATE usuario SET activo = ? WHERE id = ?', [activo ? 1 : 0, objetivo.id]);
      if (!activo) await conn.execute('UPDATE refresh_tokens SET revocado = 1 WHERE usuario_id = ?', [objetivo.id]);
      const sedeActiva = await sincronizarEstadoSede(conn, objetivo.sede_id);
      await conn.commit();
      await auditar(req, objetivo, activo ? 'ACTIVAR' : 'DESACTIVAR');
      res.json({
        mensaje: activo ? 'Cuenta activada correctamente' : 'Cuenta desactivada correctamente',
        sede_activa: sedeActiva,
      });
    } catch (e) {
      if (conn) { try { await conn.rollback(); } catch {} }
      handleError(res, e, 'estado adminUsuario', 'Error al actualizar cuenta');
    } finally {
      if (conn) conn.release();
    }
  };
}
const activar    = cambiarEstado(true);
const desactivar = cambiarEstado(false);

async function editarNombre(req, res) {
  try {
    const objetivo = await cuentaObjetivo(req, res);
    if (!objetivo) return;

    const nombreCompleto = typeof req.body?.nombre_completo === 'string' ? req.body.nombre_completo.trim() : '';
    if (!nombreCompleto) {
      return res.status(400).json({ error: 'El nombre del administrador es obligatorio' });
    }
    if (nombreCompleto.length > 150) {
      return res.status(400).json({ error: 'El nombre del administrador es demasiado largo' });
    }
    if (!RE_SOLO_LETRAS.test(nombreCompleto)) {
      return res.status(400).json({ error: 'El nombre del administrador solo debe contener letras' });
    }

    await pool.execute('UPDATE usuario SET nombre_completo = ? WHERE id = ?', [nombreCompleto, objetivo.id]);
    await auditar(req, objetivo, 'EDITAR_NOMBRE');
    res.json({ mensaje: 'Nombre actualizado correctamente', nombre_completo: nombreCompleto });
  } catch (e) {
    handleError(res, e, 'editarNombre adminUsuario', 'Error al actualizar el nombre');
  }
}

async function cambiarPassword(req, res) {
  try {
    const objetivo = await cuentaObjetivo(req, res);
    if (!objetivo) return;

    const contrasena = typeof req.body?.contrasena === 'string' ? req.body.contrasena.trim() : req.body?.contrasena;
    const falloPass = errorPasswordNueva(contrasena);
    if (falloPass) return res.status(400).json({ error: falloPass });

    const hash = await bcrypt.hash(contrasena, 12);
    await pool.execute('UPDATE usuario SET contrasena_hash = ? WHERE id = ?', [hash, objetivo.id]);
    await pool.execute('UPDATE refresh_tokens SET revocado = 1 WHERE usuario_id = ?', [objetivo.id]);
    await auditar(req, objetivo, 'CAMBIO_PASSWORD');
    res.json({ mensaje: 'Contraseña actualizada correctamente' });
  } catch (e) {
    handleError(res, e, 'cambiarPassword adminUsuario', 'Error al cambiar la contraseña');
  }
}

module.exports = { listar, crear, activar, desactivar, cambiarPassword, editarNombre };
