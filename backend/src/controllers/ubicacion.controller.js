const { pool }               = require('../config/db');
const { handleError }        = require('../utils/response.utils');
const { registrarAuditoria } = require('../middleware/audit.middleware');
const { enteroPositivo }     = require('../utils/sede.utils');
const { validarNombreUbicacion, idDeCuerpo } = require('../utils/ubicacion.utils');

// Listados de países y ciudades. `ciudad.pais` guarda el nombre del país y lo referencia
// (clave foránea sobre `pais.nombre`): renombrar un país se propaga a sus ciudades y un país
// con ciudades no se puede borrar. Una ciudad usada por sedes o empresas tampoco se borra.
// Módulo exclusivo del SUPERVISOR (lo impone el router): lectura y escritura.

const esFkBloqueada = (e) => e.code === 'ER_ROW_IS_REFERENCED_2' || e.errno === 1451;
const esDuplicado   = (e) => e.code === 'ER_DUP_ENTRY' || e.errno === 1062;

const CIUDAD_SQL = `
  SELECT c.id, c.nombre, c.departamento, c.pais, p.id AS pais_id,
         (EXISTS (SELECT 1 FROM sede s    WHERE s.ciudad_id = c.id)
          OR EXISTS (SELECT 1 FROM empresa e WHERE e.ciudad_id = c.id)) AS en_uso
  FROM ciudad c JOIN pais p ON p.nombre = c.pais`;

async function paisPorId(id) {
  const n = enteroPositivo(id);
  if (!n) return null;
  const [[fila]] = await pool.execute('SELECT id, nombre FROM pais WHERE id = ?', [n]);
  return fila || null;
}

async function ciudadPorId(id) {
  const n = enteroPositivo(id);
  if (!n) return null;
  const [[fila]] = await pool.execute(`${CIUDAD_SQL} WHERE c.id = ?`, [n]);
  return fila || null;
}

// ── Países ───────────────────────────────────────────────────────────────────

// GET /api/ubicaciones/paises
async function listarPaises(req, res) {
  try {
    const [filas] = await pool.execute(
      `SELECT p.id, p.nombre, COUNT(c.id) AS total_ciudades
       FROM pais p LEFT JOIN ciudad c ON c.pais = p.nombre
       GROUP BY p.id, p.nombre ORDER BY p.nombre`
    );
    res.json(filas);
  } catch (e) {
    handleError(res, e, 'ubicacion.listarPaises', 'Error al cargar los países');
  }
}

// POST /api/ubicaciones/paises  { nombre }
async function crearPais(req, res) {
  const v = validarNombreUbicacion(req.body?.nombre, 'El nombre del país');
  if (v.error) return res.status(400).json({ error: v.error });
  try {
    const [r] = await pool.execute('INSERT INTO pais (nombre) VALUES (?)', [v.valor]);
    registrarAuditoria({ tabla: 'pais', operacion: 'INSERT', registroId: r.insertId, usuarioId: req.usuario.id, datoDespues: { nombre: v.valor }, req });
    res.status(201).json({ id: r.insertId, nombre: v.valor, total_ciudades: 0 });
  } catch (e) {
    if (esDuplicado(e)) return res.status(409).json({ error: `Ya existe el país «${v.valor}»` });
    handleError(res, e, 'ubicacion.crearPais', 'Error al crear el país');
  }
}

// PUT /api/ubicaciones/paises/:id  { nombre }
async function editarPais(req, res) {
  try {
    const pais = await paisPorId(req.params.id);
    if (!pais) return res.status(404).json({ error: 'País no encontrado' });
    const v = validarNombreUbicacion(req.body?.nombre, 'El nombre del país');
    if (v.error) return res.status(400).json({ error: v.error });
    await pool.execute('UPDATE pais SET nombre = ? WHERE id = ?', [v.valor, pais.id]);
    if (v.valor !== pais.nombre) {
      registrarAuditoria({ tabla: 'pais', operacion: 'UPDATE', registroId: pais.id, usuarioId: req.usuario.id, datoAntes: { nombre: pais.nombre }, datoDespues: { nombre: v.valor }, req });
    }
    res.json({ id: pais.id, nombre: v.valor });
  } catch (e) {
    if (esDuplicado(e)) return res.status(409).json({ error: 'Ya existe un país con ese nombre' });
    handleError(res, e, 'ubicacion.editarPais', 'Error al actualizar el país');
  }
}

// DELETE /api/ubicaciones/paises/:id — solo si no tiene ciudades.
async function eliminarPais(req, res) {
  try {
    const pais = await paisPorId(req.params.id);
    if (!pais) return res.status(404).json({ error: 'País no encontrado' });
    const [[{ n }]] = await pool.execute('SELECT COUNT(*) AS n FROM ciudad WHERE pais = ?', [pais.nombre]);
    if (n > 0) {
      return res.status(409).json({ error: `No se puede eliminar «${pais.nombre}»: tiene ${n} ciudad(es) registrada(s). Elimínalas o muévelas a otro país primero.` });
    }
    try {
      await pool.execute('DELETE FROM pais WHERE id = ?', [pais.id]);
    } catch (e) {
      if (esFkBloqueada(e)) return res.status(409).json({ error: `No se puede eliminar «${pais.nombre}»: acaba de recibir ciudades.` });
      throw e;
    }
    registrarAuditoria({ tabla: 'pais', operacion: 'DELETE', registroId: pais.id, usuarioId: req.usuario.id, datoAntes: { nombre: pais.nombre }, req });
    res.json({ mensaje: 'País eliminado' });
  } catch (e) {
    handleError(res, e, 'ubicacion.eliminarPais', 'Error al eliminar el país');
  }
}

