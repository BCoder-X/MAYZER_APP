const { pool, CAT }            = require('../config/db');
const { registrarAsignacion }  = require('./instructor.controller');
const { notFoundSi, handleError } = require('../utils/response.utils');
const { construirFiltroPeriodo, normalizarPaginacion } = require('../utils/db.utils');
const { descifrarCampos, CAMPOS_ASPIRANTE_COMPLETO } = require('../utils/crypto.utils');
const { filtroSede, sedeParaEscritura, enteroPositivo } = require('../utils/sede.utils');
const { notificarFinalizacionGrupo } = require('../services/correo.service');

// Curso, instructor y lugar de un grupo deben pertenecer a la MISMA sede del grupo.
// (La BD también lo garantiza con claves compuestas y triggers; aquí se valida antes
// para responder con un 400 claro.)
async function validarRecursosSede(db, sedeId, { curso_id, instructor_id, lugar_id }) {
  const [c] = await db.execute(
    'SELECT 1 FROM curso WHERE id = ? AND sede_id = ? AND deleted_at IS NULL', [curso_id, sedeId]);
  if (!c.length) return 'El curso no existe en esta sede';
  const [i] = await db.execute(
    `SELECT 1 FROM instructor ins JOIN usuario u ON u.id = ins.usuario_id
     WHERE ins.id = ? AND u.sede_id = ? AND ins.deleted_at IS NULL`, [instructor_id, sedeId]);
  if (!i.length) return 'El instructor no pertenece a esta sede';
  if (lugar_id) {
    const [l] = await db.execute('SELECT 1 FROM lugar WHERE id = ? AND sede_id = ?', [lugar_id, sedeId]);
    if (!l.length) return 'El lugar no pertenece a esta sede';
  }
  return null;
}

async function listar(req, res) {
  try {
    const { estado: estadoParam, estado_grupo, curso, curso_id, anio, mes, instructor_id } = req.query;
    const estado = estado_grupo || estadoParam;
    const params = [];
    let clausulaWhere = 'WHERE g.deleted_at IS NULL';
    clausulaWhere += filtroSede(req, 'g.sede_id', params);

    if (estado) {
      const estadoId = CAT.grpEstado[estado];
      if (estadoId) { clausulaWhere += ' AND g.estado_id = ?'; params.push(estadoId); }
    }
    if (curso_id) {
      clausulaWhere += ' AND g.curso_id = ?';
      params.push(enteroPositivo(curso_id) ?? 0);
    } else if (curso) {
      clausulaWhere += ' AND c.nombre LIKE ?';
      params.push(`%${curso}%`);
    }

    if (req.usuario.rol_id === CAT.rol.INSTRUCTOR) {
      clausulaWhere += ' AND ins.id = ?';
      params.push(req.usuario.instructor_id);
    } else if (instructor_id) {
      clausulaWhere += ' AND ins.id = ?';
      params.push(enteroPositivo(instructor_id) ?? 0);
    }

    const periodoAnio = construirFiltroPeriodo(anio, mes, 'g.fecha_inicio');
    if (periodoAnio.filtro) { clausulaWhere += ' ' + periodoAnio.filtro; params.push(...periodoAnio.params); }

    const { limit, offset, pagina } = normalizarPaginacion(req.query);

    const sqlListado = `
      SELECT SQL_CALC_FOUND_ROWS
             g.id, g.codigo, g.nombre, g.estado_id, g.cupo_maximo,
             ge.nombre AS estado,
             DATE_FORMAT(g.fecha_inicio, '%Y-%m-%d') AS fecha_inicio,
             DATE_FORMAT(g.fecha_fin,    '%Y-%m-%d') AS fecha_fin,
             l.nombre AS lugar, l.id AS lugar_id,
             g.curso_id,
             c.nombre AS curso_nombre, c.intensidad_horaria,
             u.nombre_completo AS instructor_nombre,
             ins.id AS instructor_id,
             ins.color AS instructor_color,
             COUNT(i.id) AS inscritos
      FROM grupo g
      JOIN grupo_estado ge ON g.estado_id    = ge.id
      JOIN curso        c  ON g.curso_id     = c.id
      JOIN instructor  ins ON g.instructor_id = ins.id
      JOIN usuario      u  ON ins.usuario_id  = u.id
      LEFT JOIN lugar   l  ON g.lugar_id     = l.id
      LEFT JOIN inscripcion i ON i.grupo_id  = g.id
      ${clausulaWhere}
      GROUP BY g.id ORDER BY g.fecha_inicio DESC
      LIMIT ${limit} OFFSET ${offset}`;

    const [filas]       = await pool.query(sqlListado, params);
    const [[{ total }]] = await pool.query('SELECT FOUND_ROWS() AS total');

    res.json({ grupos: filas, total, pagina });
  } catch (e) {
    handleError(res, e, 'listar grupos', 'Error al cargar grupos');
  }
}

