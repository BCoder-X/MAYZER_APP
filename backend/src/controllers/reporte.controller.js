
const XLSX     = require('xlsx-js-style');
const { ZipArchive } = require('archiver');

const { construirFiltroPeriodo }              = require('../utils/db.utils');
const { alcanceSede }                         = require('../utils/sede.utils');
const { etiquetaPeriodo, NOMBRES_MES: MESES } = require('../utils/formato.utils');
const { validarParamsExport, validarParamsZip, periodoAnterior } = require('../utils/reporte.validacion');
const ReporteData = require('../services/reporte.service');
const { ESTADO_SOLICITUD_SQL } = require('../utils/solicitud.sql');
const { pool, CAT } = require('../config/db');

const {
  crearDocumentoPDF,
  pdfHeader,
  pdfSectionTitle,
  pdfTableRow,
  pdfCheckPageBreak,
  pdfStatGrid,
  pdfFooter,
} = require('../services/reporte.pdf.service');

const {
  construirLibroExcel,
  obtenerConfigExcel,
} = require('../services/reporte.excel.service');

const {
  nombreSeguro,
  generarReadmeZip,
  procesarMesParaZip,
  procesarGruposParaZip,
  generarReadmeZipInstructor,
} = require('../services/reporte.zip.service');

async function resumen(req, res) {
  // El periodo se valida y se devuelve ya normalizado (número): nunca se refleja el texto recibido.
  const anioQ = req.query.anio ? Number(req.query.anio) : '';
  const mesQ  = req.query.mes  ? Number(req.query.mes)  : '';
  if (anioQ !== '' && !(Number.isInteger(anioQ) && anioQ >= 2000 && anioQ <= 2100)) return res.status(400).json({ error: 'El año no es válido' });
  if (mesQ !== '' && !(Number.isInteger(mesQ) && mesQ >= 1 && mesQ <= 12)) return res.status(400).json({ error: 'El mes debe estar entre 1 y 12' });
  const anio = anioQ, mes = mesQ;
  // Alcance de sede: ADMIN la suya.
  const { sedeId } = alcanceSede(req);
  const sa = sedeId == null ? '' : ' AND s.sede_id = ?';   // consultas con solicitud `s`
  const ga = sedeId == null ? '' : ' AND g.sede_id = ?';   // consultas con grupo `g`
  const pS = sedeId == null ? [] : [sedeId];
  const fAsp  = construirFiltroPeriodo(anio, mes, 'a.created_at');
  const fGrp  = construirFiltroPeriodo(anio, mes, 'g.fecha_inicio');

  try {
    const [[asp]]  = await pool.execute(
      `SELECT COUNT(*) AS total, SUM(a.estado_id=1) AS pendientes, SUM(a.estado_id=2) AS pre_aprobados,
              SUM(a.estado_id=3) AS asignados, SUM(a.estado_id=4) AS rechazados
       FROM aspirante a JOIN solicitud s ON a.solicitud_id = s.id
       WHERE 1=1 ${fAsp.filtro}${sa}`,
      [...fAsp.params, ...pS]
    );
    const [[grp]]  = await pool.execute(
      `SELECT COUNT(*) AS total, SUM(g.estado_id=1) AS programados,
              SUM(g.estado_id=2) AS en_curso, SUM(g.estado_id=3) AS finalizados
       FROM grupo g WHERE g.deleted_at IS NULL ${fGrp.filtro}${ga}`,
      [...fGrp.params, ...pS]
    );
    const fSolCount = construirFiltroPeriodo(anio, mes, 's.created_at');
    const [[sol]]  = await pool.execute(
      `SELECT COUNT(*) AS total,
              SUM(estado_calc = 'PENDIENTE')   AS pendientes,
              SUM(estado_calc = 'EN_REVISION') AS en_revision,
              SUM(estado_calc = 'APROBADA')    AS aprobadas,
              SUM(estado_calc = 'RECHAZADA')   AS rechazadas
       FROM (
         SELECT s.id,
                ${ESTADO_SOLICITUD_SQL} AS estado_calc
         FROM solicitud s
         LEFT JOIN aspirante a ON a.solicitud_id = s.id
         WHERE s.deleted_at IS NULL ${fSolCount.filtro}${sa}
         GROUP BY s.id
       ) t`,
      [...fSolCount.params, ...pS]
    );
    const [cursos] = await pool.execute(
      `SELECT c.nombre AS curso_requerido, COUNT(a.id) AS total
       FROM aspirante a
       JOIN solicitud s ON a.solicitud_id = s.id
       JOIN curso     c ON s.curso_id     = c.id
       WHERE 1=1 ${fAsp.filtro}${sa}
       GROUP BY c.id ORDER BY total DESC LIMIT 5`,
      [...fAsp.params, ...pS]
    );
    const [empresas] = await pool.execute(
      `SELECT e.nombre, e.nit, COUNT(a.id) AS aspirantes
       FROM empresa    e
       JOIN solicitud  s ON s.empresa_id    = e.id
       JOIN aspirante  a ON a.solicitud_id  = s.id
       WHERE 1=1 ${fAsp.filtro}${sa}
       GROUP BY e.id ORDER BY aspirantes DESC LIMIT 8`,
      [...fAsp.params, ...pS]
    );
    // Ranking estadístico de empresas por número de SOLICITUDES (no de
    // aspirantes individuales), para apoyar análisis y toma de decisiones
    // sobre qué empresas generan más demanda de cupos.
    const fSolResumen = construirFiltroPeriodo(anio, mes, 's.created_at');
    const [empresasRankingSolicitudes] = await pool.execute(
      `SELECT e.nombre, e.nit, e.tipo_entidad,
              COUNT(DISTINCT s.id) AS total_solicitudes,
              COUNT(a.id)          AS total_aspirantes
       FROM empresa    e
       JOIN solicitud  s ON s.empresa_id   = e.id
       LEFT JOIN aspirante a ON a.solicitud_id = s.id
       WHERE 1=1 ${fSolResumen.filtro}${sa}
       GROUP BY e.id ORDER BY total_solicitudes DESC, total_aspirantes DESC LIMIT 15`,
      [...fSolResumen.params, ...pS]
    );

    // Ocupación de cupos de los grupos del periodo (misma cuenta de «inscritos» que el Excel de grupos).
    const [[ocup]] = await pool.execute(
      `SELECT COALESCE(SUM(g.cupo_maximo), 0) AS cupos, COALESCE(SUM(x.n), 0) AS inscritos
       FROM grupo g
       LEFT JOIN (SELECT grupo_id, COUNT(*) AS n FROM inscripcion GROUP BY grupo_id) x ON x.grupo_id = g.id
       WHERE g.deleted_at IS NULL ${fGrp.filtro}${ga}`,
      [...fGrp.params, ...pS]
    );

    // Totales del periodo anterior (solo los 3 totales) para mostrar la variación.
    let anterior = null;
    const prev = periodoAnterior(anio, mes);
    if (prev) {
      const pA = construirFiltroPeriodo(prev.anio, prev.mes, 'a.created_at');
      const pG = construirFiltroPeriodo(prev.anio, prev.mes, 'g.fecha_inicio');
      const pS2 = construirFiltroPeriodo(prev.anio, prev.mes, 's.created_at');
      const [[[a]], [[g]], [[sl]]] = await Promise.all([
        pool.execute(`SELECT COUNT(*) AS total FROM aspirante a JOIN solicitud s ON a.solicitud_id = s.id WHERE 1=1 ${pA.filtro}${sa}`, [...pA.params, ...pS]),
        pool.execute(`SELECT COUNT(*) AS total FROM grupo g WHERE g.deleted_at IS NULL ${pG.filtro}${ga}`, [...pG.params, ...pS]),
        pool.execute(`SELECT COUNT(*) AS total FROM solicitud s WHERE s.deleted_at IS NULL ${pS2.filtro}${sa}`, [...pS2.params, ...pS]),
      ]);
      anterior = { periodo: prev, aspirantes: a.total, grupos: g.total, solicitudes: sl.total };
    }

    const [[empresasCount]] = await pool.execute(
      `SELECT COUNT(*) AS total FROM empresa e WHERE e.deleted_at IS NULL AND e.activo = TRUE${
         sedeId == null ? '' : ' AND EXISTS (SELECT 1 FROM solicitud s WHERE s.empresa_id = e.id AND s.sede_id = ?)'}`,
      pS
    );
    const [[cursosCount]] = await pool.execute(
      `SELECT COUNT(*) AS total FROM curso WHERE deleted_at IS NULL AND activo = TRUE${sedeId == null ? '' : ' AND sede_id = ?'}`,
      pS
    );

    res.json({
      aspirantes: asp, grupos: grp, solicitudes: sol,
      cursosPopulares: cursos, empresasTop: empresas,
      empresasRankingSolicitudes,
      ocupacion: { cupos: Number(ocup.cupos), inscritos: Number(ocup.inscritos) },
      anterior,
      empresasRegistradas: empresasCount.total,
      cursosDisponibles: cursosCount.total,
      periodo: { anio: anio || 'Todos', mes: mes || 'Todos' },
    });
  } catch (e) {
    console.error('[reporte.resumen]', e.message);
    res.status(500).json({ error: 'Error al generar resumen' });
  }
}

