const bcrypt = require('bcryptjs');
const { pool, CAT }          = require('../config/db');
const { handleError }        = require('../utils/response.utils');
const { registrarAuditoria } = require('../middleware/audit.middleware');
const { firmarAccessToken, emitirRefreshToken } = require('../utils/sesion.utils');
const { contextoComercial, COLUMNAS_COMPANIA, JOIN_COMPANIA_USUARIO } = require('../utils/compania.utils');

// Perfil del PROPIO usuario. La identidad sale SIEMPRE de la sesión autenticada
// (req.usuario.id); ninguna ruta de este módulo acepta un id de usuario del cliente.
// Solo se pueden editar nombre, correo y (si el modelo lo tiene) teléfono. Rol, sede,
// estado, nombre de usuario y demás campos privilegiados NO se pueden tocar desde aquí.

const CAMPOS_EDITABLES = ['nombre_completo', 'email', 'telefono'];
const RE_NOMBRE = /^[a-zA-ZÁÉÍÓÚÑÜáéíóúñü\s]+$/;
const RE_EMAIL  = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ── Carga del perfil ─────────────────────────────────────────────────────────
// `usuario` no tiene teléfono: solo existe en `instructor.telefono`. Para ADMIN y
// SUPERVISOR el teléfono no existe en el modelo (telefono_editable = false).
async function cargarPerfil(usuarioId, db = pool) {
  const [[p]] = await db.execute(
    `SELECT u.id, u.nombre_completo, u.nombre_usuario, u.email, u.ultimo_login,
            u.rol_id, r.nombre AS rol, u.sede_id, s.nombre AS sede_nombre, c.nombre AS ciudad_nombre,
            ins.id AS instructor_id, ins.telefono AS telefono,${COLUMNAS_COMPANIA}
     FROM usuario u
     JOIN rol r ON r.id = u.rol_id
     LEFT JOIN sede s   ON s.id = u.sede_id
     LEFT JOIN ciudad c ON c.id = s.ciudad_id${JOIN_COMPANIA_USUARIO}
     LEFT JOIN instructor ins ON ins.usuario_id = u.id AND ins.deleted_at IS NULL
     WHERE u.id = ?`,
    [usuarioId]
  );
  if (!p) return null;
  return {
    id: p.id,
    nombre_completo: p.nombre_completo,
    nombre_usuario: p.nombre_usuario,
    email: p.email,
    telefono: p.instructor_id ? (p.telefono ?? '') : null,
    telefono_editable: p.rol_id === CAT.rol.INSTRUCTOR && !!p.instructor_id,
    rol: p.rol, rol_id: p.rol_id,
    sede_id: p.sede_id ?? null, sede_nombre: p.sede_nombre ?? null, ciudad_nombre: p.ciudad_nombre ?? null,
    ultimo_login: p.ultimo_login,
    // Perfil comercial leído de la BD en cada consulta (Profesional / Empresarial).
    ...contextoComercial(p),
  };
}

async function obtener(req, res) {
  try {
    const perfil = await cargarPerfil(req.usuario.id);
    if (!perfil) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.json(perfil);
  } catch (e) {
    handleError(res, e, 'perfil.obtener', 'Error al cargar el perfil');
  }
}

// ── Normalización y validación ───────────────────────────────────────────────
function normalizarNombre(v) { return String(v).trim().replace(/\s+/g, ' '); }
function normalizarEmail(v)  { return String(v).trim().toLowerCase(); }
// Teléfono: se quitan espacios, guiones y paréntesis, y el indicativo +57/57 → 10 dígitos.
function normalizarTelefono(v) {
  let t = String(v).trim().replace(/[\s\-().]/g, '');
  if (/^\+?57\d{10}$/.test(t)) t = t.replace(/^\+?57/, '');
  return t;
}

function validarCampos(cambios, actual) {
  const errores = {};
  if ('nombre_completo' in cambios) {
    const n = cambios.nombre_completo;
    if (n.length < 2 || n.length > 150) errores.nombre_completo = 'El nombre debe tener entre 2 y 150 caracteres';
    else if (!RE_NOMBRE.test(n))        errores.nombre_completo = 'El nombre solo debe contener letras y espacios';
  }
  if ('email' in cambios) {
    const e = cambios.email;
    if (!e)                                          errores.email = 'El correo es obligatorio';
    else if (e.length > 150 || !RE_EMAIL.test(e))    errores.email = 'Ingresa un correo electrónico válido';
  }
  if ('telefono' in cambios && cambios.telefono !== '' && cambios.telefono !== actual.telefono) {
    if (!/^\d{10}$/.test(cambios.telefono)) errores.telefono = 'El teléfono debe tener 10 dígitos numéricos';
  }
  return errores;
}