async function verUno(req, res) {
  try {
    const paramsGrupo = [req.params.id];
    const condSede = filtroSede(req, 'g.sede_id', paramsGrupo);
    const [filasGrupo] = await pool.execute(
      `SELECT g.*, ge.nombre AS estado, c.nombre AS curso_nombre,
              u.nombre_completo AS instructor_nombre,
              l.nombre AS lugar_nombre, l.id AS lugar_id,
              COUNT(i.id) AS inscritos
       FROM grupo g
       JOIN grupo_estado ge ON g.estado_id    = ge.id
       JOIN curso        c  ON g.curso_id     = c.id
       JOIN instructor  ins ON g.instructor_id = ins.id
       JOIN usuario      u  ON ins.usuario_id  = u.id
       LEFT JOIN lugar   l  ON g.lugar_id     = l.id
       LEFT JOIN inscripcion i ON i.grupo_id  = g.id
       WHERE g.id = ? AND g.deleted_at IS NULL${condSede} GROUP BY g.id`,
      paramsGrupo
    );
    if (notFoundSi(res, filasGrupo)) return;

    if (req.usuario.rol_id === CAT.rol.INSTRUCTOR &&
        filasGrupo[0].instructor_id !== req.usuario.instructor_id) {
      return res.status(403).json({ error: 'No tienes permiso para ver este grupo' });
    }

    const [filasAspirantes] = await pool.execute(
      `SELECT a.id,
              a.nombre_completo,
              a.nombre1, a.nombre2, a.apellido1, a.apellido2,
              a.tipo_documento,
              a.numero_documento,
              a.email,
              a.telefono,
              a.fecha_nacimiento,
              a.motivo_rechazo,
              a.created_at,
              c.nombre        AS curso_requerido,
              ie.nombre       AS estado,
              ins_e.nombre    AS inscripcion_estado,

              -- Empresa que realizó la inscripción del aspirante (información completa)
              e.nombre          AS empresa,
              e.nit,
              e.tipo_entidad,
              e.email           AS empresa_email,
              e.telefono        AS empresa_telefono,
              e.direccion       AS empresa_direccion,
              e.nombre_contacto AS empresa_nombre_contacto,
              e.cargo_contacto  AS empresa_cargo_contacto,
              ciE.nombre        AS empresa_ciudad,
              ciE.departamento  AS empresa_departamento,

              -- Solicitud asociada
              s.num_aspirantes  AS solicitud_num_aspirantes,
              s.observaciones   AS solicitud_observaciones,
              DATE_FORMAT(s.created_at, '%d/%m/%Y') AS solicitud_fecha,

              -- Información médica del formulario de inscripción (cifrada)
              am.tipo_sangre   AS medico_tipo_sangre,
              am.eps           AS medico_eps,
              am.arl           AS medico_arl,
              am.antecedentes  AS medico_antecedentes,
              am.medicamentos  AS medico_medicamentos,

              -- Contacto de emergencia
              ace.nombre               AS contacto_nombre,
              ace.telefono             AS contacto_telefono,
              ace.telefono_emergencia2 AS contacto_telefono2,
              ace.telefono_emergencia3 AS contacto_telefono3,

              -- Información laboral / académica
              al.nivel_academico AS laboral_nivel_academico,
              al.cargo           AS laboral_cargo,
              al.area_trabajo    AS laboral_area_trabajo,
              al.sector          AS laboral_sector,
              al.vinculacion     AS laboral_vinculacion
       FROM inscripcion   i
       JOIN aspirante     a    ON i.aspirante_id  = a.id
       JOIN solicitud     s    ON a.solicitud_id  = s.id
       JOIN empresa       e    ON s.empresa_id    = e.id
       LEFT JOIN ciudad   ciE  ON e.ciudad_id     = ciE.id
       JOIN curso         c    ON s.curso_id      = c.id
       JOIN inscripcion_estado ie ON i.estado_id  = ie.id
       LEFT JOIN aspirante_estado ins_e ON a.estado_id = ins_e.id
       LEFT JOIN aspirante_medico              am  ON am.aspirante_id  = a.id
       LEFT JOIN aspirante_contacto_emergencia ace ON ace.aspirante_id = a.id
       LEFT JOIN aspirante_laboral             al  ON al.aspirante_id  = a.id
       WHERE i.grupo_id = ?`,
      [req.params.id]
    );

    const aspirantesDecifrados = filasAspirantes.map(a => ({
      ...a,
      ...descifrarCampos(a, CAMPOS_ASPIRANTE_COMPLETO),
    }));

    res.json({ ...filasGrupo[0], aspirantes: aspirantesDecifrados });
  } catch (e) {
    handleError(res, e, 'verUno grupo', 'Error al cargar grupo');
  }
}

