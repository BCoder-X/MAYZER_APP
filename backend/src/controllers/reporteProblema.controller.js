const rateLimit = require('express-rate-limit');
const { pool }        = require('../config/db');
const { handleError } = require('../utils/response.utils');
const { enteroPositivo } = require('../utils/sede.utils');
const { registrarAuditoria } = require('../middleware/audit.middleware');
const { contextoComercial, COLUMNAS_COMPANIA, JOIN_COMPANIA_USUARIO } = require('../utils/compania.utils');
const { mayzerVersion } = require('../../package.json');

// REPORTES DE PROBLEMAS desde el panel (ADMINISTRADOR e INSTRUCTOR).
//  · El usuario solo envía `tipo` y `nota`. Quién es, su correo, rol, cuenta, compañía, plan, versión y
//    navegador los completa el SERVIDOR desde la sesión y la BD: lo que el cliente envíe de más se ignora, de
//    modo que nadie puede reportar «a nombre de» otra persona.
//  · Los atiende el SUPERVISOR (bandeja en «Contactos»).

const TIPOS = ['ERROR', 'ACCESO', 'INCIDENTE_TECNICO', 'CONSULTA'];
const ESTADOS = ['NUEVA', 'EN_GESTION', 'CERRADA'];
const NOTA_MIN = 10;
const NOTA_MAX = 2000;

// Máximo de reportes por usuario y hora (anti-abuso; se cuenta por usuario, no por IP).
const limitador = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: Number(process.env.REPORTES_LIMITE_HORA) || 10,
  standardHeaders: true, legacyHeaders: false,
  keyGenerator: (req) => `usuario:${req.usuario?.id ?? 'anon'}`,
  validate: { keyGeneratorIpFallback: false },
  message: { error: 'Has enviado muchos reportes en la última hora. Intenta de nuevo más tarde.' },
});

// POST /api/reportes-problema   { tipo, nota }
async function crear(req, res) {
  const tipo = typeof req.body?.tipo === 'string' ? req.body.tipo.trim() : '';
  const nota = typeof req.body?.nota === 'string' ? req.body.nota.trim() : '';
  const errores = {};
  if (!TIPOS.includes(tipo)) errores.tipo = 'Selecciona el tipo de reporte';
  if (nota.length < NOTA_MIN) errores.nota = `Cuéntanos un poco más (mínimo ${NOTA_MIN} caracteres)`;
  else if (nota.length > NOTA_MAX) errores.nota = `La nota admite máximo ${NOTA_MAX} caracteres`;
  if (Object.keys(errores).length) return res.status(400).json({ error: 'Revisa los campos marcados', errores });
  try {
    // Los datos del reportante salen de la BD (no del token ni del cuerpo).
    const [[u]] = await pool.execute(
      `SELECT u.id, u.nombre_completo, u.email, r.nombre AS rol, u.sede_id, s.nombre AS sede_nombre, u.rol_id,${COLUMNAS_COMPANIA}
       FROM usuario u
       JOIN rol r ON r.id = u.rol_id
       LEFT JOIN sede s ON s.id = u.sede_id${JOIN_COMPANIA_USUARIO}
       WHERE u.id = ?`, [req.usuario.id]);
    if (!u) return res.status(401).json({ error: 'Sesión inválida' });
    const ctx = contextoComercial(u);
    const [r] = await pool.execute(
      `INSERT INTO reporte_problema
         (usuario_id, sede_id, compania_id, nombre, email, rol, tipo_cuenta, sede_nombre, compania_nombre, plan, tipo, nota, version_app, navegador)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [u.id, u.sede_id ?? null, ctx.compania_id, u.nombre_completo, u.email, u.rol, ctx.tipo_cuenta, u.sede_nombre ?? null,
        ctx.compania_nombre, ctx.plan, tipo, nota, mayzerVersion ?? null, (req.get('user-agent') || '').slice(0, 255) || null]);
    await registrarAuditoria({ tabla: 'reporte_problema', operacion: 'CREATE', registroId: r.insertId, usuarioId: u.id,
      sedeId: u.sede_id ?? null, datoDespues: { tipo }, req });
    res.status(201).json({ id: r.insertId, mensaje: 'Tu reporte quedó registrado. El equipo de soporte lo revisará.' });
  } catch (e) { handleError(res, e, 'reporteProblema.crear', 'No se pudo registrar el reporte'); }
}

// GET /api/reportes-problema/mios — los últimos reportes del propio usuario.
async function mios(req, res) {
  try {
    const [filas] = await pool.execute(
      `SELECT id, tipo, nota, estado, created_at FROM reporte_problema WHERE usuario_id = ? ORDER BY created_at DESC, id DESC LIMIT 30`,
      [req.usuario.id]);
    res.json(filas);
  } catch (e) { handleError(res, e, 'reporteProblema.mios', 'Error al cargar tus reportes'); }
}

// GET /api/reportes-problema?tipo=&estado= — SUPERVISOR
async function listar(req, res) {
  try {
    const cond = []; const params = [];
    if (req.query.tipo) {
      if (!TIPOS.includes(req.query.tipo)) return res.status(400).json({ error: 'Tipo inválido' });
      cond.push('tipo = ?'); params.push(req.query.tipo);
    }
    if (req.query.estado) {
      if (!ESTADOS.includes(req.query.estado)) return res.status(400).json({ error: 'Estado inválido' });
      cond.push('estado = ?'); params.push(req.query.estado);
    }
    const [filas] = await pool.execute(
      `SELECT * FROM reporte_problema ${cond.length ? 'WHERE ' + cond.join(' AND ') : ''}
       ORDER BY FIELD(estado, 'NUEVA', 'EN_GESTION', 'CERRADA'), created_at DESC LIMIT 300`, params);
    res.json(filas);
  } catch (e) { handleError(res, e, 'reporteProblema.listar', 'Error al cargar los reportes'); }
}

// PATCH /api/reportes-problema/:id/estado { estado } — SUPERVISOR
async function cambiarEstado(req, res) {
  const id = enteroPositivo(req.params.id);
  const estado = req.body?.estado;
  if (!id) return res.status(400).json({ error: 'Reporte inválido' });
  if (!ESTADOS.includes(estado)) return res.status(400).json({ error: 'Estado inválido' });
  try {
    const [r] = await pool.execute('UPDATE reporte_problema SET estado = ?, atendido_por = ? WHERE id = ?', [estado, req.usuario.id, id]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Reporte no encontrado' });
    await registrarAuditoria({ tabla: 'reporte_problema', operacion: 'ESTADO', registroId: id, usuarioId: req.usuario.id,
      sedeId: null, datoDespues: { estado }, req });
    res.json({ mensaje: 'Estado actualizado' });
  } catch (e) { handleError(res, e, 'reporteProblema.estado', 'Error al actualizar el reporte'); }
}

module.exports = { crear, mios, listar, cambiarEstado, limitador, TIPOS };