async function actualizar(req, res) {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Datos inválidos' });
  }
  // Lista blanca estricta: cualquier otro campo (rol_id, sede_id, activo, usuario_id, ...) se rechaza.
  const prohibidos = Object.keys(body).filter(k => !CAMPOS_EDITABLES.includes(k));
  if (prohibidos.length) {
    return res.status(400).json({ error: `Campos no permitidos: ${prohibidos.join(', ')}`, campos_no_permitidos: prohibidos });
  }
  const enviados = CAMPOS_EDITABLES.filter(k => k in body);
  if (!enviados.length) return res.status(400).json({ error: 'No se envió ningún dato para actualizar' });
  if (enviados.some(k => body[k] !== null && typeof body[k] !== 'string')) {
    return res.status(400).json({ error: 'Los datos deben ser texto' });
  }

  try {
    const actual = await cargarPerfil(req.usuario.id);
    if (!actual) return res.status(404).json({ error: 'Usuario no encontrado' });

    const cambios = {};
    if ('nombre_completo' in body) cambios.nombre_completo = normalizarNombre(body.nombre_completo ?? '');
    if ('email' in body)           cambios.email           = normalizarEmail(body.email ?? '');
    if ('telefono' in body) {
      const t = normalizarTelefono(body.telefono ?? '');
      if (!actual.telefono_editable) {
        if (t !== '') return res.status(400).json({ error: 'Tu tipo de cuenta no tiene teléfono registrado', errores: { telefono: 'No disponible para tu cuenta' } });
      } else {
        cambios.telefono = t;
      }
    }

    const errores = validarCampos(cambios, actual);
    if (Object.keys(errores).length) return res.status(400).json({ error: Object.values(errores)[0], errores });

    // Solo se escribe lo que realmente cambió.
    const cambiados = Object.keys(cambios).filter(k => (cambios[k] ?? '') !== (actual[k] ?? ''));
    if (!cambiados.length) return res.json({ mensaje: 'No hay cambios que guardar', sinCambios: true, perfil: actual });

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const sets = [], params = [];
      if (cambiados.includes('nombre_completo')) { sets.push('nombre_completo = ?'); params.push(cambios.nombre_completo); }
      if (cambiados.includes('email'))           { sets.push('email = ?');           params.push(cambios.email); }
      if (sets.length) await conn.execute(`UPDATE usuario SET ${sets.join(', ')} WHERE id = ?`, [...params, req.usuario.id]);
      if (cambiados.includes('telefono')) {
        await conn.execute('UPDATE instructor SET telefono = ? WHERE usuario_id = ? AND deleted_at IS NULL',
          [cambios.telefono || null, req.usuario.id]);
      }
      await conn.commit();
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally { conn.release(); }

    // Auditoría: solo los NOMBRES de los campos (no se duplican datos personales en el log).
    await registrarAuditoria({
      tabla: 'usuario', operacion: 'PERFIL_ACTUALIZADO', registroId: req.usuario.id,
      usuarioId: req.usuario.id, sedeId: req.usuario.sede_id, datoDespues: { campos: cambiados }, req,
    });

    res.json({ mensaje: 'Perfil actualizado correctamente', perfil: await cargarPerfil(req.usuario.id) });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Ese correo ya está registrado en otra cuenta', errores: { email: 'Ya está en uso' } });
    }
    handleError(res, e, 'perfil.actualizar', 'Error al actualizar el perfil');
  }
}

