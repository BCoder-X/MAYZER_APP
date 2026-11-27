const bcrypt = require('bcryptjs');
const fs     = require('fs');
const { pool }               = require('../config/db');
const { handleError }        = require('../utils/response.utils');
const { registrarAuditoria } = require('../middleware/audit.middleware');
const R = require('../utils/respaldo.utils');

// Módulo de respaldos (solo SUPERVISOR; ver routes/respaldo.routes.js y utils/respaldo.utils.js).
// Las acciones del SUPERVISOR son globales: se auditan con sede_id NULL.

const auditar = (req, operacion, id) => registrarAuditoria({
  tabla: 'respaldo', operacion, usuarioId: req.usuario.id, sedeId: null,
  datoDespues: id ? { id } : null, req,
});

async function estado(req, res) {
  try {
    const dir   = R.dirRespaldos();
    const ahora = Date.now();
    const est   = R.leerEstado(dir);
    const respaldos = R.listarRespaldos(dir);
    const disco = R.espacioDisco(dir);

    res.json({
      servicio: {
        activo:  R.servicioActivo(est, ahora),
        ocupado: est?.ocupado === true,
        tarea:   est?.tarea ?? null,
        latido:  est?.latido ?? null,
      },
      configuracion: {
        hora: est?.hora ?? null,
        retencion_dias: est?.retencion_dias ?? null,
        minimo_conservar: est?.minimo_conservar ?? null,
        cifrado: est?.cifrado ?? null,
      },
      en_cola: R.hayCola(dir),
      salud: R.evaluarSalud({ respaldos, estado: est, disco, ahora }),
      disco,
      respaldos: respaldos.map((m) => R.publicar(dir, m)),
    });
  } catch (e) {
    handleError(res, e, 'respaldo.estado', 'Error al consultar los respaldos');
  }
}

async function solicitar(req, res) {
  try {
    const dir = R.dirRespaldos();
    const est = R.leerEstado(dir);
    if (!R.servicioActivo(est)) {
      return res.status(503).json({ error: 'El servicio de respaldos no está disponible. Revisa el contenedor «backup».' });
    }
    if (est.ocupado || R.hayCola(dir)) {
      return res.status(409).json({ error: 'Ya hay un respaldo en curso o en espera.' });
    }
    R.crearSolicitud(dir, req.usuario.id);
    await auditar(req, 'SOLICITAR');
    res.status(202).json({ mensaje: 'Respaldo solicitado. Aparecerá en la lista en unos minutos.' });
  } catch (e) {
    handleError(res, e, 'respaldo.solicitar', 'No se pudo solicitar el respaldo');
  }
}

// POST (no GET) para no poner la contraseña en la URL. Exige volver a escribir la contraseña
// del Supervisor: el archivo contiene datos personales y de salud de los aspirantes.
async function descargar(req, res) {
  const { id } = req.params;
  const contrasena = req.body?.contrasena;
  if (!R.esIdValido(id)) return res.status(400).json({ error: 'Identificador de respaldo inválido' });
  if (typeof contrasena !== 'string' || contrasena === '') {
    return res.status(400).json({ error: 'Escribe tu contraseña para descargar el respaldo' });
  }

  try {
    const [[u]] = await pool.execute('SELECT contrasena_hash FROM usuario WHERE id = ? AND activo = 1', [req.usuario.id]);
    if (!u) return res.status(401).json({ error: 'Usuario inactivo o no existe' });

    if (!(await bcrypt.compare(contrasena, u.contrasena_hash))) {
      res.locals.passwordIncorrecta = true;   // solo estos intentos cuentan para el límite (ver routes/respaldo.routes.js)
      await auditar(req, 'DESCARGA_DENEGADA', id);
      return res.status(400).json({ error: 'La contraseña es incorrecta' });
    }

    const dir   = R.dirRespaldos();
    const meta  = R.leerMeta(dir, id);
    const ruta  = R.rutaDescargable(dir, meta);
    if (!ruta) return res.status(404).json({ error: 'El respaldo no existe o no está disponible' });

    const { size } = fs.statSync(ruta);
    await auditar(req, 'DESCARGAR', id);
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Length', size);
    res.setHeader('Content-Disposition', `attachment; filename="${meta.archivo}"`);
    // no-transform: el middleware de compresión no debe gastar CPU en un archivo ya comprimido/cifrado.
    res.setHeader('Cache-Control', 'no-store, no-transform');
    const flujo = fs.createReadStream(ruta);
    flujo.on('error', (err) => {
      console.error('[respaldo.descargar]', err.message);
      if (!res.headersSent) res.status(500).json({ error: 'Error al leer el respaldo' }); else res.destroy(err);
    });
    flujo.pipe(res);
  } catch (e) {
    handleError(res, e, 'respaldo.descargar', 'No se pudo descargar el respaldo');
  }
}

module.exports = { estado, solicitar, descargar };
