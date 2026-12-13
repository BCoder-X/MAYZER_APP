const { pool, CAT }   = require('../config/db');
const { handleError } = require('../utils/response.utils');
const { enteroPositivo } = require('../utils/sede.utils');
const { obtenerPlan } = require('../utils/plan.utils');

// Supervisión empresarial — SOLO LECTURA. Rol GERENTE.
// La compañía sale SIEMPRE de req.usuario.compania_id (leída de la BD por el middleware de autenticación);
// jamás de body, query o params. Una cuenta de otra compañía responde 404, como si no existiera.
// Solo devuelve conteos y datos administrativos: no expone aspirantes, documentos ni datos médicos.

const RESUMEN_CUENTA = `
  SELECT s.id, s.nombre, s.direccion, s.telefono, s.email, s.activo, ci.nombre AS ciudad_nombre,
         adm.id AS administrador_id, adm.nombre_completo AS administrador_nombre,
         adm.activo AS administrador_activo, adm.ultimo_login AS administrador_ultimo_login,
         (SELECT COUNT(*) FROM instructor i JOIN usuario u ON u.id = i.usuario_id
           WHERE u.sede_id = s.id AND i.deleted_at IS NULL)                                  AS instructores,
         (SELECT COUNT(*) FROM curso c WHERE c.sede_id = s.id AND c.activo = 1 AND c.deleted_at IS NULL) AS cursos_activos,
         (SELECT COUNT(*) FROM grupo g WHERE g.sede_id = s.id AND g.deleted_at IS NULL
           AND g.estado_id IN (?, ?))                                                        AS grupos_vigentes,
         (SELECT COUNT(*) FROM solicitud so WHERE so.sede_id = s.id AND so.deleted_at IS NULL
           AND so.estado_id = ?)                                                             AS solicitudes_pendientes
  FROM sede s
  JOIN ciudad ci ON ci.id = s.ciudad_id
  LEFT JOIN usuario adm ON adm.sede_id = s.id AND adm.rol_id = ?
  WHERE s.compania_id = ?`;

const paramsResumen = (companiaId) => [
  CAT.grpEstado.PROGRAMADO, CAT.grpEstado.EN_CURSO, CAT.solEstado.PENDIENTE, CAT.rol.ADMIN, companiaId];

// GET /api/mi-compania/resumen
async function resumen(req, res) {
  try {
    const companiaId = req.usuario.compania_id;
    const [[comp]] = await pool.execute(
      'SELECT id, nombre, tipo, plan, cuentas_contratadas, activo FROM compania WHERE id = ?', [companiaId]);
    if (!comp) return res.status(404).json({ error: 'Compañía no encontrada' });
    const [cuentas] = await pool.execute(`${RESUMEN_CUENTA} ORDER BY s.nombre`, paramsResumen(companiaId));
    const suma = (k) => cuentas.reduce((a, c) => a + Number(c[k]), 0);
    const plan = await obtenerPlan(pool, comp.plan);
    res.json({
      compania: { ...comp, plan_nombre: plan?.nombre ?? comp.plan },
      consolidado: {
        cuentas_usadas: cuentas.length,
        cuentas_activas: cuentas.filter((c) => c.activo).length,
        instructores: suma('instructores'),
        cursos_activos: suma('cursos_activos'),
        grupos_vigentes: suma('grupos_vigentes'),
        solicitudes_pendientes: suma('solicitudes_pendientes'),
      },
      cuentas,
    });
  } catch (e) { handleError(res, e, 'empresarial.resumen', 'Error al cargar la supervisión empresarial'); }
}

// GET /api/mi-compania/cuentas/:sedeId
async function detalleCuenta(req, res) {
  try {
    const sedeId = enteroPositivo(req.params.sedeId);
    if (!sedeId) return res.status(404).json({ error: 'Cuenta no encontrada' });
    const [[cuenta]] = await pool.execute(`${RESUMEN_CUENTA} AND s.id = ?`, [...paramsResumen(req.usuario.compania_id), sedeId]);
    if (!cuenta) return res.status(404).json({ error: 'Cuenta no encontrada' });
    const [instructores] = await pool.execute(
      `SELECT i.id, u.nombre_completo, u.email, i.especialidad, (i.deleted_at IS NULL AND u.activo = 1) AS activo
       FROM instructor i JOIN usuario u ON u.id = i.usuario_id
       WHERE u.sede_id = ? AND i.deleted_at IS NULL ORDER BY u.nombre_completo`, [sedeId]);
    const [administradores] = await pool.execute(
      'SELECT id, nombre_completo, nombre_usuario, email, activo, ultimo_login FROM usuario WHERE sede_id = ? AND rol_id = ?',
      [sedeId, CAT.rol.ADMIN]);
    res.json({ cuenta, administradores, instructores });
  } catch (e) { handleError(res, e, 'empresarial.detalle', 'Error al cargar la cuenta'); }
}

module.exports = { resumen, detalleCuenta };