// ── Cambio de contraseña ─────────────────────────────────────────────────────
// Política: 8–72 bytes (bcrypt solo usa los primeros 72), sin espacios al inicio/fin, al menos una
// letra y un número, distinta de la actual y del nombre de usuario.
function validarPoliticaPassword(nueva, { actual, nombre_usuario }) {
  if (nueva.length < 8)                       return 'La contraseña nueva debe tener al menos 8 caracteres';
  if (Buffer.byteLength(nueva, 'utf8') > 72)  return 'La contraseña nueva es demasiado larga (máximo 72 caracteres)';
  if (nueva !== nueva.trim())                 return 'La contraseña no puede empezar ni terminar con espacios';
  if (!/[A-Za-zÁÉÍÓÚÑÜáéíóúñü]/.test(nueva))   return 'La contraseña nueva debe incluir al menos una letra';
  if (!/\d/.test(nueva))                      return 'La contraseña nueva debe incluir al menos un número';
  if (nueva === actual)                       return 'La contraseña nueva debe ser distinta de la actual';
  if (nueva.toLowerCase() === String(nombre_usuario).toLowerCase()) return 'La contraseña no puede ser igual a tu nombre de usuario';
  return null;
}

async function cambiarPassword(req, res) {
  const { contrasena_actual, contrasena_nueva, confirmacion } = req.body || {};
  if ([contrasena_actual, contrasena_nueva, confirmacion].some(v => typeof v !== 'string' || v === '')) {
    return res.status(400).json({ error: 'Completa la contraseña actual, la nueva y su confirmación' });
  }
  if (contrasena_nueva !== confirmacion) {
    return res.status(400).json({ error: 'La confirmación no coincide con la contraseña nueva', errores: { confirmacion: 'No coincide' } });
  }

  try {
    const [[u]] = await pool.execute(
      'SELECT id, nombre_usuario, contrasena_hash, rol_id, sede_id FROM usuario WHERE id = ? AND activo = 1',
      [req.usuario.id]
    );
    if (!u) return res.status(401).json({ error: 'Usuario inactivo o no existe' });

    if (!(await bcrypt.compare(contrasena_actual, u.contrasena_hash))) {
      res.locals.passwordIncorrecta = true;   // solo estos intentos cuentan para el límite (ver routes/perfil.routes.js)
      await registrarAuditoria({
        tabla: 'usuario', operacion: 'PASSWORD_INCORRECTA', registroId: u.id,
        usuarioId: u.id, sedeId: u.sede_id, req,
      });
      return res.status(400).json({ error: 'La contraseña actual es incorrecta', errores: { contrasena_actual: 'Incorrecta' } });
    }
    const falla = validarPoliticaPassword(contrasena_nueva, { actual: contrasena_actual, nombre_usuario: u.nombre_usuario });
    if (falla) return res.status(400).json({ error: falla, errores: { contrasena_nueva: falla } });

    const nuevoHash = await bcrypt.hash(contrasena_nueva, 12);

    // 1) Nueva contraseña y 2) revocación de TODOS los refresh tokens del usuario, en una transacción.
    const conn = await pool.getConnection();
    let revocados;
    try {
      await conn.beginTransaction();
      await conn.execute('UPDATE usuario SET contrasena_hash = ? WHERE id = ?', [nuevoHash, u.id]);
      const [r] = await conn.execute('UPDATE refresh_tokens SET revocado = 1 WHERE usuario_id = ? AND revocado = 0', [u.id]);
      revocados = r.affectedRows;
      await conn.commit();
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally { conn.release(); }

    // 3) La sesión desde la que se cambió la contraseña continúa: nuevo refresh token (cookie) y
    //    nuevo access token firmado con la huella de la contraseña nueva. Los access tokens
    //    anteriores (otros dispositivos) quedan inválidos de inmediato por esa huella.
    await emitirRefreshToken(req, res, u.id);
    const accessToken = firmarAccessToken(
      { id: u.id, rol_id: u.rol_id, sede_id: u.sede_id, contrasena_hash: nuevoHash },
      req.usuario.instructor_id
    );

    await registrarAuditoria({
      tabla: 'usuario', operacion: 'CAMBIO_PASSWORD', registroId: u.id,
      usuarioId: u.id, sedeId: u.sede_id, datoDespues: { refresh_revocados: revocados }, req,
    });

    res.json({
      mensaje: 'Contraseña actualizada. Se cerraron tus otras sesiones; esta sesión continúa activa.',
      accessToken,
      sesiones: { refreshTokensRevocados: revocados, otrasSesionesCerradas: true, sesionActual: 'renovada' },
    });
  } catch (e) {
    handleError(res, e, 'perfil.cambiarPassword', 'Error al cambiar la contraseña');
  }
}

module.exports = { obtener, actualizar, cambiarPassword };
