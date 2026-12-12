const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { pool, CAT }          = require('../config/db');
const { registrarAuditoria } = require('../middleware/audit.middleware');
const { handleError }        = require('../utils/response.utils');
const { firmarAccessToken, emitirRefreshToken } = require('../utils/sesion.utils');
const { contextoComercial, COLUMNAS_COMPANIA, JOIN_COMPANIA_USUARIO } = require('../utils/compania.utils');

// Hash de relleno: se compara siempre contra un bcrypt para que el tiempo de
// respuesta no revele si el usuario existe.
const HASH_RELLENO = bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), 12);   // hash bcrypt VÁLIDO (coste 12)
const MSG_CREDENCIALES = 'Usuario o contraseña incorrectos';

async function login(req, res) {
  const { nombre_usuario, contrasena } = req.body;
  if (!nombre_usuario || !contrasena) {
    return res.status(400).json({ error: 'Usuario y contraseña son requeridos' });
  }
  // Solo texto: un arreglo u objeto no debe convertirse silenciosamente en cadena (String(['a']) === 'a').
  if (typeof nombre_usuario !== 'string' || typeof contrasena !== 'string') {
    return res.status(400).json({ error: 'Usuario y contraseña deben ser texto' });
  }

  try {
    const [filas] = await pool.execute(
      `SELECT u.*, r.nombre AS rol_nombre,
              s.nombre AS sede_nombre, s.activo AS sede_activa,
              c.nombre AS ciudad_nombre,${COLUMNAS_COMPANIA}
       FROM usuario u
       JOIN rol r ON u.rol_id = r.id
       LEFT JOIN sede s   ON s.id = u.sede_id
       LEFT JOIN ciudad c ON c.id = s.ciudad_id${JOIN_COMPANIA_USUARIO}
       WHERE u.nombre_usuario = ? AND u.activo = 1`,
      [nombre_usuario.trim()]
    );
    const usuario = filas[0];

    const contrasenaValida = await bcrypt.compare(contrasena, usuario?.contrasena_hash || HASH_RELLENO);
    if (!usuario || !contrasenaValida) {
      return res.status(401).json({ error: MSG_CREDENCIALES });
    }

    // La sede del usuario sale de su cuenta (usuario.sede_id), nunca del cliente.
    // El GERENTE no tiene sede (su ámbito es la compañía); ADMIN/INSTRUCTOR sí y debe estar activa.
    const esSuper = usuario.rol_id === CAT.rol.SUPERVISOR;
    const esGerente = usuario.rol_id === CAT.rol.GERENTE;
    if (!esSuper && !esGerente && !usuario.sede_activa) {
      return res.status(403).json({ error: 'La sede de este usuario está desactivada' });
    }
    if (!esSuper && !usuario.compania_activa) {
      return res.status(403).json({ error: 'La compañía de este usuario está desactivada' });
    }

    await pool.execute(
      'UPDATE usuario SET ultimo_login = NOW() WHERE id = ?',
      [usuario.id]
    );

    await pool.execute(
      'DELETE FROM refresh_tokens WHERE usuario_id = ? AND (revocado = 1 OR expira_en <= NOW())',
      [usuario.id]
    );

    let instructor_id = null;
    if (usuario.rol_id === CAT.rol.INSTRUCTOR) {
      const [[ins]] = await pool.execute(
        'SELECT id FROM instructor WHERE usuario_id = ? AND deleted_at IS NULL',
        [usuario.id]
      );
      instructor_id = ins?.id ?? null;
    }

    const accessToken = firmarAccessToken(usuario, instructor_id);
    await emitirRefreshToken(req, res, usuario.id);

    await registrarAuditoria({
      tabla: 'usuario', operacion: 'LOGIN',
      registroId: usuario.id, usuarioId: usuario.id, sedeId: usuario.sede_id ?? null, req,
    });

    res.json({
      accessToken,
      usuario: {
        id:            usuario.id,
        nombre:        usuario.nombre_completo,
        rol:           usuario.rol_nombre,
        rol_id:        usuario.rol_id,
        instructor_id,
        sede_id:       usuario.sede_id ?? null,
        sede_nombre:   usuario.sede_nombre ?? null,
        ciudad_nombre: usuario.ciudad_nombre ?? null,
        // Perfil comercial (Profesional / Empresarial): sale de la BD, no del cliente.
        ...contextoComercial(usuario),
      },
    });
  } catch (e) {
    handleError(res, e, 'auth.login', 'Error interno del servidor');
  }
}