async function validarCapacidadLugar(conn, lugar_id, cupo_maximo) {
  if (!lugar_id) return null;
  const [[lugar]] = await conn.execute(
    'SELECT nombre, capacidad FROM lugar WHERE id = ?', [lugar_id]
  );
  if (!lugar) return null;
  if (lugar.capacidad && Number(cupo_maximo) > lugar.capacidad) {
    return `El cupo máximo (${cupo_maximo}) supera la capacidad del lugar "${lugar.nombre}" (${lugar.capacidad})`;
  }
  return null;
}

// Validación de cupo, fechas y textos (se aplica solo a los campos presentes). La BD ya impide
// fecha_fin < fecha_inicio, pero respondía 500; el cupo no tenía ninguna restricción.
const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const fechaValida = (v) => typeof v === 'string' && RE_FECHA.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
function errorDatosGrupo({ nombre, cupo_maximo, fecha_inicio, fecha_fin, observaciones }) {
  if (nombre !== undefined && (typeof nombre !== 'string' || !nombre.trim() || nombre.length > 150)) return 'El nombre del grupo es obligatorio (máx. 150 caracteres)';
  if (cupo_maximo !== undefined && !(Number.isInteger(Number(cupo_maximo)) && typeof cupo_maximo !== 'boolean' && cupo_maximo !== null && cupo_maximo !== '' && Number(cupo_maximo) >= 1 && Number(cupo_maximo) <= 1000)) return 'El cupo máximo debe ser un número entero entre 1 y 1000';
  if (fecha_inicio !== undefined && !fechaValida(fecha_inicio)) return 'La fecha de inicio no es válida (AAAA-MM-DD)';
  if (fecha_fin !== undefined && !fechaValida(fecha_fin)) return 'La fecha de fin no es válida (AAAA-MM-DD)';
  if (fechaValida(fecha_inicio) && fechaValida(fecha_fin) && fecha_fin < fecha_inicio) return 'La fecha de fin no puede ser anterior a la de inicio';
  if (observaciones !== undefined && observaciones !== null && (typeof observaciones !== 'string' || observaciones.length > 2000)) return 'Las observaciones deben ser texto (máx. 2000 caracteres)';
  return null;
}

