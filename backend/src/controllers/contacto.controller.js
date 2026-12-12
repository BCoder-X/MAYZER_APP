const { pool }        = require('../config/db');
const { cifrar, descifrar } = require('../utils/crypto.utils');
const { handleError } = require('../utils/response.utils');
const { enteroPositivo } = require('../utils/sede.utils');
const { registrarAuditoria } = require('../middleware/audit.middleware');

// Contacto comercial y soporte técnico (formularios públicos). Las solicitudes se GUARDAN en la base de
// datos (correo y teléfono cifrados) y las atiende el SUPERVISOR desde su bandeja. No se envía correo
// automático: el mensaje de éxito solo confirma que la solicitud quedó registrada.

const RE_NOMBRE   = /^[a-zA-ZÁÉÍÓÚÑÜáéíóúñü][a-zA-ZÁÉÍÓÚÑÜáéíóúñü\s.'-]*$/;
const RE_EMAIL    = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RE_TELEFONO = /^[0-9+()\-\s]{7,20}$/;

const MOTIVOS_COMERCIAL = ['INFORMACION', 'COTIZACION', 'CONTRATACION', 'DEMOSTRACION'];
const CATEGORIAS_SOPORTE = ['ACCESO', 'ERROR', 'INCIDENTE_TECNICO', 'CONSULTA'];
const TIPOS_CLIENTE = ['PROFESIONAL', 'EMPRESARIAL'];
const ESTADOS = ['NUEVA', 'EN_GESTION', 'CERRADA'];

const texto = (v) => (typeof v === 'string' ? v.trim().replace(/[ \t]+/g, ' ') : '');

function validarComun(b, errores) {
  const nombre = texto(b.nombre);
  const email = texto(b.email).toLowerCase();
  const tipoCliente = texto(b.tipo_cliente);
  const mensaje = typeof b.mensaje === 'string' ? b.mensaje.trim() : '';
  if (nombre.length < 2 || nombre.length > 150) errores.nombre = 'Ingresa tu nombre (2 a 150 caracteres)';
  else if (!RE_NOMBRE.test(nombre)) errores.nombre = 'El nombre solo debe contener letras';
  if (!email) errores.email = 'El correo es obligatorio';
  else if (email.length > 150 || !RE_EMAIL.test(email)) errores.email = 'Ingresa un correo electrónico válido';
  if (!TIPOS_CLIENTE.includes(tipoCliente)) errores.tipo_cliente = 'Selecciona el tipo de cliente';
  if (mensaje.length < 10) errores.mensaje = 'Cuéntanos un poco más (mínimo 10 caracteres)';
  else if (mensaje.length > 2000) errores.mensaje = 'El mensaje admite máximo 2000 caracteres';
  return { nombre, email, tipoCliente, mensaje };
}

async function guardar(res, f) {
  const [r] = await pool.execute(
    `INSERT INTO contacto_solicitud
       (tipo, nombre, organizacion, email, telefono, tipo_cliente, cuentas_requeridas, categoria, mensaje, informacion_adicional)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
    [f.tipo, f.nombre, f.organizacion ?? null, cifrar(f.email), f.telefono ? cifrar(f.telefono) : null, f.tipoCliente,
     f.cuentas ?? null, f.categoria, f.mensaje, f.informacion ?? null]);
  res.status(201).json({ id: r.insertId, mensaje: 'Tu solicitud quedó registrada. Nuestro equipo te responderá al correo indicado.' });
}

// POST /api/public/contacto/comercial
async function crearComercial(req, res) {
  try {
    const b = req.body ?? {};
    const errores = {};
    const c = validarComun(b, errores);
    const organizacion = texto(b.organizacion);
    const telefono = texto(b.telefono);
    const motivo = texto(b.motivo);
    let cuentas = b.cuentas === undefined || b.cuentas === '' ? null : Number(b.cuentas);
    if (c.tipoCliente === 'EMPRESARIAL' && !organizacion) errores.organizacion = 'Indica la empresa o institución';
    if (organizacion.length > 150) errores.organizacion = 'Máximo 150 caracteres';
    if (!telefono) errores.telefono = 'El teléfono es obligatorio';
    else if (!RE_TELEFONO.test(telefono)) errores.telefono = 'Teléfono inválido (7 a 20 dígitos)';
    if (cuentas === null) cuentas = c.tipoCliente === 'PROFESIONAL' ? 1 : null;
    if (cuentas === null || !Number.isInteger(cuentas) || cuentas < 1 || cuentas > 1000) errores.cuentas = 'Indica cuántas cuentas necesitas (1 a 1000)';
    else if (c.tipoCliente === 'PROFESIONAL' && cuentas !== 1) errores.cuentas = 'El plan Profesional incluye una cuenta individual';
    if (!MOTIVOS_COMERCIAL.includes(motivo)) errores.motivo = 'Selecciona el motivo de contacto';
    if (Object.keys(errores).length) return res.status(400).json({ error: 'Revisa los campos marcados', errores });
    await guardar(res, { tipo: 'COMERCIAL', nombre: c.nombre, organizacion: organizacion || null, email: c.email,
      telefono, tipoCliente: c.tipoCliente, cuentas, categoria: motivo, mensaje: c.mensaje });
  } catch (e) { handleError(res, e, 'contacto.comercial', 'No se pudo registrar tu solicitud'); }
}

// POST /api/public/contacto/soporte
async function crearSoporte(req, res) {
  try {
    const b = req.body ?? {};
    const errores = {};
    const c = validarComun(b, errores);
    const categoria = texto(b.categoria);
    const informacion = typeof b.informacion_adicional === 'string' ? b.informacion_adicional.trim() : '';
    if (!CATEGORIAS_SOPORTE.includes(categoria)) errores.categoria = 'Selecciona la categoría del problema';
    if (informacion.length > 1000) errores.informacion_adicional = 'Máximo 1000 caracteres';
    if (Object.keys(errores).length) return res.status(400).json({ error: 'Revisa los campos marcados', errores });
    await guardar(res, { tipo: 'SOPORTE', nombre: c.nombre, email: c.email, tipoCliente: c.tipoCliente,
      categoria, mensaje: c.mensaje, informacion: informacion || null });
  } catch (e) { handleError(res, e, 'contacto.soporte', 'No se pudo registrar tu solicitud'); }
}

// GET /api/contactos?tipo=COMERCIAL|SOPORTE&estado=NUEVA|EN_GESTION|CERRADA — SUPERVISOR
async function listar(req, res) {
  try {
    const cond = []; const params = [];
    if (req.query.tipo) {
      if (!['COMERCIAL', 'SOPORTE'].includes(req.query.tipo)) return res.status(400).json({ error: 'Tipo inválido' });
      cond.push('tipo = ?'); params.push(req.query.tipo);
    }
    if (req.query.estado) {
      if (!ESTADOS.includes(req.query.estado)) return res.status(400).json({ error: 'Estado inválido' });
      cond.push('estado = ?'); params.push(req.query.estado);
    }
    const [filas] = await pool.execute(
      `SELECT id, tipo, nombre, organizacion, email, telefono, tipo_cliente, cuentas_requeridas, categoria,
              mensaje, informacion_adicional, estado, created_at
       FROM contacto_solicitud ${cond.length ? 'WHERE ' + cond.join(' AND ') : ''}
       ORDER BY FIELD(estado, 'NUEVA', 'EN_GESTION', 'CERRADA'), created_at DESC LIMIT 300`, params);
    res.json(filas.map((f) => ({ ...f, email: descifrar(f.email), telefono: f.telefono ? descifrar(f.telefono) : null })));
  } catch (e) { handleError(res, e, 'contacto.listar', 'Error al cargar las solicitudes'); }
}

// PATCH /api/contactos/:id/estado { estado } — SUPERVISOR
async function cambiarEstado(req, res) {
  const id = enteroPositivo(req.params.id);
  const estado = req.body?.estado;
  if (!id) return res.status(400).json({ error: 'Solicitud inválida' });
  if (!ESTADOS.includes(estado)) return res.status(400).json({ error: 'Estado inválido' });
  try {
    const [r] = await pool.execute('UPDATE contacto_solicitud SET estado = ?, atendido_por = ? WHERE id = ?', [estado, req.usuario.id, id]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Solicitud no encontrada' });
    await registrarAuditoria({ tabla: 'contacto_solicitud', operacion: 'ESTADO', registroId: id, usuarioId: req.usuario.id,
      sedeId: null, datoDespues: { estado }, req });
    res.json({ mensaje: 'Estado actualizado' });
  } catch (e) { handleError(res, e, 'contacto.estado', 'Error al actualizar la solicitud'); }
}

module.exports = { crearComercial, crearSoporte, listar, cambiarEstado };
