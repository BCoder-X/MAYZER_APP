const { pool, CAT } = require('../config/db');
const { handleError } = require('../utils/response.utils');
const { registrarAuditoria } = require('../middleware/audit.middleware');
const { alcanceSede, enteroPositivo } = require('../utils/sede.utils');

// GET /api/sedes — ADMIN/INSTRUCTOR: solo su sede. SUPERVISOR: todas.
async function listar(req, res) {
  try {
    const params = [];
    let cond = '';
    const { global, sedeId } = alcanceSede(req);
    if (!global) { cond = 'WHERE s.id = ?'; params.push(sedeId); }
    else if (sedeId != null) { cond = 'WHERE s.id = ?'; params.push(sedeId); }
    const [filas] = await pool.execute(
      `SELECT s.id, s.nombre, s.activo, s.ciudad_id, c.nombre AS ciudad_nombre, c.departamento, c.pais,
              s.direccion, s.telefono, s.email,
              (SELECT a.id FROM usuario a WHERE a.sede_id = s.id AND a.rol_id = 1 ORDER BY a.activo DESC, a.id LIMIT 1) AS administrador_id,
              (SELECT a.nombre_completo FROM usuario a WHERE a.sede_id = s.id AND a.rol_id = 1 ORDER BY a.activo DESC, a.id LIMIT 1) AS administrador_nombre,
              (SELECT a.activo FROM usuario a WHERE a.sede_id = s.id AND a.rol_id = 1 ORDER BY a.activo DESC, a.id LIMIT 1) AS administrador_activo
       FROM sede s JOIN ciudad c ON c.id = s.ciudad_id ${cond}
       ORDER BY c.nombre, s.nombre`,
      params
    );
    res.json(filas);
  } catch (e) {
    handleError(res, e, 'sede.listar', 'Error al cargar sedes');
  }
}

// PATCH /api/sedes/:id/{activar|desactivar} — solo SUPERVISOR.
// Desactivar una sede revoca las sesiones de sus usuarios.
function cambiarEstado(activo) {
  return async (req, res) => {
    const id = enteroPositivo(req.params.id);
    try {
      if (activo) {
        // Una sede solo opera con su administrador activo (la reactivación va por el administrador).
        const [[{ n }]] = await pool.execute(
          'SELECT COUNT(*) AS n FROM usuario WHERE sede_id = ? AND rol_id = ? AND activo = 1', [id, CAT.rol.ADMIN]);
        if (!n) return res.status(400).json({ error: 'No se puede activar la sede: su administrador está desactivado o no existe. Activa primero al administrador.' });
      }
      const [r] = await pool.execute('UPDATE sede SET activo = ? WHERE id = ?', [activo ? 1 : 0, id]);
      if (!r.affectedRows) return res.status(404).json({ error: 'Sede no encontrada' });
      if (!activo) {
        await pool.execute(
          `UPDATE refresh_tokens rt JOIN usuario u ON u.id = rt.usuario_id
           SET rt.revocado = 1 WHERE u.sede_id = ?`, [id]);
      }
      await registrarAuditoria({ tabla: 'sede', operacion: activo ? 'ACTIVAR' : 'DESACTIVAR',
        registroId: id, usuarioId: req.usuario.id, sedeId: id, req });
      res.json({ mensaje: activo ? 'Sede activada' : 'Sede desactivada' });
    } catch (e) {
      handleError(res, e, 'sede.estado', 'Error al cambiar el estado de la sede');
    }
  };
}

module.exports = { listar, activar: cambiarEstado(true), desactivar: cambiarEstado(false) };