// Ventana de gracia: al rotar, el token anterior sigue valiendo unos segundos para que dos pestañas
// que renuevan a la vez no se expulsen entre sí; pasado ese tiempo, reutilizarlo ya no sirve.
const GRACIA_ROTACION_MS = 30 * 1000;

async function refreshToken(req, res) {
  // Solo por la cookie httpOnly (path /api/auth): aceptarlo en el cuerpo permitiría usarlo desde JS.
  const tokenRecibido = req.cookies?.refreshToken;
  if (!tokenRecibido) return res.status(400).json({ error: 'Token requerido' });
  if (typeof tokenRecibido !== 'string' || tokenRecibido.length > 256) {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }

  try {
    const tokenHash = crypto.createHash('sha256').update(tokenRecibido).digest('hex');
    const [filas] = await pool.execute(
      `SELECT rt.id AS rt_id, rt.usuario_id, u.id AS uid, u.rol_id, u.nombre_completo, u.activo, u.sede_id, u.contrasena_hash, s.activo AS sede_activa,
              co.activo AS compania_activa, COALESCE(s.compania_id, u.compania_id) AS compania_id
       FROM refresh_tokens rt
       JOIN usuario u ON rt.usuario_id = u.id
       LEFT JOIN sede s ON s.id = u.sede_id
       LEFT JOIN compania co ON co.id = COALESCE(s.compania_id, u.compania_id)
       WHERE rt.token_hash = ? AND rt.revocado = 0 AND rt.expira_en > NOW()`,
      [tokenHash]
    );

    // La sede del usuario también debe seguir activa para renovar la sesión.
    if (!filas.length || !filas[0].activo || (filas[0].sede_id && !filas[0].sede_activa)
        || (filas[0].compania_id && !filas[0].compania_activa)) {
      return res.status(401).json({ error: 'Token inválido o expirado' });
    }

    const registro = filas[0];

    let instructor_id = null;
    if (registro.rol_id === CAT.rol.INSTRUCTOR) {
      const [[ins]] = await pool.execute(
        'SELECT id FROM instructor WHERE usuario_id = ? AND deleted_at IS NULL',
        [registro.uid]
      );
      instructor_id = ins?.id ?? null;
    }

    // Rotación: se entrega un refresh token nuevo y el usado caduca en la ventana de gracia.
    await pool.execute(
      'UPDATE refresh_tokens SET expira_en = LEAST(expira_en, ?) WHERE id = ?',
      [new Date(Date.now() + GRACIA_ROTACION_MS), registro.rt_id]
    );
    await emitirRefreshToken(req, res, registro.uid);

    const accessToken = firmarAccessToken(
      { id: registro.uid, rol_id: registro.rol_id, sede_id: registro.sede_id, contrasena_hash: registro.contrasena_hash },
      instructor_id
    );

    res.json({ accessToken });
  } catch (e) {
    handleError(res, e, 'auth.refresh', 'Error interno');
  }
}

// No exige access token vigente: con el access vencido el usuario igualmente
// debe poder cerrar sesión y revocar su refresh token.
async function logout(req, res) {
  const tokenRecibido = req.cookies?.refreshToken;
  res.clearCookie('refreshToken', { path: '/api/auth' });
  try {
    if (typeof tokenRecibido === 'string' && tokenRecibido) {
      const tokenHash = crypto.createHash('sha256').update(tokenRecibido).digest('hex');
      const [filas] = await pool.execute(
        'SELECT usuario_id FROM refresh_tokens WHERE token_hash = ? AND revocado = 0',
        [tokenHash]
      );
      if (filas.length) {
        await pool.execute('UPDATE refresh_tokens SET revocado = 1 WHERE token_hash = ?', [tokenHash]);
        await registrarAuditoria({
          tabla: 'usuario', operacion: 'LOGOUT',
          registroId: filas[0].usuario_id, usuarioId: filas[0].usuario_id, req,
        });
      }
    }
    res.json({ mensaje: 'Sesión cerrada' });
  } catch (e) {
    handleError(res, e, 'auth.logout', 'Error interno del servidor');
  }
}

module.exports = { login, refreshToken, logout };
