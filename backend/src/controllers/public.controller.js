const fs   = require('fs');
const { pool, CAT } = require('../config/db');
const { cifrar, hashBusqueda } = require('../utils/crypto.utils');
const { handleError } = require('../utils/response.utils');
const { MAX_ASPIRANTES, validarEmpresa, validarAspirante, validarFormaSolicitud } = require('../utils/validacion.reglas');
const { enteroPositivo } = require('../utils/sede.utils');
const { normalizarTipoEntidad } = require('../utils/tipoEntidad.utils');

// Cursos ofrecidos por UNA sede (cada sede maneja su propio catálogo).
async function listarCursos(req, res) {
  const sedeId = enteroPositivo(req.query.sede_id);
  if (!sedeId) return res.status(400).json({ error: 'Selecciona la sede' });
  try {
    const [filas] = await pool.execute(
      `SELECT c.id, c.nombre, c.descripcion, c.intensidad_horaria, c.requerimientos_inscripcion
       FROM curso c JOIN sede s ON s.id = c.sede_id JOIN compania co ON co.id = s.compania_id
       WHERE c.sede_id = ? AND s.activo = 1 AND co.activo = 1 AND c.activo = 1 AND c.deleted_at IS NULL
       ORDER BY c.nombre`,
      [sedeId]
    );
    res.json(filas);
  } catch (e) {
    handleError(res, e, 'listarCursos', 'Error al cargar cursos');
  }
}

// ?con_sedes=1 → solo ciudades que tienen al menos una sede activa (selector de ingreso).
async function listarCiudades(req, res) {
  try {
    const conSedes = req.query.con_sedes === '1';
    const [filas] = await pool.execute(
      conSedes
        ? `SELECT DISTINCT c.id, c.nombre, c.departamento
           FROM ciudad c JOIN sede s ON s.ciudad_id = c.id AND s.activo = 1
           ORDER BY c.nombre`
        : 'SELECT id, nombre, departamento FROM ciudad ORDER BY nombre'
    );
    res.json(filas);
  } catch (e) {
    handleError(res, e, 'listarCiudades', 'Error al cargar ciudades');
  }
}

// Sedes activas, opcionalmente de una ciudad (?ciudad_id=). Datos públicos mínimos.
async function listarSedes(req, res) {
  try {
    const ciudadId = req.query.ciudad_id === undefined ? null : enteroPositivo(req.query.ciudad_id);
    if (req.query.ciudad_id !== undefined && !ciudadId) return res.status(400).json({ error: 'Ciudad inválida' });
    const [filas] = await pool.execute(
      `SELECT s.id, s.nombre, s.ciudad_id, c.nombre AS ciudad_nombre
       FROM sede s JOIN ciudad c ON c.id = s.ciudad_id JOIN compania co ON co.id = s.compania_id
       WHERE s.activo = 1 AND co.activo = 1${ciudadId ? ' AND s.ciudad_id = ?' : ''}
       ORDER BY c.nombre, s.nombre`,
      ciudadId ? [ciudadId] : []
    );
    res.json(filas);
  } catch (e) {
    handleError(res, e, 'listarSedes', 'Error al cargar sedes');
  }
}

