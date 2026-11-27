const jwt = require('jsonwebtoken');
const { pool, CAT } = require('../config/db');
const { huellaContrasena } = require('../utils/sesion.utils');

// Un usuario no-SUPERVISOR sin sede no puede operar: se rechaza aquí, una sola vez.
function conSede(usuario) {
  return usuario.rol_id === CAT.rol.SUPERVISOR || !!usuario.sede_id;
}

async function autenticar(req, res, next) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No has iniciado sesión' });
    }
    const payload = jwt.verify(header.split(' ')[1], process.env.JWT_SECRET, { algorithms: ['HS256'] });

    // Camino rápido: el token ya trae id, rol, estado y sede (claim `sede_id`,
    // null para el SUPERVISOR). Los tokens anteriores a multisede no traen
    // `sede_id` y pasan por el camino de BD, así no se rompen sesiones activas.
    if (payload.id && payload.rol_id && payload.activo === true && 'sede_id' in payload) {
      // El token puede tener hasta 15 min: el estado de la cuenta y de su sede se confirma
      // en BD, para que desactivar a un administrador corte su acceso de inmediato.
      const [[estado]] = await pool.execute(
        `SELECT u.activo, s.activo AS sede_activa, u.contrasena_hash
         FROM usuario u LEFT JOIN sede s ON s.id = u.sede_id WHERE u.id = ?`,
        [payload.id]
      );
      if (!estado || !estado.activo) return res.status(401).json({ error: 'Usuario inactivo o no existe' });
      // Si la contraseña cambió después de emitir este token, la sesión queda revocada al instante.
      // (Tokens anteriores a esta política no traen `pv`: valen hasta expirar, máx. JWT_EXPIRES_IN.)
      if (payload.pv !== undefined && payload.pv !== huellaContrasena(estado.contrasena_hash)) {
        return res.status(401).json({ error: 'Tu sesión ya no es válida. Inicia sesión de nuevo.', code: 'SESION_REVOCADA' });
      }
      if (payload.sede_id && !estado.sede_activa) {
        return res.status(403).json({ error: 'La sede del usuario está desactivada' });
      }
      let instructorId = payload.instructor_id ?? null;
      if (instructorId === null && payload.rol_id === CAT.rol.INSTRUCTOR) {
        const [[ins]] = await pool.execute(
          'SELECT id FROM instructor WHERE usuario_id = ? AND deleted_at IS NULL',
          [payload.id]
        );
        instructorId = ins?.id ?? null;
      }
      req.usuario = {
        id: payload.id, rol_id: payload.rol_id, activo: true,
        instructor_id: instructorId, sede_id: payload.sede_id ?? null,
      };
      if (!conSede(req.usuario)) return res.status(403).json({ error: 'Usuario sin sede asignada' });
      return next();
    }

    const [rows] = await pool.execute(
      `SELECT u.id, u.nombre_completo, u.rol_id, u.activo, u.sede_id, s.activo AS sede_activa
       FROM usuario u LEFT JOIN sede s ON s.id = u.sede_id
       WHERE u.id = ?`,
      [payload.id]
    );
    if (!rows.length || !rows[0].activo) {
      return res.status(401).json({ error: 'Usuario inactivo o no existe' });
    }
    if (rows[0].sede_id && !rows[0].sede_activa) {
      return res.status(403).json({ error: 'La sede del usuario está desactivada' });
    }
    let instructorId = null;
    if (rows[0].rol_id === CAT.rol.INSTRUCTOR) {
      const [[ins]] = await pool.execute(
        'SELECT id FROM instructor WHERE usuario_id = ? AND deleted_at IS NULL',
        [rows[0].id]
      );
      instructorId = ins?.id ?? null;
    }
    req.usuario = {
      id: rows[0].id, nombre_completo: rows[0].nombre_completo, rol_id: rows[0].rol_id,
      activo: true, instructor_id: instructorId, sede_id: rows[0].sede_id ?? null,
    };
    if (!conSede(req.usuario)) return res.status(403).json({ error: 'Usuario sin sede asignada' });
    next();
  } catch (e) {
    if (e.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Sesión expirada', code: 'TOKEN_EXPIRED' });
    }
    return res.status(401).json({ error: 'Token inválido' });
  }
}

function soloAdmin(req, res, next) {
  if (req.usuario?.rol_id !== CAT.rol.ADMIN) {
    return res.status(403).json({ error: 'Solo la administradora puede realizar esta acción' });
  }
  next();
}

function soloSupervisor(req, res, next) {
  if (req.usuario?.rol_id !== CAT.rol.SUPERVISOR) {
    return res.status(403).json({ error: 'Solo el Supervisor puede realizar esta acción' });
  }
  next();
}

// Módulos operativos compartidos (catálogos de lectura, calendario, grupos): ADMIN e INSTRUCTOR.
// El SUPERVISOR queda fuera: solo gestiona administradores.
function adminOInstructor(req, res, next) {
  const rol = req.usuario?.rol_id;
  if (rol === CAT.rol.ADMIN || rol === CAT.rol.INSTRUCTOR) return next();
  return res.status(403).json({ error: 'No tienes permisos para realizar esta acción' });
}

module.exports = { autenticar, soloAdmin, soloSupervisor, adminOInstructor };
