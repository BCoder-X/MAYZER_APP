const { pool } = require('../config/db');
const { redactarSensibles } = require('../utils/auditoria.utils');

// `sedeId` explícito tiene prioridad (p. ej. login, cuando aún no hay req.usuario);
// si no, se toma la sede de la sesión (null para el SUPERVISOR = acción global).
async function registrarAuditoria({ tabla, operacion, registroId, usuarioId, sedeId, datoAntes, datoDespues, req }) {
  try {
    const ip = req?.ip || null;
    const userAgent = req?.headers['user-agent']?.substring(0, 500) || null;

    await pool.execute(
      `INSERT INTO auditoria_log
        (tabla, operacion, registro_id, usuario_id, sede_id, dato_antes, dato_despues, ip_origen, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        tabla,
        operacion,
        registroId || null,
        usuarioId || null,
        (sedeId !== undefined ? sedeId : req?.usuario?.sede_id) ?? null,
        datoAntes ? JSON.stringify(redactarSensibles(datoAntes)) : null,
        datoDespues ? JSON.stringify(redactarSensibles(datoDespues)) : null,
        ip,
        userAgent,
      ]
    );
  } catch (error) {
    console.error('Error en auditoría:', error.message);
  }
}

module.exports = { registrarAuditoria };