async function insertarAspirante(conn, aspirante, indice, pdfMap, solicitudId, empresaId) {
  const archivoPdf     = pdfMap[String(indice)];
  const nombreCompleto = [
    aspirante.nombre1?.trim(), aspirante.nombre2?.trim(),
    aspirante.apellido1?.trim(), aspirante.apellido2?.trim(),
  ].filter(Boolean).join(' ');

  const [resultadoAsp] = await conn.execute(
    `INSERT INTO aspirante
       (solicitud_id, nombre1, nombre2, apellido1, apellido2, nombre_completo,
        tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      solicitudId,
      aspirante.nombre1.trim(), aspirante.nombre2?.trim() || '',
      aspirante.apellido1.trim(), aspirante.apellido2?.trim() || '',
      nombreCompleto,
      aspirante.tipo_documento || 'CC',
      cifrar(aspirante.numero_documento.trim()),
      hashBusqueda(aspirante.numero_documento.trim()),
      cifrar(aspirante.email.trim()),
      cifrar(aspirante.telefono.trim()),
      aspirante.fecha_nacimiento,
      CAT.aspEstado.PENDIENTE,
      archivoPdf.filename,
    ]
  );
  const aspiranteId = resultadoAsp.insertId;

  const med = aspirante.medico || {};
  await conn.execute(
    `INSERT INTO aspirante_medico (aspirante_id, tipo_sangre, eps, arl, antecedentes, medicamentos)
     VALUES (?,?,?,?,?,?)`,
    [
      aspiranteId,
      med.tipo_sangre   || null,
      med.eps           ? cifrar(med.eps)           : null,
      med.arl           ? cifrar(med.arl)           : null,
      med.antecedentes  ? cifrar(med.antecedentes)  : null,
      med.medicamentos  ? cifrar(med.medicamentos)  : null,
    ]
  );

  const contacto = aspirante.contacto || {};
  if (contacto.nombre?.trim()) {
    await conn.execute(
      `INSERT INTO aspirante_contacto_emergencia
         (aspirante_id, nombre, telefono, telefono_emergencia2, telefono_emergencia3)
       VALUES (?,?,?,?,?)`,
      [
        aspiranteId,
        contacto.nombre.trim(),
        contacto.telefono?.trim()             || '',
        contacto.telefono_emergencia2?.trim() || null,
        contacto.telefono_emergencia3?.trim() || null,
      ]
    );
  }

  const laboral = aspirante.laboral || {};
  if (laboral.nivel_academico) {
    await conn.execute(
      `INSERT INTO aspirante_laboral
         (aspirante_id, empresa_id, nivel_academico, cargo, area_trabajo, sector, vinculacion)
       VALUES (?,?,?,?,?,?,?)`,
      [
        aspiranteId, empresaId,
        laboral.nivel_academico,
        laboral.cargo       || null,
        laboral.area_trabajo || null,
        laboral.sector      || null,
        laboral.vinculacion || null,
      ]
    );
  }
}

function borrarArchivos(archivos) {
  for (const archivo of (archivos || [])) {
    try { fs.unlinkSync(archivo.path); } catch {}
  }
}

// Comprueba la firma real del archivo: el mimetype lo declara el cliente.
function esPdfReal(archivo) {
  try {
    const fd  = fs.openSync(archivo.path, 'r');
    const buf = Buffer.alloc(5);
    fs.readSync(fd, buf, 0, 5, 0);
    fs.closeSync(fd);
    return buf.toString('latin1') === '%PDF-';
  } catch { return false; }
}

// Cualquier excepción inesperada elimina los PDF ya guardados (no deben quedar huérfanos en disco).
async function crearSolicitud(req, res, next) {
  try { await crearSolicitudInterna(req, res); }
  catch (e) { borrarArchivos(req.files); next(e); }
}

async function crearSolicitudInterna(req, res) {
  // Cualquier rechazo previo a la transacción elimina los archivos ya subidos.
  const rechazar = (mensaje) => {
    borrarArchivos(req.files);
    return res.status(400).json({ error: mensaje });
  };

  let parsed;
  try { parsed = JSON.parse(req.body.data || '{}'); }
  catch { return rechazar('Datos JSON inválidos'); }

  const errorForma = validarFormaSolicitud(parsed);
  if (errorForma) return rechazar(errorForma);

  const { empresa, curso_id, aspirantes } = parsed;
  // «grupo SENA» (valor anterior a 2.1, de un formulario en caché) se acepta como «institucion».
  const tipo_entidad = normalizarTipoEntidad(parsed.tipo_entidad ?? 'empresa');
  const sedeId = enteroPositivo(parsed.sede_id);
  // Ciudad elegida al inicio del flujo (distinta de empresa.ciudad_id, que es la de la empresa).
  const ciudadSedeId = enteroPositivo(parsed.ciudad_sede_id);

  const errorEmpresa = validarEmpresa(empresa, tipo_entidad, aspirantes);
  if (errorEmpresa) return rechazar(errorEmpresa);
  if (!ciudadSedeId)         return rechazar('Selecciona la ciudad');
  if (!sedeId)               return rechazar('Selecciona la sede');
  if (!curso_id)             return rechazar('Selecciona el curso');
  if (!aspirantes?.length)   return rechazar('Debe incluir al menos un aspirante');
  if (aspirantes.length > MAX_ASPIRANTES) return rechazar(`Máximo ${MAX_ASPIRANTES} aspirantes`);

  const pdfMap = {};
  for (const archivo of (req.files || [])) {
    const coincidencia = archivo.fieldname.match(/^pdf_(\d+)$/);
    if (!coincidencia) { borrarArchivos([archivo]); continue; }
    if (pdfMap[coincidencia[1]]) borrarArchivos([pdfMap[coincidencia[1]]]);
    pdfMap[coincidencia[1]] = archivo;
  }
  req.files = Object.values(pdfMap);
  if (req.files.some(a => !esPdfReal(a))) return rechazar('Todos los documentos deben ser archivos PDF válidos');

  for (let i = 0; i < aspirantes.length; i++) {
    const error = validarAspirante(aspirantes[i], i, pdfMap);
    if (error) return rechazar(error);
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // La sede la elige el solicitante, pero se valida: debe existir, estar activa, pertenecer
    // a la ciudad elegida y el curso solicitado debe pertenecer a ESA sede.
    const [[sedeFila]] = await conn.execute(
      `SELECT s.activo AND co.activo AS activo, s.ciudad_id FROM sede s JOIN compania co ON co.id = s.compania_id WHERE s.id = ?`, [sedeId]);
    if (!sedeFila || !sedeFila.activo) {
      await conn.rollback();
      return rechazar('La sede seleccionada no está disponible');
    }
    if (sedeFila.ciudad_id !== ciudadSedeId) {
      await conn.rollback();
      return rechazar('La sede seleccionada no pertenece a la ciudad elegida');
    }
    const [cursoOk] = await conn.execute(
      'SELECT 1 FROM curso WHERE id = ? AND sede_id = ? AND activo = 1 AND deleted_at IS NULL',
      [Number(curso_id), sedeId]
    );
    if (!cursoOk.length) {
      await conn.rollback();
      return rechazar('El curso no está disponible en la sede seleccionada');
    }

    let empresaId;
    const [filasEmpresa] = await conn.execute('SELECT id FROM empresa WHERE nit = ?', [empresa.nit.trim()]);
    if (filasEmpresa.length) {
      // Si el NIT ya existe se reutiliza el registro tal como está: un envío
      // anónimo no puede modificar los datos de contacto de una empresa registrada.
      empresaId = filasEmpresa[0].id;
    } else {
      const [resultado] = await conn.execute(
        `INSERT INTO empresa
           (nombre, nit, email, telefono, nombre_contacto, cargo_contacto, ciudad_id, direccion, tipo_entidad)
         VALUES (?,?,?,?,?,?,?,?,?)`,
        [
          empresa.nombre.trim(), empresa.nit.trim(), empresa.email.trim(),
          empresa.telefono || null, empresa.nombre_contacto || null, empresa.cargo_contacto || null,
          Number(empresa.ciudad_id), empresa.direccion || null, tipo_entidad,
        ]
      );
      empresaId = resultado.insertId;
    }

    const [resultadoSolicitud] = await conn.execute(
      'INSERT INTO solicitud (empresa_id, curso_id, sede_id, num_aspirantes, estado_id) VALUES (?,?,?,?,?)',
      [empresaId, Number(curso_id), sedeId, aspirantes.length, CAT.solEstado.PENDIENTE]
    );
    const solicitudId = resultadoSolicitud.insertId;

    for (let i = 0; i < aspirantes.length; i++) {
      await insertarAspirante(conn, aspirantes[i], i, pdfMap, solicitudId, empresaId);
    }

    await conn.commit();
    res.status(201).json({
      mensaje: '✅ Solicitud enviada correctamente. La sede seleccionada revisará los datos y notificará por correo.',
      solicitud_id: solicitudId,
      empresa: empresa.nombre.trim(),
      aspirantes: aspirantes.length,
    });
  } catch (e) {
    await conn.rollback();
    for (const archivo of (req.files || [])) {
      try { fs.unlinkSync(archivo.path); } catch {}
    }
    handleError(res, e, 'crearSolicitud', 'Error al procesar la solicitud. Intenta de nuevo.');
  } finally {
    conn.release();
  }
}

module.exports = {
  listarSedes, listarCursos, listarCiudades, crearSolicitud };
