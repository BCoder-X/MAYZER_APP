const { pool }                  = require('../config/db');
const { descifrarCampos, CAMPOS_ASPIRANTE_COMPLETO } = require('../utils/crypto.utils');
const { ESTADO_SOLICITUD_SQL } = require('../utils/solicitud.sql');

// Condición de sede para las consultas: " AND <alias>.sede_id = ?" + su parámetro.
// `sedeId` null = sin restricción (SUPERVISOR sin filtro). El valor lo decide
// SIEMPRE el controlador a partir de la sesión, nunca el cliente.
function condSede(alias, sedeId) {
  return sedeId == null ? { sql: '', params: [] } : { sql: ` AND ${alias}.sede_id = ?`, params: [sedeId] };
}

const TIPOS_VALIDOS = new Set(['aspirantes', 'solicitudes', 'grupos', 'empresas']);

function esTipoValido(tipo) {
  return TIPOS_VALIDOS.has(tipo);
}

async function consultarAspirantes(filtro, params, sedeId = null) {
  const cs = condSede('s', sedeId);
  const [filas] = await pool.execute(
    `SELECT a.nombre_completo, a.tipo_documento,
            ae.nombre AS estado,
            e.nombre  AS empresa, e.nit,
            c.nombre  AS curso,
            DATE_FORMAT(a.created_at, '%d/%m/%Y') AS fecha_solicitud,
            g.nombre  AS grupo_asignado,
            a.motivo_rechazo
     FROM aspirante a
     JOIN aspirante_estado ae ON a.estado_id    = ae.id
     JOIN solicitud        s  ON a.solicitud_id = s.id
     JOIN empresa          e  ON s.empresa_id   = e.id
     JOIN curso            c  ON s.curso_id     = c.id
     LEFT JOIN inscripcion i  ON i.aspirante_id = a.id
     LEFT JOIN grupo       g  ON i.grupo_id     = g.id
     WHERE 1=1 ${filtro}${cs.sql} ORDER BY a.created_at DESC`,
    [...params, ...cs.params]
  );
  return filas;
}

async function consultarSolicitudes(filtro, params, sedeId = null) {
  const cs = condSede('s', sedeId);
  const [filas] = await pool.execute(
    `SELECT e.nombre AS empresa, e.nit, e.tipo_entidad AS sector,
            c.nombre AS curso,
            ${ESTADO_SOLICITUD_SQL} AS estado,
            DATE_FORMAT(s.created_at, '%d/%m/%Y') AS fecha,
            COUNT(a.id) AS aspirantes
     FROM solicitud s
     JOIN empresa          e  ON s.empresa_id  = e.id
     JOIN curso            c  ON s.curso_id    = c.id
     LEFT JOIN aspirante   a  ON a.solicitud_id = s.id
     WHERE s.deleted_at IS NULL ${filtro}${cs.sql}
     GROUP BY s.id ORDER BY s.created_at DESC`,
    [...params, ...cs.params]
  );
  return filas;
}

async function consultarGrupos(filtro, params, sedeId = null) {
  const cs = condSede('g', sedeId);
  const [filas] = await pool.execute(
    `SELECT g.nombre AS grupo, c.nombre AS curso,
            u.nombre_completo AS instructor, ge.nombre AS estado,
            g.cupo_maximo, COUNT(i.id) AS inscritos,
            DATE_FORMAT(g.fecha_inicio, '%d/%m/%Y') AS inicio,
            DATE_FORMAT(g.fecha_fin,    '%d/%m/%Y') AS fin,
            l.nombre AS lugar
     FROM grupo g
     JOIN grupo_estado ge ON g.estado_id     = ge.id
     JOIN curso        c  ON g.curso_id      = c.id
     JOIN instructor  ins ON g.instructor_id = ins.id
     JOIN usuario      u  ON ins.usuario_id  = u.id
     LEFT JOIN inscripcion i ON i.grupo_id   = g.id
     LEFT JOIN lugar      l  ON g.lugar_id   = l.id
     WHERE g.deleted_at IS NULL ${filtro}${cs.sql}
     GROUP BY g.id ORDER BY g.created_at DESC`,
    [...params, ...cs.params]
  );
  return filas;
}

