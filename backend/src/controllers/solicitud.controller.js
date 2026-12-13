const { pool }             = require('../config/db');
const { notFoundSi, handleError } = require('../utils/response.utils');
const { construirFiltroPeriodo, normalizarPaginacion } = require('../utils/db.utils');
const { TIPOS_ENTIDAD_VALIDOS } = require('../utils/validacion.reglas');
const { ESTADO_SOLICITUD_SQL } = require('../utils/solicitud.sql');
const { filtroSede } = require('../utils/sede.utils');
const { normalizarTipoEntidad } = require('../utils/tipoEntidad.utils');

async function listar(req, res) {
  try {
    const {
      estado: estadoParam, estado_solicitud, empresa,
      tipo_entidad, anio, mes,
    } = req.query;
    const estado = estado_solicitud || estadoParam;
    const params = [];
    let clausulaWhere = 'WHERE s.deleted_at IS NULL';
    clausulaWhere += filtroSede(req, 's.sede_id', params);

    const filtroEstado = estado ? estado.toUpperCase() : null;
    const havingClause = filtroEstado
      ? `HAVING ${ESTADO_SOLICITUD_SQL} = ?`
      : '';
    // Empresa: una sola casilla busca por nombre O NIT a la vez.
    if (empresa) {
      clausulaWhere += ' AND (e.nombre LIKE ? OR e.nit LIKE ?)';
      params.push(`%${empresa}%`, `%${empresa}%`);
    }
    // Tipo de solicitud: empresa, institución o persona (independiente).
    const tipoFiltro = normalizarTipoEntidad(tipo_entidad);
    if (tipoFiltro && TIPOS_ENTIDAD_VALIDOS.includes(tipoFiltro)) {
      clausulaWhere += ' AND e.tipo_entidad = ?';
      params.push(tipoFiltro);
    }
    const periodo = construirFiltroPeriodo(anio, mes, 's.created_at');
    if (periodo.filtro) { clausulaWhere += ' ' + periodo.filtro; params.push(...periodo.params); }

    if (filtroEstado) params.push(filtroEstado);
    const { limit, offset, pagina } = normalizarPaginacion(req.query);

    const sqlListado = `
      SELECT SQL_CALC_FOUND_ROWS
             s.id, s.num_aspirantes, s.observaciones, s.estado_id,
             s.created_at, s.revisado_en, s.sede_id, sd.nombre AS sede_nombre,
             e.nombre AS empresa_nombre, e.nit, e.email AS empresa_email,
             e.tipo_entidad,
             c.nombre AS curso_solicitado, c.id AS curso_id,
             COUNT(a.id) AS total_aspirantes,
             ${ESTADO_SOLICITUD_SQL} AS estado
      FROM solicitud s
      JOIN empresa          e  ON s.empresa_id  = e.id
      JOIN curso            c  ON s.curso_id    = c.id
      JOIN sede             sd ON s.sede_id     = sd.id
      LEFT JOIN aspirante   a  ON a.solicitud_id = s.id
      ${clausulaWhere}
      GROUP BY s.id
      ${havingClause}
      ORDER BY s.created_at DESC
      LIMIT ${limit} OFFSET ${offset}`;

    const [filas]       = await pool.query(sqlListado, params);
    const [[{ total }]] = await pool.query('SELECT FOUND_ROWS() AS total');

    res.json({ solicitudes: filas, total, pagina });
  } catch (e) {
    handleError(res, e, 'listar solicitudes', 'Error al cargar solicitudes');
  }
}

async function verUno(req, res) {
  try {
    const paramsSolicitud = [req.params.id];
    const condSede = filtroSede(req, 's.sede_id', paramsSolicitud);
    const [filasSolicitud] = await pool.execute(
      `SELECT s.*,
              ${ESTADO_SOLICITUD_SQL} AS estado,
              e.nombre AS empresa_nombre, e.nit, e.email AS empresa_email,
              e.telefono AS empresa_telefono, e.nombre_contacto, e.cargo_contacto,
              e.tipo_entidad,
              c.nombre AS curso_solicitado
       FROM solicitud s
       LEFT JOIN aspirante a ON a.solicitud_id = s.id
       JOIN empresa          e  ON s.empresa_id = e.id
       JOIN curso            c  ON s.curso_id   = c.id
       WHERE s.id = ?${condSede}
       GROUP BY s.id`,
      paramsSolicitud
    );
    if (notFoundSi(res, filasSolicitud, 'Solicitud no encontrada')) return;

    const [filasAspirantes] = await pool.execute(
      `SELECT a.id, a.nombre_completo, a.tipo_documento, ae.nombre AS estado_proceso
       FROM aspirante a
       JOIN aspirante_estado ae ON a.estado_id = ae.id
       WHERE a.solicitud_id = ?`,
      [req.params.id]
    );

    res.json({ ...filasSolicitud[0], aspirantes: filasAspirantes });
  } catch (e) {
    handleError(res, e, 'verUno solicitud', 'Error al cargar solicitud');
  }
}

module.exports = { listar, verUno };