async function exportarExcel(req, res) {
  const val = validarParamsExport(req.query);
  if (!val.ok) return res.status(400).json({ error: val.mensaje });
  const { anio, mes, tipo } = val;

  const fAsp  = construirFiltroPeriodo(anio, mes, 'a.created_at');
  const fSol  = construirFiltroPeriodo(anio, mes, 's.created_at');
  const fGrp  = construirFiltroPeriodo(anio, mes, 'g.fecha_inicio');
  const { sedeId } = alcanceSede(req);
  const consultasPorTipo = {
    aspirantes:         () => ReporteData.consultarAspirantes(fAsp.filtro, fAsp.params, sedeId),
    solicitudes:        () => ReporteData.consultarSolicitudes(fSol.filtro, fSol.params, sedeId),
    grupos:             () => ReporteData.consultarGrupos(fGrp.filtro, fGrp.params, sedeId),
    empresas:           () => ReporteData.consultarEmpresasDetalle(fSol.filtro, fSol.params, sedeId),
  };

  try {
    const filas  = await consultasPorTipo[tipo]();
    const config = obtenerConfigExcel(tipo, filas);
    const wb     = construirLibroExcel(config.encabezados, config.datos, config.anchos, tipo, anio, mes);
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx', bookSST: false });
    const periodo = anio ? (mes ? `${String(mes).padStart(2, '0')}-${anio}` : anio) : 'completo';
    const nombre  = `Mayzer_${tipo}_${periodo}.xlsx`;
    res.setHeader('Content-Disposition', `attachment; filename="${nombre}"`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buffer);
  } catch (e) {
    console.error(`[reporte.exportarExcel tipo=${tipo}]`, e.message);
    res.status(500).json({ error: 'Error al exportar Excel.' });
  }
}