async function consultarEstadisticasAspirantes(filtro, params, sedeId = null) {
  const cs = condSede('s', sedeId);
  const [[stats]] = await pool.execute(
    `SELECT COUNT(*) AS total, SUM(a.estado_id=1) AS pendientes,
            SUM(a.estado_id=2) AS pre_aprobados, SUM(a.estado_id=3) AS asignados,
            SUM(a.estado_id=4) AS rechazados
     FROM aspirante a JOIN solicitud s ON a.solicitud_id = s.id
     WHERE 1=1 ${filtro}${cs.sql}`,
    [...params, ...cs.params]
  );
  return stats;
}

async function consultarEstadisticasSolicitudes(filtro, params, sedeId = null) {
  const cs = condSede('s', sedeId);
  const [[stats]] = await pool.execute(
    `SELECT COUNT(*) AS total,
            COALESCE(SUM(estado_calc = 'PENDIENTE'), 0) AS pendientes,
            COALESCE(SUM(estado_calc = 'APROBADA'),  0) AS aprobadas,
            COALESCE(SUM(estado_calc = 'RECHAZADA'), 0) AS rechazadas
     FROM (
       SELECT s.id, ${ESTADO_SOLICITUD_SQL} AS estado_calc
       FROM solicitud s
       LEFT JOIN aspirante a ON a.solicitud_id = s.id
       WHERE s.deleted_at IS NULL ${filtro}${cs.sql}
       GROUP BY s.id
     ) t`,
    [...params, ...cs.params]
  );
  return stats;
}

async function consultarEstadisticasGrupos(filtro, params, sedeId = null) {
  const cs = condSede('g', sedeId);
  const [[stats]] = await pool.execute(
    `SELECT COUNT(*) AS total, SUM(estado_id=1) AS programados,
            SUM(estado_id=2) AS en_curso, SUM(estado_id=3) AS finalizados
     FROM grupo g WHERE g.deleted_at IS NULL ${filtro}${cs.sql}`,
    [...params, ...cs.params]
  );
  return stats;
}

