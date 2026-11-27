const { CAT } = require('../config/db');

// Estado de una solicitud, derivado de los estados de sus aspirantes.
// Requiere que la consulta tenga `aspirante a` (LEFT JOIN) y agrupe por solicitud.
// `solicitud.estado_id` no se actualiza nunca: esta expresión es la fuente de verdad.
const A = CAT.aspEstado;
const ESTADO_SOLICITUD_SQL = `CASE
  WHEN COUNT(a.id) = 0 THEN 'PENDIENTE'
  WHEN SUM(a.estado_id = ${A.PENDIENTE}) = COUNT(a.id) THEN 'PENDIENTE'
  WHEN SUM(IF(a.estado_id = ${A.PRE_APROBADO} OR a.estado_id = ${A.ASIGNADO}, 1, 0)) = COUNT(a.id) THEN 'APROBADA'
  WHEN SUM(a.estado_id = ${A.RECHAZADO}) = COUNT(a.id) THEN 'RECHAZADA'
  ELSE 'EN_REVISION'
END`;

module.exports = { ESTADO_SOLICITUD_SQL };