async function exportarPDF(req, res) {
  const val = validarParamsExport(req.query);
  if (!val.ok) return res.status(400).json({ error: val.mensaje });
  const { anio, mes, tipo } = val;

  const fAsp  = construirFiltroPeriodo(anio, mes, 'a.created_at');
  const fSol  = construirFiltroPeriodo(anio, mes, 's.created_at');
  const fGrp  = construirFiltroPeriodo(anio, mes, 'g.fecha_inicio');
  const { sedeId } = alcanceSede(req);
  const periodo = etiquetaPeriodo(anio, mes);

  // El PDF se arma COMPLETO en memoria y solo entonces se envía. Antes se hacía doc.pipe(res) al
  // empezar: si una consulta fallaba a medias, el PDF ya había comenzado a salir (cabeceras 200
  // enviadas), el catch no podía responder con un error y la conexión quedaba abierta/cortada
  // (el navegador veía la descarga colgada y el proxy de Vite un ECONNRESET).
  let doc = null;
  try {
    doc = crearDocumentoPDF();
    const partes = [];
    doc.on('data', (c) => partes.push(c));
    const terminado = new Promise((ok, fallar) => { doc.on('end', ok); doc.on('error', fallar); });
    const nombre = `Mayzer_${tipo}_${anio || 'general'}.pdf`;

    if (tipo === 'aspirantes') {
      const [filas, stats] = await Promise.all([
        ReporteData.consultarAspirantes(fAsp.filtro, fAsp.params, sedeId),
        ReporteData.consultarEstadisticasAspirantes(fAsp.filtro, fAsp.params, sedeId),
      ]);
      pdfHeader(doc, 'Reporte de Aspirantes', `Período: ${periodo} · ${filas.length} registros`);
      pdfStatGrid(doc, [
        { label: 'Total',         valor: stats.total          },
        { label: 'Pendientes',    valor: stats.pendientes     },
        { label: 'Pre-aprobados', valor: stats.pre_aprobados  },
        { label: 'Asignados',     valor: stats.asignados      },
      ]);
      doc.y += 8;
      pdfSectionTitle(doc, 'Listado de Aspirantes');
      const cols   = ['Nombre Completo', 'Doc.', 'Estado', 'Empresa', 'Curso', 'Fecha', 'Grupo'];
      const widths = [120, 40, 65, 90, 80, 55, 45];
      pdfTableRow(doc, cols, widths, true);
      for (const r of filas) {
        const rowCols = [r.nombre_completo, r.tipo_documento, r.estado,
                         r.empresa, r.curso, r.fecha_solicitud, r.grupo_asignado || '—'];
        pdfCheckPageBreak(doc, rowCols, widths);
        pdfTableRow(doc, rowCols, widths);
      }
    } else if (tipo === 'solicitudes') {
      const [filas, stats] = await Promise.all([
        ReporteData.consultarSolicitudes(fSol.filtro, fSol.params, sedeId),
        ReporteData.consultarEstadisticasSolicitudes(fSol.filtro, fSol.params, sedeId),
      ]);
      pdfHeader(doc, 'Reporte de Solicitudes', `Período: ${periodo} · ${filas.length} registros`);
      pdfStatGrid(doc, [
        { label: 'Total',      valor: stats.total      },
        { label: 'Pendientes', valor: stats.pendientes },
        { label: 'Aprobadas',  valor: stats.aprobadas  },
        { label: 'Rechazadas', valor: stats.rechazadas },
      ]);
      doc.y += 8;
      pdfSectionTitle(doc, 'Listado de Solicitudes');
      const cols   = ['Empresa', 'NIT', 'Curso Solicitado', 'Estado', 'Fecha', 'Aspirantes'];
      const widths = [120, 70, 130, 70, 60, 45];
      pdfTableRow(doc, cols, widths, true);
      for (const r of filas) {
        const rowCols = [r.empresa, r.nit, r.curso, r.estado, r.fecha, Number(r.aspirantes)];
        pdfCheckPageBreak(doc, rowCols, widths);
        pdfTableRow(doc, rowCols, widths);
      }
    } else if (tipo === 'grupos') {
      const [filas, stats] = await Promise.all([
        ReporteData.consultarGrupos(fGrp.filtro, fGrp.params, sedeId),
        ReporteData.consultarEstadisticasGrupos(fGrp.filtro, fGrp.params, sedeId),
      ]);
      pdfHeader(doc, 'Reporte de Grupos de Formación', `Período: ${periodo} · ${filas.length} grupos`);
      pdfStatGrid(doc, [
        { label: 'Total',       valor: stats.total       },
        { label: 'Programados', valor: stats.programados },
        { label: 'En Curso',    valor: stats.en_curso    },
        { label: 'Finalizados', valor: stats.finalizados },
      ]);
      doc.y += 8;
      pdfSectionTitle(doc, 'Listado de Grupos');
      const cols   = ['Grupo', 'Curso', 'Instructor', 'Estado', 'Cupo', 'Inscritos', 'Inicio', 'Fin'];
      const widths = [90, 90, 95, 60, 35, 45, 55, 55];
      pdfTableRow(doc, cols, widths, true);
      for (const r of filas) {
        const rowCols = [r.grupo, r.curso, r.instructor, r.estado,
                         r.cupo_maximo, Number(r.inscritos), r.inicio, r.fin];
        pdfCheckPageBreak(doc, rowCols, widths);
        pdfTableRow(doc, rowCols, widths);
      }
    }

    pdfFooter(doc, anio, mes);
    doc.end();
    await terminado;

    const pdf = Buffer.concat(partes);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${nombre}"`);
    res.setHeader('Content-Length', pdf.length);
    res.end(pdf);
  } catch (e) {
    console.error(`[reporte.exportarPDF tipo=${tipo}]`, e.stack || e.message);
    try { doc?.removeAllListeners('data'); doc?.end(); } catch { /* el documento ya estaba cerrado */ }
    if (!res.headersSent) res.status(500).json({ error: 'Error al generar PDF.' });
    else res.destroy();   // no debería ocurrir; si ocurre, cortar de forma explícita en vez de dejar la descarga colgada
  }
}

