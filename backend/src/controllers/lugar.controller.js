const { pool }              = require('../config/db');
const { handleError }       = require('../utils/response.utils');
const { registrarAuditoria } = require('../middleware/audit.middleware');
const { filtroSede, sedeParaEscritura, enteroPositivo } = require('../utils/sede.utils');
const { normalizarNombreLugar, validarLugar } = require('../utils/lugar.utils');

// Catálogo de lugares de la SEDE del usuario (la sede sale de la sesión, nunca del cliente).
// Un lugar usado por eventos o grupos nunca se borra: se desactiva (deja de ofrecerse para
// programar, pero los eventos pasados lo siguen mostrando). Solo se elimina de verdad si
// no tiene ninguna referencia.
//
// «Reciente» = lugar activo con eventos (de grupos vigentes) cuya fecha de inicio cae en los
// últimos DIAS_RECIENTE días o es futura; se ordena por el evento programado o modificado
// más recientemente (evento.updated_at), y luego por id de evento. No hay tabla de historial:
// se deriva de los eventos reales.

const DIAS_RECIENTE = 90;
const LIMITE_DEFECTO = 5;
const LIMITE_MAX = 20;

const CAMPOS_LUGAR = `l.id, l.nombre, l.direccion, l.capacidad, l.activo, l.sede_id,
  (SELECT COUNT(*) FROM evento ev WHERE ev.lugar_id = l.id) AS total_eventos,
  (SELECT COUNT(*) FROM grupo g WHERE g.lugar_id = l.id)    AS total_grupos,
  (SELECT DATE_FORMAT(MAX(ev.fecha_inicio), '%Y-%m-%d') FROM evento ev WHERE ev.lugar_id = l.id) AS ultimo_uso`;

async function lugarEnAlcance(req, id) {
  const lugarId = enteroPositivo(id);
  if (!lugarId) return null;
  const params = [lugarId];
  const [filas] = await pool.execute(
    `SELECT l.id, l.nombre, l.activo, l.sede_id FROM lugar l WHERE l.id = ?${filtroSede(req, 'l.sede_id', params)}`,
    params
  );
  return filas[0] || null;
}

// GET /api/lugares?todos=1&q=texto — catálogo completo de la sede (por defecto solo activos).
async function listar(req, res) {
  try {
    const params = [];
    let where = 'WHERE 1=1' + filtroSede(req, 'l.sede_id', params);
    if (req.query.todos !== '1') where += ' AND l.activo = 1';
    const q = String(req.query.q ?? '').trim().slice(0, 100);
    if (q) {
      where += ' AND l.nombre LIKE ?';
      params.push(`%${q.replace(/[\\%_]/g, '\\$&')}%`);
    }
    const [filas] = await pool.execute(
      `SELECT ${CAMPOS_LUGAR} FROM lugar l ${where} ORDER BY l.activo DESC, l.nombre`,
      params
    );
    res.json(filas);
  } catch (e) {
    handleError(res, e, 'lugar.listar', 'Error al cargar lugares');
  }
}

// GET /api/lugares/recientes?limit=5
async function recientes(req, res) {
  try {
    const limite = Math.min(enteroPositivo(req.query.limit) ?? LIMITE_DEFECTO, LIMITE_MAX);
    const params = [DIAS_RECIENTE];
    const alcance = filtroSede(req, 'l.sede_id', params);
    const [filas] = await pool.execute(
      `SELECT l.id, l.nombre, l.direccion, l.capacidad, l.activo, l.sede_id,
              COUNT(*) AS veces_usado,
              DATE_FORMAT(MAX(ev.fecha_inicio), '%Y-%m-%d') AS ultimo_uso
       FROM lugar l
       JOIN evento ev ON ev.lugar_id = l.id
       JOIN grupo g   ON g.id = ev.grupo_id AND g.deleted_at IS NULL
       WHERE l.activo = 1 AND ev.fecha_inicio >= DATE_SUB(CURDATE(), INTERVAL ? DAY)${alcance}
       GROUP BY l.id
       ORDER BY MAX(ev.updated_at) DESC, MAX(ev.id) DESC
       LIMIT ${limite}`,
      params
    );
    res.json(filas);
  } catch (e) {
    handleError(res, e, 'lugar.recientes', 'Error al cargar lugares recientes');
  }
}