async function crear(req, res) {
  const { nombre, codigo, curso_id, instructor_id, cupo_maximo = 30,
          fecha_inicio, fecha_fin, lugar_id, observaciones } = req.body;

  if (!nombre || !curso_id || !instructor_id || !fecha_inicio || !fecha_fin) {
    return res.status(400).json({ error: 'Faltan campos obligatorios' });
  }
  const errorDatos = errorDatosGrupo({ nombre, cupo_maximo, fecha_inicio, fecha_fin, observaciones });
  if (errorDatos) return res.status(400).json({ error: errorDatos });

  // La sede sale de la sesión (ADMIN); el body no puede elegirla.
  const sedeId = sedeParaEscritura(req, req.body.sede_id);
  if (!sedeId) return res.status(400).json({ error: 'Sede requerida' });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const errorRecursos = await validarRecursosSede(conn, sedeId, { curso_id, instructor_id, lugar_id });
    if (errorRecursos) {
      await conn.rollback();
      return res.status(400).json({ error: errorRecursos });
    }

    const errorCapacidad = await validarCapacidadLugar(conn, lugar_id, cupo_maximo);
    if (errorCapacidad) {
      await conn.rollback();
      return res.status(400).json({ error: errorCapacidad });
    }

    let codigoFinal = codigo ? Number(codigo) : null;
    if (!codigoFinal) {
      const [[{ maxCodigo }]] = await conn.execute(
        'SELECT COALESCE(MAX(codigo), 0) AS maxCodigo FROM grupo WHERE sede_id = ?', [sedeId]
      );
      codigoFinal = Number(maxCodigo) + 1;   // MAX() puede llegar como texto ('1' + 1 = '11')
    }

    const [resultado] = await conn.execute(
      `INSERT INTO grupo
         (codigo, nombre, sede_id, curso_id, instructor_id, lugar_id, cupo_maximo, estado_id,
          fecha_inicio, fecha_fin, observaciones, created_by)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [codigoFinal, nombre, sedeId, curso_id, instructor_id, lugar_id || null,
       cupo_maximo, CAT.grpEstado.PROGRAMADO, fecha_inicio, fecha_fin,
       observaciones || null, req.usuario.id]
    );
    await registrarAsignacion(conn, instructor_id, resultado.insertId, req.usuario.id);
    await conn.commit();
    res.status(201).json({ id: resultado.insertId, codigo: codigoFinal, mensaje: 'Grupo creado correctamente' });
  } catch (e) {
    await conn.rollback();
    handleError(res, e, 'crear grupo', 'Error al crear grupo');
  } finally { conn.release(); }
}

async function actualizar(req, res) {
  const { nombre, codigo, curso_id, instructor_id, cupo_maximo,
          fecha_inicio, fecha_fin, lugar_id, estado, observaciones } = req.body;

  const errorDatos = errorDatosGrupo({ nombre, cupo_maximo, fecha_inicio, fecha_fin, observaciones });
  if (errorDatos) return res.status(400).json({ error: errorDatos });
  const faltantes = [nombre, codigo, curso_id, instructor_id, cupo_maximo, fecha_inicio, fecha_fin].some(v => v === undefined);
  if (faltantes) return res.status(400).json({ error: 'Faltan campos obligatorios' });

  const conn = await pool.getConnection();
  try {
    const paramsActual = [req.params.id];
    const condSede = filtroSede(req, 'sede_id', paramsActual);
    const [[grupoActual]] = await conn.execute(
      `SELECT estado_id, sede_id FROM grupo WHERE id = ? AND deleted_at IS NULL${condSede}`, paramsActual
    );
    if (!grupoActual) {
      return res.status(404).json({ error: 'Grupo no encontrado' });
    }
    if (grupoActual.estado_id === CAT.grpEstado.FINALIZADO) {
      return res.status(400).json({ error: 'El grupo está finalizado y no admite modificaciones.' });
    }

    // Si no se envía un estado válido se conserva el actual (antes se reiniciaba a PROGRAMADO).
    const estadoId = Object.hasOwn(CAT.grpEstado, estado) ? CAT.grpEstado[estado] : grupoActual.estado_id;

    // Los recursos nuevos deben ser de la sede DEL GRUPO (no la que diga el body).
    const errorRecursos = await validarRecursosSede(conn, grupoActual.sede_id, { curso_id, instructor_id, lugar_id });
    if (errorRecursos) {
      return res.status(400).json({ error: errorRecursos });
    }

    await conn.beginTransaction();
    // `estado_id <> FINALIZADO` hace atómica la transición: si dos peticiones intentan
    // finalizar el mismo grupo a la vez, solo una modifica la fila (y notifica).
    const [upd] = await conn.execute(
      `UPDATE grupo
         SET codigo = ?, nombre = ?, curso_id = ?, instructor_id = ?, cupo_maximo = ?,
             fecha_inicio = ?, fecha_fin = ?, lugar_id = ?, estado_id = ?, observaciones = ?
       WHERE id = ? AND estado_id <> ?`,
      [codigo, nombre, curso_id, instructor_id, cupo_maximo,
       fecha_inicio, fecha_fin, lugar_id || null, estadoId, observaciones ?? null, req.params.id,
       CAT.grpEstado.FINALIZADO]
    );
    if (!upd.affectedRows) {
      await conn.rollback();
      return res.status(400).json({ error: 'El grupo está finalizado y no admite modificaciones.' });
    }
    await registrarAsignacion(conn, instructor_id, req.params.id, req.usuario.id);
    await conn.commit();

    // Finalización: un curso termina cuando su GRUPO pasa a FINALIZADO (no cuando termina una
    // sesión del calendario). La notificación va DESPUÉS del commit y en segundo plano: un
    // fallo de correo nunca revierte ni cambia el estado del grupo.
    const finalizado = estadoId === CAT.grpEstado.FINALIZADO;
    if (finalizado) {
      setImmediate(() => {
        notificarFinalizacionGrupo({ grupoId: req.params.id, usuarioId: req.usuario.id })
          .catch(err => console.error('[correo:finalizacion] grupo', req.params.id, err.message));
      });
    }
    res.json({ mensaje: 'Grupo actualizado', notificandoFinalizacion: finalizado });
  } catch (e) {
    await conn.rollback();
    handleError(res, e, 'actualizar grupo', 'Error al actualizar grupo');
  } finally { conn.release(); }
}

// Reintento manual de la notificación de finalización. Solo reenvía lo que quedó en ERROR
// (o aún no se intentó); los ENVIADO/OMITIDO no se repiten gracias a la clave única de correo_log.
async function reenviarFinalizacion(req, res) {
  try {
    const params = [req.params.id];
    const [[grupo]] = await pool.execute(
      `SELECT id, estado_id FROM grupo WHERE id = ? AND deleted_at IS NULL${filtroSede(req, 'sede_id', params)}`,
      params
    );
    if (!grupo) return res.status(404).json({ error: 'Grupo no encontrado' });
    if (grupo.estado_id !== CAT.grpEstado.FINALIZADO) {
      return res.status(400).json({ error: 'El grupo no está finalizado' });
    }
    const resumen = await notificarFinalizacionGrupo({ grupoId: grupo.id, usuarioId: req.usuario.id });
    res.json({ mensaje: 'Notificación de finalización procesada', resumen });
  } catch (e) {
    handleError(res, e, 'reenviarFinalizacion', 'Error al procesar la notificación');
  }
}

async function eliminar(req, res) {
  try {
    const paramsGrupo = [req.params.id];
    const [existe] = await pool.execute(
      `SELECT id FROM grupo WHERE id = ? AND deleted_at IS NULL${filtroSede(req, 'sede_id', paramsGrupo)}`,
      paramsGrupo
    );
    if (!existe.length) return res.status(404).json({ error: 'Grupo no encontrado' });

    const [[{ totalAspirantes }]] = await pool.execute(
      'SELECT COUNT(*) AS totalAspirantes FROM inscripcion WHERE grupo_id = ?',
      [req.params.id]
    );
    if (totalAspirantes > 0) {
      return res.status(400).json({
        error: `No se puede eliminar: el grupo tiene ${totalAspirantes} aspirante(s) asignado(s). Retíralos primero.`,
      });
    }
    await pool.execute('UPDATE grupo SET deleted_at = NOW() WHERE id = ?', [req.params.id]);
    res.json({ mensaje: 'Grupo eliminado' });
  } catch (e) {
    handleError(res, e, 'eliminar grupo', 'Error al eliminar grupo');
  }
}

module.exports = { listar, verUno, crear, actualizar, eliminar, reenviarFinalizacion };