// Trae toda la información registrada en el formulario de inscripción: datos
// del aspirante, de la solicitud, de la empresa solicitante y de los
// formularios complementarios (médico, contacto de emergencia, laboral).
// Se usa tanto en el módulo de Grupos como en el de Reportes para que las
// exportaciones de Excel/ZIP sean consistentes entre ambos.
async function consultarAspirantesDetalle(filtro, params, sedeId = null) {
  const cs = condSede('s', sedeId);
  const [filas] = await pool.execute(
    `SELECT
        a.id,
        a.nombre_completo,
        a.nombre1, a.nombre2, a.apellido1, a.apellido2,
        a.tipo_documento,
        a.numero_documento,
        a.email,
        a.telefono,
        a.fecha_nacimiento,
        a.estado_id,
        a.motivo_rechazo,
        a.documento_pdf,
        a.created_at,
        ae.nombre  AS estado_nombre,

        -- Empresa que realizó la inscripción del aspirante (información completa)
        e.id            AS empresa_id,
        e.nombre        AS empresa, e.nit, e.tipo_entidad,
        e.email         AS email_empresa,
        e.telefono      AS empresa_telefono,
        e.direccion     AS empresa_direccion,
        e.nombre_contacto AS empresa_nombre_contacto,
        e.cargo_contacto  AS empresa_cargo_contacto,
        e.activo          AS empresa_activo,
        ciE.nombre        AS empresa_ciudad,
        ciE.departamento  AS empresa_departamento,

        -- Solicitud asociada
        s.id            AS solicitud_id,
        s.num_aspirantes  AS solicitud_num_aspirantes,
        s.observaciones   AS solicitud_observaciones,
        DATE_FORMAT(s.created_at, '%d/%m/%Y') AS solicitud_fecha,

        c.nombre   AS curso_nombre,

        -- Grupo (si ya fue asignado)
        g.id            AS grupo_id_real,
        g.codigo        AS grupo_codigo,
        g.nombre        AS grupo_nombre,
        ge.nombre       AS grupo_estado,
        g.cupo_maximo   AS grupo_cupo_maximo,
        DATE_FORMAT(g.fecha_inicio, '%d/%m/%Y') AS grupo_fecha_inicio,
        DATE_FORMAT(g.fecha_fin,    '%d/%m/%Y') AS grupo_fecha_fin,
        g.observaciones AS grupo_observaciones,
        lg.nombre       AS grupo_lugar,
        uIns.nombre_completo AS grupo_instructor,
        i.grupo_id,

        -- Información médica del formulario de inscripción (cifrada)
        am.tipo_sangre   AS medico_tipo_sangre,
        am.eps           AS medico_eps,
        am.arl           AS medico_arl,
        am.antecedentes  AS medico_antecedentes,
        am.medicamentos  AS medico_medicamentos,

        -- Contacto de emergencia
        ace.nombre               AS contacto_nombre,
        ace.telefono             AS contacto_telefono,
        ace.telefono_emergencia2 AS contacto_telefono2,
        ace.telefono_emergencia3 AS contacto_telefono3,

        -- Información laboral / académica
        al.nivel_academico AS laboral_nivel_academico,
        al.cargo           AS laboral_cargo,
        al.area_trabajo    AS laboral_area_trabajo,
        al.sector          AS laboral_sector,
        al.vinculacion     AS laboral_vinculacion,

        MONTH(a.created_at) AS mes_num,
        YEAR(a.created_at)  AS anio_num
     FROM aspirante a
     JOIN aspirante_estado ae ON a.estado_id    = ae.id
     JOIN solicitud        s  ON a.solicitud_id = s.id
     JOIN empresa          e  ON s.empresa_id   = e.id
     LEFT JOIN ciudad      ciE ON e.ciudad_id   = ciE.id
     JOIN curso            c  ON s.curso_id     = c.id
     LEFT JOIN inscripcion i  ON i.aspirante_id = a.id
     LEFT JOIN grupo       g  ON i.grupo_id     = g.id
     LEFT JOIN grupo_estado ge  ON g.estado_id    = ge.id
     LEFT JOIN lugar        lg  ON g.lugar_id     = lg.id
     LEFT JOIN instructor   insG ON g.instructor_id = insG.id
     LEFT JOIN usuario      uIns ON insG.usuario_id  = uIns.id
     LEFT JOIN aspirante_medico              am  ON am.aspirante_id  = a.id
     LEFT JOIN aspirante_contacto_emergencia ace ON ace.aspirante_id = a.id
     LEFT JOIN aspirante_laboral             al  ON al.aspirante_id  = a.id
     WHERE 1=1 ${filtro}${cs.sql} ORDER BY a.created_at ASC`,
    [...params, ...cs.params]
  );

  // En informes un dato ilegible se marca de forma visible (no se deja en blanco).
  return filas.map(f => {
    const d = descifrarCampos(f, CAMPOS_ASPIRANTE_COMPLETO);
    for (const k of d.campos_ilegibles) d[k] = '[dato ilegible]';
    return { ...f, ...d };
  });
}

async function consultarMesesConDatos(anio, sedeId = null) {
  const anioNum = Number(anio);
  const cs = condSede('s', sedeId);
  const [filas] = await pool.execute(
    `SELECT DISTINCT MONTH(a.created_at) AS mes
     FROM aspirante a JOIN solicitud s ON a.solicitud_id = s.id
     WHERE a.created_at >= ? AND a.created_at < ?${cs.sql}
     ORDER BY mes ASC`,
    [`${anioNum}-01-01`, `${anioNum + 1}-01-01`, ...cs.params]
  );
  return filas.map(f => f.mes);
}

async function consultarResumenEstados(filtro, params, sedeId = null) {
  const cs = condSede('s', sedeId);
  const [filas] = await pool.execute(
    `SELECT ae.nombre AS estado, COUNT(*) AS total
     FROM aspirante a
     JOIN aspirante_estado ae ON a.estado_id = ae.id
     JOIN solicitud s ON a.solicitud_id = s.id
     WHERE 1=1 ${filtro}${cs.sql}
     GROUP BY ae.id, ae.nombre ORDER BY total DESC`,
    [...params, ...cs.params]
  );
  return filas;
}