async function exportarZipAnual(req, res) {
  const { sedeId } = alcanceSede(req);
  const val = validarParamsZip(req.query);
  if (!val.ok) return res.status(400).json({ error: val.mensaje });
  const { anioNum, mesNum } = val;

  try {
    let mesesAProcesar;
    if (mesNum) {
      mesesAProcesar = [mesNum];
    } else {
      mesesAProcesar = await ReporteData.consultarMesesConDatos(anioNum, sedeId);
    }

    if (!mesesAProcesar.length) {
      return res.status(404).json({ error: 'No hay aspirantes registrados para el periodo seleccionado.' });
    }

    const periodoLabel = mesNum ? `${MESES[mesNum]}_${anioNum}` : String(anioNum);
    const nombreZip    = `Mayzer_Reporte_${periodoLabel}.zip`;
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${nombreZip}"`);

    const archive = new ZipArchive({ zlib: { level: 6 } });
    archive.pipe(res);

    archive.on('error', (err) => {
      console.error('[reporte.exportarZipAnual] archiver error:', err.message);
      if (!res.headersSent) res.status(500).end();
    });

    archive.append(generarReadmeZip(anioNum, mesNum, mesesAProcesar), {
      name: `${anioNum}/README.txt`,
    });

    // Excel consolidado de empresas del periodo completo, en la raíz del ZIP (no por mes).
    const fSolPeriodo = construirFiltroPeriodo(anioNum, mesNum, 's.created_at');

    const filasEmpresas = await ReporteData.consultarEmpresasDetalle(fSolPeriodo.filtro, fSolPeriodo.params, sedeId);

    if (filasEmpresas.length) {
      const cfgEmp = obtenerConfigExcel('empresas', filasEmpresas);
      const wbEmp  = construirLibroExcel(cfgEmp.encabezados, cfgEmp.datos, cfgEmp.anchos, 'empresas', anioNum, mesNum);
      archive.append(XLSX.write(wbEmp, { type: 'buffer', bookType: 'xlsx', bookSST: false }), {
        name: `${anioNum}/Excel_Empresas_${periodoLabel}.xlsx`,
      });
    }

    for (const mNum of mesesAProcesar) {
      await procesarMesParaZip(archive, anioNum, mNum, sedeId);
    }

    await archive.finalize();
    console.info(`[reporte] ZIP ${periodoLabel} generado OK`);

  } catch (e) {
    console.error('[reporte.exportarZipAnual]', e.message, e.stack);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Error al generar el ZIP. Revisa los logs del servidor.' });
    } else {
      res.destroy();   // el ZIP ya iba en camino: cortar para que el navegador no espere un archivo que nunca termina
    }
  }
}