// ── Ciudades ─────────────────────────────────────────────────────────────────

// GET /api/ubicaciones/ciudades?pais_id=N
async function listarCiudades(req, res) {
  try {
    const params = [];
    let where = '';
    if (req.query.pais_id !== undefined) {
      const paisId = enteroPositivo(req.query.pais_id);
      if (!paisId) return res.status(400).json({ error: 'País inválido' });
      where = ' WHERE p.id = ?';
      params.push(paisId);
    }
    const [filas] = await pool.execute(`${CIUDAD_SQL}${where} ORDER BY c.nombre, c.departamento`, params);
    res.json(filas);
  } catch (e) {
    handleError(res, e, 'ubicacion.listarCiudades', 'Error al cargar las ciudades');
  }
}

// Valida { pais_id, nombre, departamento } y devuelve { pais, nombre, departamento } o { status, error }.
async function validarCiudad(body) {
  const paisId = idDeCuerpo(body?.pais_id);
  if (!paisId) return { status: 400, error: 'Selecciona un país' };
  const pais = await paisPorId(paisId);
  if (!pais) return { status: 400, error: 'El país seleccionado no existe' };
  const nombre = validarNombreUbicacion(body?.nombre, 'El nombre de la ciudad');
  if (nombre.error) return { status: 400, error: nombre.error };
  const dep = validarNombreUbicacion(body?.departamento, 'El departamento o estado');
  if (dep.error) return { status: 400, error: dep.error };
  return { pais, nombre: nombre.valor, departamento: dep.valor };
}

// POST /api/ubicaciones/ciudades  { pais_id, nombre, departamento }
async function crearCiudad(req, res) {
  try {
    const d = await validarCiudad(req.body);
    if (d.error) return res.status(d.status).json({ error: d.error });
    const [r] = await pool.execute(
      'INSERT INTO ciudad (nombre, departamento, pais) VALUES (?,?,?)', [d.nombre, d.departamento, d.pais.nombre]);
    registrarAuditoria({ tabla: 'ciudad', operacion: 'INSERT', registroId: r.insertId, usuarioId: req.usuario.id,
      datoDespues: { nombre: d.nombre, departamento: d.departamento, pais: d.pais.nombre }, req });
    res.status(201).json(await ciudadPorId(r.insertId));
  } catch (e) {
    if (esDuplicado(e)) return res.status(409).json({ error: 'Ya existe esa ciudad (mismo nombre y departamento) en ese país' });
    handleError(res, e, 'ubicacion.crearCiudad', 'Error al crear la ciudad');
  }
}

// PUT /api/ubicaciones/ciudades/:id  { pais_id, nombre, departamento }
async function editarCiudad(req, res) {
  try {
    const ciudad = await ciudadPorId(req.params.id);
    if (!ciudad) return res.status(404).json({ error: 'Ciudad no encontrada' });
    const d = await validarCiudad(req.body);
    if (d.error) return res.status(d.status).json({ error: d.error });
    await pool.execute('UPDATE ciudad SET nombre = ?, departamento = ?, pais = ? WHERE id = ?',
      [d.nombre, d.departamento, d.pais.nombre, ciudad.id]);
    registrarAuditoria({ tabla: 'ciudad', operacion: 'UPDATE', registroId: ciudad.id, usuarioId: req.usuario.id,
      datoAntes: { nombre: ciudad.nombre, departamento: ciudad.departamento, pais: ciudad.pais },
      datoDespues: { nombre: d.nombre, departamento: d.departamento, pais: d.pais.nombre }, req });
    res.json(await ciudadPorId(ciudad.id));
  } catch (e) {
    if (esDuplicado(e)) return res.status(409).json({ error: 'Ya existe esa ciudad (mismo nombre y departamento) en ese país' });
    handleError(res, e, 'ubicacion.editarCiudad', 'Error al actualizar la ciudad');
  }
}

// DELETE /api/ubicaciones/ciudades/:id — solo si ninguna sede ni empresa la usa.
async function eliminarCiudad(req, res) {
  try {
    const ciudad = await ciudadPorId(req.params.id);
    if (!ciudad) return res.status(404).json({ error: 'Ciudad no encontrada' });
    if (ciudad.en_uso) {
      return res.status(409).json({ error: `No se puede eliminar «${ciudad.nombre}»: está en uso por sedes o empresas registradas.` });
    }
    try {
      await pool.execute('DELETE FROM ciudad WHERE id = ?', [ciudad.id]);
    } catch (e) {
      if (esFkBloqueada(e)) return res.status(409).json({ error: `No se puede eliminar «${ciudad.nombre}»: acaba de ser usada.` });
      throw e;
    }
    registrarAuditoria({ tabla: 'ciudad', operacion: 'DELETE', registroId: ciudad.id, usuarioId: req.usuario.id,
      datoAntes: { nombre: ciudad.nombre, departamento: ciudad.departamento, pais: ciudad.pais }, req });
    res.json({ mensaje: 'Ciudad eliminada' });
  } catch (e) {
    handleError(res, e, 'ubicacion.eliminarCiudad', 'Error al eliminar la ciudad');
  }
}

module.exports = {
  listarPaises, crearPais, editarPais, eliminarPais,
  listarCiudades, crearCiudad, editarCiudad, eliminarCiudad,
};