async function consultarResumenCursos(filtro, params, sedeId = null) {
  const cs = condSede('s', sedeId);
  const [filas] = await pool.execute(
    `SELECT c.nombre AS curso, COUNT(a.id) AS total
     FROM aspirante a
     JOIN solicitud s ON a.solicitud_id = s.id
     JOIN curso     c ON s.curso_id     = c.id
     WHERE 1=1 ${filtro}${cs.sql}
     GROUP BY c.id, c.nombre ORDER BY total DESC`,
    [...params, ...cs.params]
  );
  return filas;
}

async function consultarResumenEmpresas(filtro, params, sedeId = null) {
  const cs = condSede('s', sedeId);
  const [filas] = await pool.execute(
    `SELECT e.nombre AS empresa, e.nit, e.tipo_entidad, COUNT(a.id) AS aspirantes
     FROM aspirante a
     JOIN solicitud s ON a.solicitud_id = s.id
     JOIN empresa   e ON s.empresa_id   = e.id
     WHERE 1=1 ${filtro}${cs.sql}
     GROUP BY e.id ORDER BY aspirantes DESC LIMIT 20`,
    [...params, ...cs.params]
  );
  return filas;
}

async function consultarEmpresasDetalle(filtro, params, sedeId = null) {
  // `empresa` es global. Con sede, solo salen las empresas que tienen solicitudes en
  // esa sede y los conteos se limitan a ella. filtro/params acotan por periodo
  // (s.created_at) vía EXISTS, sin distorsionar los conteos cuando no se filtra.
  const sedeJoin   = sedeId == null ? '' : ' AND s.sede_id = ?';
  const sedeExists = sedeId == null ? '' : ' AND s2.sede_id = ?';
  const pSede      = sedeId == null ? [] : [sedeId];

  const tieneFiltro = !!filtro || sedeId != null;
  const where = tieneFiltro
    ? `WHERE e.deleted_at IS NULL AND EXISTS (
         SELECT 1 FROM solicitud s2 WHERE s2.empresa_id = e.id ${(filtro || '').replace(/\bs\./g, 's2.')}${sedeExists}
       )`
    : 'WHERE e.deleted_at IS NULL';
  const joinSolicitud = `s.empresa_id = e.id ${filtro || ''}${sedeJoin}`;

  const [filas] = await pool.execute(
    `SELECT e.id, e.nombre, e.nit, e.tipo_entidad, e.email, e.telefono,
            e.nombre_contacto, e.cargo_contacto, e.direccion, e.activo,
            ci.nombre AS ciudad, ci.departamento,
            DATE_FORMAT(e.created_at, '%d/%m/%Y') AS fecha_registro,
            COUNT(DISTINCT s.id) AS total_solicitudes,
            COUNT(DISTINCT a.id) AS total_aspirantes
     FROM empresa e
     LEFT JOIN ciudad    ci ON e.ciudad_id    = ci.id
     LEFT JOIN solicitud s  ON ${joinSolicitud}
     LEFT JOIN aspirante a  ON a.solicitud_id = s.id
     ${where}
     GROUP BY e.id ORDER BY e.nombre`,
    // orden de los ? en el SQL: JOIN (periodo, sede) y luego WHERE/EXISTS (periodo, sede)
    [...params, ...pSede, ...params, ...pSede]
  );
  return filas;
}

module.exports = {
  esTipoValido,
  consultarAspirantes,
  consultarSolicitudes,
  consultarGrupos,
  consultarEmpresasDetalle,
  consultarEstadisticasAspirantes,
  consultarEstadisticasSolicitudes,
  consultarEstadisticasGrupos,
  consultarAspirantesDetalle,
  consultarMesesConDatos,
  consultarResumenEstados,
  consultarResumenCursos,
  consultarResumenEmpresas,
};