async function exportarZipGrupo(req, res) {
  const { grupo_id } = req.query;
  if (!grupo_id || !Number.isInteger(Number(grupo_id))) {
    return res.status(400).json({ error: 'Parámetro "grupo_id" requerido y debe ser numérico.' });
  }

  try {
    // El grupo debe estar dentro del alcance de sede del usuario (otra sede = 404).
    const paramsGrupo = [Number(grupo_id)];
    const { sedeId: sedeAlcance } = alcanceSede(req);
    const [[grupo]] = await pool.execute(
      `SELECT g.id, g.nombre, g.instructor_id, g.sede_id, g.fecha_inicio,
              MONTH(g.fecha_inicio) AS mes, YEAR(g.fecha_inicio) AS anio
       FROM grupo g WHERE g.id = ? AND g.deleted_at IS NULL${sedeAlcance == null ? '' : ' AND g.sede_id = ?'}`,
      sedeAlcance == null ? paramsGrupo : [...paramsGrupo, sedeAlcance]
    );
    if (!grupo) return res.status(404).json({ error: 'Grupo no encontrado.' });

    const puedeVerCualquierGrupo = req.usuario.rol_id === CAT.rol.ADMIN;
    if (!puedeVerCualquierGrupo && grupo.instructor_id !== req.usuario.instructor_id) {
      return res.status(403).json({ error: 'No tienes permiso para descargar el reporte de este grupo.' });
    }

    // Evita generar/descargar un ZIP vacío (solo README) cuando el grupo
    // todavía no tiene aspirantes inscritos.
    const [[{ totalInscritos }]] = await pool.execute(
      'SELECT COUNT(*) AS totalInscritos FROM inscripcion WHERE grupo_id = ?',
      [grupo.id]
    );
    if (totalInscritos === 0) {
      return res.status(404).json({ error: 'El grupo no tiene aspirantes inscritos. No hay nada para exportar.' });
    }

    const nombreZip = `Mayzer_${nombreSeguro(grupo.nombre)}.zip`;
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${nombreZip}"`);

    const archive = new ZipArchive({ zlib: { level: 6 } });
    archive.pipe(res);

    archive.on('error', (err) => {
      console.error('[reporte.exportarZipGrupo] archiver error:', err.message);
      if (!res.headersSent) res.status(500).end();
    });

    const totalAspirantes = await procesarGruposParaZip(archive, grupo.anio, grupo.mes, [grupo.id], grupo.sede_id);

    archive.append(generarReadmeZipInstructor(grupo.anio, grupo.mes, totalAspirantes, 1), {
      name: 'README.txt',
    });

    await archive.finalize();
    console.info(`[reporte] ZIP del grupo ${grupo.id} generado OK (usuario ${req.usuario.id})`);
  } catch (e) {
    console.error('[reporte.exportarZipGrupo]', e.message, e.stack);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Error al generar el ZIP del grupo.' });
    } else {
      res.destroy();
    }
  }
}

module.exports = {
  resumen, exportarExcel, exportarPDF,
  exportarZipAnual, exportarZipGrupo,
};
