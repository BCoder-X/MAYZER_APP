const { pool }        = require('../config/db');
const { handleError } = require('../utils/response.utils');
const { registrarAuditoria } = require('../middleware/audit.middleware');
const { PLANES_PROTEGIDOS, CARACTERISTICAS_B2B } = require('../config/planes');
const { formatearPlan, listarPlanes, obtenerPlan, validarPlan, codigoParaPaquete } = require('../utils/plan.utils');

// Administración de PLANES y PAQUETES (solo SUPERVISOR) + catálogo público.
//  · Los cambios se ven al instante en la web pública y en los menús (se leen de la BD, sin caché).
//  · Un paquete personalizado es un plan B2B con la cantidad de cuentas que se elija.
//  · Los precios son de referencia: no hay cobro automático.

const auditar = (req, operacion, codigo, antes, despues) => registrarAuditoria({
  tabla: 'plan', operacion, registroId: null, usuarioId: req.usuario.id, sedeId: null,
  datoAntes: antes ?? null, datoDespues: { codigo, ...(despues ?? {}) }, req,
});

// GET /api/public/planes — solo planes visibles, sin autenticación.
async function publicos(req, res) {
  try {
    const filas = await listarPlanes(pool, { soloActivos: true });
    res.set('Cache-Control', 'no-cache');   // los cambios del SUPERVISOR deben verse de inmediato
    res.json({ moneda: 'COP', periodicidad: 'mensual', planes: filas.map((f) => formatearPlan(f)) });
  } catch (e) { handleError(res, e, 'planes.publicos', 'No se pudieron cargar los planes'); }
}

// GET /api/planes — todos (incluye ocultos y cuántas compañías usan cada plan).
async function listar(req, res) {
  try {
    const filas = await listarPlanes(pool);
    res.json({ planes: filas.map((f) => formatearPlan(f, { completo: true })), caracteristicasB2BSugeridas: CARACTERISTICAS_B2B });
  } catch (e) { handleError(res, e, 'planes.listar', 'Error al cargar los planes'); }
}

// POST /api/planes — paquete personalizado B2B con la cantidad de cuentas elegida.
async function crear(req, res) {
  const { errores, datos } = validarPlan(req.body, { creacion: true });
  if (Object.keys(errores).length) return res.status(400).json({ error: 'Revisa los campos marcados', errores });
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const codigo = await codigoParaPaquete(conn, datos.cuentas);
    await conn.execute(
      `INSERT INTO plan (codigo, nombre, segmento, precio_mensual, cuentas, max_instructores, max_cursos, descripcion, caracteristicas, destacado, activo, predeterminado)
       VALUES (?, ?, 'B2B', ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [codigo, datos.nombre, datos.precio_mensual, datos.cuentas, datos.max_instructores ?? null, datos.max_cursos ?? null,
        datos.descripcion ?? `${datos.cuentas} cuentas institucionales`,
        datos.caracteristicas ?? JSON.stringify(CARACTERISTICAS_B2B), datos.destacado ?? 0, datos.activo ?? 1]);
    await conn.commit();
    await auditar(req, 'CREATE', codigo, null, { nombre: datos.nombre, cuentas: datos.cuentas, precio: datos.precio_mensual });
    res.status(201).json({ codigo, mensaje: 'Paquete creado' });
  } catch (e) {
    await conn.rollback();
    handleError(res, e, 'planes.crear', 'Error al crear el paquete');
  } finally { conn.release(); }
}

// PATCH /api/planes/:codigo — nombre, precio, características, límites, visibilidad.
async function actualizar(req, res) {
  const codigo = req.params.codigo;
  const { errores, datos } = validarPlan(req.body, { creacion: false });
  if (Object.keys(errores).length) return res.status(400).json({ error: 'Revisa los campos marcados', errores });
  if (!Object.keys(datos).length) return res.status(400).json({ error: 'No hay cambios para guardar' });
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[actual]] = await conn.query('SELECT * FROM plan WHERE codigo = ? FOR UPDATE', [codigo]);
    if (!actual) { await conn.rollback(); return res.status(404).json({ error: 'Plan no encontrado' }); }
    const protegido = PLANES_PROTEGIDOS.includes(codigo);
    if (protegido && datos.activo === 0) {
      await conn.rollback();
      return res.status(409).json({ error: 'Este plan lo usa el sistema y no se puede ocultar' });
    }
    if (datos.cuentas !== undefined && datos.cuentas !== actual.cuentas) {
      if (protegido) { await conn.rollback(); return res.status(409).json({ error: 'La cantidad de cuentas de este plan no se puede cambiar' }); }
      const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM compania WHERE plan = ?', [codigo]);
      if (n > 0) {
        await conn.rollback();
        return res.status(409).json({ error: `No se puede cambiar la cantidad de cuentas: ${n} compañía(s) ya contrataron este plan. Crea un paquete nuevo.` });
      }
    }
    const sets = Object.keys(datos).map((k) => `${k} = ?`).join(', ');
    await conn.execute(`UPDATE plan SET ${sets} WHERE codigo = ?`, [...Object.values(datos), codigo]);
    await conn.commit();
    await auditar(req, 'UPDATE', codigo, { nombre: actual.nombre, precio: actual.precio_mensual, cuentas: actual.cuentas },
      { cambios: Object.keys(datos) });
    res.json({ mensaje: 'Plan actualizado' });
  } catch (e) {
    await conn.rollback();
    handleError(res, e, 'planes.actualizar', 'Error al actualizar el plan');
  } finally { conn.release(); }
}

// DELETE /api/planes/:codigo — solo paquetes personalizados que ninguna compañía use.
async function eliminar(req, res) {
  const codigo = req.params.codigo;
  try {
    const plan = await obtenerPlan(pool, codigo);
    if (!plan) return res.status(404).json({ error: 'Plan no encontrado' });
    if (plan.predeterminado) return res.status(409).json({ error: 'Los planes predeterminados no se eliminan; puedes ocultarlos' });
    if (Number(plan.companias_usando) > 0) {
      return res.status(409).json({ error: `${plan.companias_usando} compañía(s) usan este paquete. Ocúltalo para retirarlo de la web.` });
    }
    await pool.execute('DELETE FROM plan WHERE codigo = ?', [codigo]);
    await auditar(req, 'DELETE', codigo, { nombre: plan.nombre, cuentas: plan.cuentas });
    res.json({ mensaje: 'Paquete eliminado' });
  } catch (e) {
    if (e.code === 'ER_ROW_IS_REFERENCED_2') return res.status(409).json({ error: 'El paquete está en uso y no se puede eliminar' });
    handleError(res, e, 'planes.eliminar', 'Error al eliminar el paquete');
  }
}

module.exports = { publicos, listar, crear, actualizar, eliminar };
