const path = require('path');
const fs   = require('fs');
const { pool } = require('../config/db');
const { handleError } = require('../utils/response.utils');
const { filtroSede } = require('../utils/sede.utils');

const UPLOADS_DIR = path.join(__dirname, '../../uploads/documentos');
const RE_ARCHIVO  = /^doc_\d+_[a-z0-9]+\.pdf$/;

// Entrega el PDF de identidad de un aspirante solo a usuarios autenticados con
// rol de consulta (la ruta exige ADMIN). Reemplaza al antiguo
// acceso público a /uploads.
async function ver(req, res) {
  const { archivo } = req.params;
  if (!RE_ARCHIVO.test(archivo)) return res.status(400).json({ error: 'Nombre de archivo inválido' });

  try {
    // El documento pertenece a un aspirante, y este a la sede de su solicitud:
    // solo se entrega si está dentro del alcance de sede del usuario.
    const params = [archivo];
    const [filas] = await pool.execute(
      `SELECT 1 FROM aspirante a JOIN solicitud s ON s.id = a.solicitud_id
       WHERE a.documento_pdf = ?${filtroSede(req, 's.sede_id', params)} LIMIT 1`,
      params
    );
    const ruta = path.join(UPLOADS_DIR, archivo);
    if (!filas.length || !fs.existsSync(ruta)) {
      return res.status(404).json({ error: 'Documento no encontrado' });
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'inline; filename="documento.pdf"');
    res.setHeader('Cache-Control', 'private, no-store');
    res.sendFile(ruta);
  } catch (e) {
    handleError(res, e, 'ver documento', 'Error al cargar el documento');
  }
}

module.exports = { ver };
