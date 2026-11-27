const { pool } = require('../config/db');
const { handleError } = require('../utils/response.utils');
const { filtroSede } = require('../utils/sede.utils');
const { normalizarPaginacion } = require('../utils/db.utils');

// Consulta de auditoría. ADMIN: solo registros de SU sede (los que no tienen sede,
// es decir acciones globales del SUPERVISOR, no se muestran). SUPERVISOR: todos,
// o una sede con ?sede_id=N.
async function listar(req, res) {
  try {
    const params = [];
    let where = 'WHERE 1=1' + filtroSede(req, 'al.sede_id', params);
    if (req.query.tabla)     { where += ' AND al.tabla = ?';     params.push(String(req.query.tabla)); }
    if (req.query.operacion) { where += ' AND al.operacion = ?'; params.push(String(req.query.operacion)); }

    const { limit, offset, pagina } = normalizarPaginacion(req.query);
    const [filas] = await pool.query(
      `SELECT SQL_CALC_FOUND_ROWS
              al.id, al.tabla, al.operacion, al.registro_id, al.usuario_id,
              u.nombre_usuario, al.sede_id, s.nombre AS sede_nombre,
              al.ip_origen, al.created_at
       FROM auditoria_log al
       LEFT JOIN usuario u ON u.id = al.usuario_id
       LEFT JOIN sede s    ON s.id = al.sede_id
       ${where}
       ORDER BY al.id DESC LIMIT ${limit} OFFSET ${offset}`,
      params
    );
    const [[{ total }]] = await pool.query('SELECT FOUND_ROWS() AS total');
    res.json({ registros: filas, total, pagina });
  } catch (e) {
    handleError(res, e, 'auditoria.listar', 'Error al cargar la auditoría');
  }
}

module.exports = { listar };