// POST /api/lugares — crea un lugar en la sede de la sesión (el body no puede cambiarla).
async function crear(req, res) {
  const { datos, error } = validarLugar(req.body);
  if (error) return res.status(400).json({ error });

  const sedeId = sedeParaEscritura(req, null);
  if (!sedeId) return res.status(403).json({ error: 'Usuario sin sede asignada' });

  let conn;
  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();
    // Serializa las altas de lugares de una misma sede: dos peticiones simultáneas con el
    // mismo nombre no pueden crear duplicados.
    await conn.execute('SELECT id FROM sede WHERE id = ? FOR UPDATE', [sedeId]);

    const clave = normalizarNombreLugar(datos.nombre);
    const [existentes] = await conn.execute('SELECT id, nombre, activo FROM lugar WHERE sede_id = ?', [sedeId]);
    const repetido = existentes.find(l => normalizarNombreLugar(l.nombre) === clave);
    if (repetido) {
      await conn.rollback();
      return res.status(409).json({
        error: repetido.activo
          ? `Ya existe un lugar llamado «${repetido.nombre}» en esta sede`
          : `Ya existe un lugar llamado «${repetido.nombre}», pero está desactivado. Reactívalo desde el catálogo de lugares`,
        existente: { id: repetido.id, nombre: repetido.nombre, activo: !!repetido.activo },
      });
    }

    const [r] = await conn.execute(
      'INSERT INTO lugar (nombre, direccion, capacidad, activo, sede_id) VALUES (?,?,?,1,?)',
      [datos.nombre, datos.direccion, datos.capacidad, sedeId]
    );
    await conn.commit();

    registrarAuditoria({ tabla: 'lugar', operacion: 'INSERT', registroId: r.insertId, usuarioId: req.usuario.id, datoDespues: datos, req });
    res.status(201).json({
      id: r.insertId, ...datos, activo: 1, sede_id: sedeId,
      total_eventos: 0, total_grupos: 0, ultimo_uso: null,
    });
  } catch (e) {
    if (conn) await conn.rollback().catch(() => {});
    handleError(res, e, 'lugar.crear', 'Error al crear el lugar');
  } finally {
    if (conn) conn.release();
  }
}

function cambiarEstado(activo) {
  return async (req, res) => {
    try {
      const lugar = await lugarEnAlcance(req, req.params.id);
      if (!lugar) return res.status(404).json({ error: 'Lugar no encontrado' });
      if (!!lugar.activo !== activo) {
        await pool.execute('UPDATE lugar SET activo = ? WHERE id = ? AND sede_id = ?', [activo ? 1 : 0, lugar.id, lugar.sede_id]);
        registrarAuditoria({
          tabla: 'lugar', operacion: 'UPDATE', registroId: lugar.id, usuarioId: req.usuario.id,
          datoAntes: { activo: !!lugar.activo }, datoDespues: { activo }, req,
        });
      }
      res.json({ id: lugar.id, activo: activo ? 1 : 0, mensaje: activo ? 'Lugar activado' : 'Lugar desactivado' });
    } catch (e) {
      handleError(res, e, 'lugar.cambiarEstado', 'Error al cambiar el estado del lugar');
    }
  };
}

// DELETE /api/lugares/:id — solo si no tiene eventos ni grupos (ni siquiera históricos).
async function eliminar(req, res) {
  try {
    const lugar = await lugarEnAlcance(req, req.params.id);
    if (!lugar) return res.status(404).json({ error: 'Lugar no encontrado' });

    const [[uso]] = await pool.execute(
      `SELECT (SELECT COUNT(*) FROM evento WHERE lugar_id = ?) AS eventos,
              (SELECT COUNT(*) FROM grupo  WHERE lugar_id = ?) AS grupos`,
      [lugar.id, lugar.id]
    );
    if (uso.eventos > 0 || uso.grupos > 0) {
      return res.status(409).json({
        error: `No se puede eliminar «${lugar.nombre}»: está asociado a ${uso.eventos} evento(s) y ${uso.grupos} grupo(s). `
             + 'Desactívalo para que no se ofrezca al programar y se conserve el historial.',
        eventos: uso.eventos, grupos: uso.grupos, sugerencia: 'desactivar',
      });
    }
    try {
      await pool.execute('DELETE FROM lugar WHERE id = ? AND sede_id = ?', [lugar.id, lugar.sede_id]);
    } catch (e) {
      // Alguien lo asoció justo ahora: la clave foránea lo impide.
      if (e.code === 'ER_ROW_IS_REFERENCED_2' || e.errno === 1451) {
        return res.status(409).json({ error: 'El lugar acaba de ser usado y no se puede eliminar. Desactívalo en su lugar.', sugerencia: 'desactivar' });
      }
      throw e;
    }
    registrarAuditoria({ tabla: 'lugar', operacion: 'DELETE', registroId: lugar.id, usuarioId: req.usuario.id, datoAntes: { nombre: lugar.nombre }, req });
    res.json({ mensaje: 'Lugar eliminado' });
  } catch (e) {
    handleError(res, e, 'lugar.eliminar', 'Error al eliminar el lugar');
  }
}

module.exports = {
  listar, recientes, crear, activar: cambiarEstado(true), desactivar: cambiarEstado(false), eliminar,
  DIAS_RECIENTE,
};
