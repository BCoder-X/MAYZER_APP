import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { SkeletonPanel } from '../../components/common/Skeleton.jsx';
import { ReporteService } from '../../services';
import Icon from '../../components/common/Icon.jsx';
import s from './Reportes.module.css';
import { useToast } from '../../hooks/useToast.jsx';
import { MESES, ANIOS_FILTRO } from '../../constants/index.js';
import { descargarArchivo, urlExportarReporte, nombreArchivoReporte } from '../../utils/descarga.js';
import { variacion, textoVariacion, atajosPeriodo, mismoPeriodo, porcentajeOcupacion } from '../../utils/reportes.js';
import Select from '../../components/common/Select.jsx';
import ResponsiveTable from '../../components/common/ResponsiveTable.jsx';

const MESES_LABELS = ['', ...MESES];

// Qué se puede exportar (todo se descarga desde UN solo menú «Exportar»).
const EXPORTABLES = [
  { key: 'aspirantes',  label: 'Aspirantes',  desc: 'Estado, empresa y grupo asignado' },
  { key: 'solicitudes', label: 'Solicitudes', desc: 'Por empresa, con cantidad de aspirantes' },
  { key: 'grupos',      label: 'Grupos',      desc: 'Instructor y ocupación de cupos' },
  { key: 'empresas',    label: 'Empresas',    desc: 'Directorio con contacto y ubicación', soloExcel: true },
];

function BarChart({ items, keyLabel, keyVal, color = 'var(--brand)' }) {
  const max = Math.max(...(items?.map(x => Number(x[keyVal])) || [1]), 1);
  if (!items?.length) return <p className={s.barChartEmpty}>Sin datos en el periodo.</p>;
  return (
    <div className={s.barChartWrap}>
      {items.map((item, i) => (
        <div key={i} className={s.barChartRow}>
          <div className={s.barChartLabel} title={item[keyLabel]}>{item[keyLabel]}</div>
          <div className={s.barChartTrack}>
            <div className={s.barChartFill} style={{ width: `${(Number(item[keyVal]) / max) * 100}%`, background: color }} />
          </div>
          <div className={s.barChartVal}>{item[keyVal]}</div>
        </div>
      ))}
    </div>
  );
}

function MenuExportar({ anio, mes, periodo, toast }) {
  const [abierto, setAbierto] = useState(false);
  const [ocupado, setOcupado] = useState(null);   // 'aspirantes-pdf', 'zip', …
  const ref = useRef(null);

  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = e => { if (!ref.current?.contains(e.target)) setAbierto(false); };
    const esc = e => { if (e.key === 'Escape') setAbierto(false); };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', esc); };
  }, [abierto]);

  async function ejecutar(clave, tarea, mensajeError) {
    setOcupado(clave);
    try { await tarea(); setAbierto(false); }
    catch { toast(mensajeError, 'danger'); }
    finally { setOcupado(null); }
  }

  const bajar = (tabla, formato) => ejecutar(
    `${tabla}-${formato}`,
    () => descargarArchivo(
      urlExportarReporte(tabla, anio, mes, formato === 'pdf' ? 'pdf' : 'excel'),
      nombreArchivoReporte(tabla, anio, mes, formato === 'pdf' ? 'pdf' : 'xlsx')),
    'Error al descargar el reporte. Verifica el periodo seleccionado.');

  const bajarZip = () => ejecutar(
    'zip',
    () => ReporteService.descargarZipAnual(anio, mes || null),
    'Error al generar el ZIP. Verifica que existan aspirantes en el periodo seleccionado.');

  return (
    <div className={s.exportarWrap} ref={ref}>
      <button className="btn btn-sena" aria-haspopup="true" aria-expanded={abierto} onClick={() => setAbierto(v => !v)}>
        <Icon name="download" size={14} /> Exportar
      </button>
      {abierto && (
        <div className={s.exportarPanel} role="group" aria-label={`Exportar reportes de ${periodo}`}>
          <div className={s.exportarTitulo}>Exportar · {periodo}</div>
          {EXPORTABLES.map(t => (
            <div key={t.key} className={s.exportarFila}>
              <div>
                <div className={s.exportarNombre}>{t.label}</div>
                <div className={s.exportarDesc}>{t.desc}</div>
              </div>
              <div className={s.exportarBotones}>
                {!t.soloExcel && (
                  <button className="btn btn-outline btn-xs" disabled={!!ocupado} onClick={() => bajar(t.key, 'pdf')}
                          aria-label={`${t.label} en PDF`}>
                    {ocupado === `${t.key}-pdf` ? '…' : 'PDF'}
                  </button>
                )}
                <button className="btn btn-outline btn-xs" disabled={!!ocupado} onClick={() => bajar(t.key, 'excel')}
                        aria-label={`${t.label} en Excel`}>
                  {ocupado === `${t.key}-excel` ? '…' : 'Excel'}
                </button>
              </div>
            </div>
          ))}
          <button className={`btn btn-ghost btn-sm ${s.exportarZip}`} disabled={!!ocupado} onClick={bajarZip}>
            <Icon name="zip" size={14} /> {ocupado === 'zip' ? 'Generando…' : 'Todo en un ZIP'}
          </button>
        </div>
      )}
    </div>
  );
}

function Variacion({ actual, anterior, etiqueta }) {
  const v = variacion(actual, anterior);
  if (!v) return null;
  return (
    <div className={`${s.variacion} ${s[`variacion_${v.dir}`]}`}>
      {textoVariacion(v)} <span className={s.variacionEtiqueta}>{etiqueta}</span>
    </div>
  );
}

export default function Reportes() {
  const hoy = useMemo(() => new Date(), []);
  const atajos = useMemo(() => atajosPeriodo(hoy), [hoy]);
  const [filtros,  setFiltros]  = useState({ anio: hoy.getFullYear(), mes: '' });
  const [datos,    setDatos]    = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error,    setError]    = useState(false);
  const [vista,    setVista]    = useState('cursos');       // 'cursos' | 'empresas'
  const [ordenEmp, setOrdenEmp] = useState('solicitudes');  // 'solicitudes' | 'aspirantes'
  const toast = useToast();
  const ultimaPeticion = useRef(0);

  const cargar = useCallback(async () => {
    const id = ++ultimaPeticion.current;   // si el usuario cambia de periodo rápido, gana la última respuesta
    setCargando(true); setError(false);
    try {
      const params = { anio: filtros.anio };
      if (filtros.mes) params.mes = filtros.mes;
      const { data } = await ReporteService.resumen(params);
      if (id === ultimaPeticion.current) setDatos(data);
    } catch {
      if (id === ultimaPeticion.current) { setDatos(null); setError(true); }
    } finally {
      if (id === ultimaPeticion.current) setCargando(false);
    }
  }, [filtros]);

  useEffect(() => { cargar(); }, [cargar]);

  const f = useCallback((k, v) => setFiltros(p => ({ ...p, [k]: v })), []);
  const periodo = filtros.mes ? `${MESES_LABELS[Number(filtros.mes)]} ${filtros.anio}` : `Año ${filtros.anio}`;
  const etiquetaPrev = filtros.mes ? 'vs mes anterior' : 'vs año anterior';

  const ocupacionPct = porcentajeOcupacion(datos?.ocupacion);
  const kpis = datos ? [
    { label: 'Solicitudes', value: datos.solicitudes?.total ?? 0, ant: datos.anterior?.solicitudes, color: 'var(--blue)', icon: 'clipboard',
      sub: `${datos.solicitudes?.pendientes ?? 0} pendientes · ${datos.solicitudes?.en_revision ?? 0} en revisión · ${datos.solicitudes?.aprobadas ?? 0} aprobadas` },
    { label: 'Aspirantes', value: datos.aspirantes?.total ?? 0, ant: datos.anterior?.aspirantes, color: 'var(--brand)', icon: 'users',
      sub: `${datos.aspirantes?.asignados ?? 0} asignados · ${datos.aspirantes?.rechazados ?? 0} rechazados` },
    { label: 'Grupos', value: datos.grupos?.total ?? 0, ant: datos.anterior?.grupos, color: '#9333ea', icon: 'book',
      sub: `${datos.grupos?.programados ?? 0} programados · ${datos.grupos?.en_curso ?? 0} en curso · ${datos.grupos?.finalizados ?? 0} finalizados` },
    { label: 'Ocupación de cupos', value: ocupacionPct == null ? '—' : `${ocupacionPct}%`, color: 'var(--green)', icon: 'check',
      sub: ocupacionPct == null ? 'Sin grupos en el periodo' : `${datos.ocupacion.inscritos} inscritos de ${datos.ocupacion.cupos} cupos` },
  ] : [];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Reportes</h1>
          <p className={s.subtituloPeriodo}>Periodo: <strong>{periodo}</strong></p>
        </div>
        <MenuExportar anio={filtros.anio} mes={filtros.mes} periodo={periodo} toast={toast} />
      </div>

      <div className={`filters-bar ${s.filtersBar}`}>
        <div className={s.atajos} role="group" aria-label="Periodos rápidos">
          {atajos.map(a => (
            <button key={a.id} type="button"
                    className={`${s.chip} ${mismoPeriodo(filtros, a) ? s.chipActivo : ''}`}
                    aria-pressed={mismoPeriodo(filtros, a)}
                    onClick={() => setFiltros({ anio: a.anio, mes: a.mes })}>
              {a.label}
            </button>
          ))}
        </div>
        <div className="filter-group">
          <label htmlFor="rep-anio">Año</label>
          <Select id="rep-anio" className="filter-input" value={filtros.anio} onChange={e => f('anio', Number(e.target.value))}>
            {ANIOS_FILTRO.map(a => <option key={a} value={a}>{a}</option>)}
          </Select>
        </div>
        <div className="filter-group">
          <label htmlFor="rep-mes">Mes</label>
          <Select id="rep-mes" className="filter-input" value={filtros.mes} onChange={e => f('mes', e.target.value)}>
            <option value="">Todos los meses</option>
            {MESES_LABELS.slice(1).map((m, i) => <option key={i + 1} value={i + 1}>{m}</option>)}
          </Select>
        </div>
      </div>

      {cargando && !datos ? (
        <SkeletonPanel etiqueta="Generando reporte..." />
      ) : error || !datos ? (
        <div className="alert alert-warn" role="alert">
          No se pudieron cargar los datos del periodo.{' '}
          <button className="btn btn-outline btn-sm" onClick={cargar}>Reintentar</button>
        </div>
      ) : (
        <div className={cargando ? s.recargando : undefined}>
          <div className={s.kpiGrid}>
            {kpis.map(k => (
              <div key={k.label} className="stat-card">
                <div className="stat-accent" style={{ background: k.color }} />
                <div className={s.kpiIconWrap}>
                  <div className={s.kpiIconCircle} style={{ background: `color-mix(in srgb, ${k.color} 12%, white)` }}>
                    <Icon name={k.icon} size={18} color={k.color} />
                  </div>
                  <span className="stat-label">{k.label}</span>
                </div>
                <div className="stat-value" style={{ color: k.color }}>{k.value}</div>
                {k.ant !== undefined && <Variacion actual={k.value} anterior={k.ant} etiqueta={etiquetaPrev} />}
                <div className="stat-sub">{k.sub}</div>
              </div>
            ))}
          </div>

          <div className={s.dosColumnas}>
            <div className="card">
              <div className="card-header">
                <div className={s.pestanas} role="tablist">
                  <button role="tab" aria-selected={vista === 'cursos'} className={`${s.pestana} ${vista === 'cursos' ? s.pestanaActiva : ''}`} onClick={() => setVista('cursos')}>
                    <Icon name="chart" size={14} /> Cursos más solicitados
                  </button>
                  <button role="tab" aria-selected={vista === 'empresas'} className={`${s.pestana} ${vista === 'empresas' ? s.pestanaActiva : ''}`} onClick={() => setVista('empresas')}>
                    <Icon name="building" size={14} /> Empresas
                  </button>
                </div>
                {vista === 'empresas' && (
                  <div className={s.segmento} role="group" aria-label="Ordenar empresas por">
                    {['solicitudes', 'aspirantes'].map(o => (
                      <button key={o} aria-pressed={ordenEmp === o} className={`${s.segmentoBtn} ${ordenEmp === o ? s.segmentoActivo : ''}`} onClick={() => setOrdenEmp(o)}>
                        Por {o}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="card-body">
                {vista === 'cursos' ? (
                  <BarChart items={datos.cursosPopulares} keyLabel="curso_requerido" keyVal="total" color="var(--brand)" />
                ) : ordenEmp === 'solicitudes' ? (
                  <BarChart items={(datos.empresasRankingSolicitudes || []).slice(0, 8)} keyLabel="nombre" keyVal="total_solicitudes" color="var(--brand)" />
                ) : (
                  <BarChart items={datos.empresasTop} keyLabel="nombre" keyVal="aspirantes" color="var(--blue)" />
                )}
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <span className="card-title"><Icon name="users" size={14} /> Aspirantes por estado</span>
              </div>
              <ResponsiveTable mode="scroll" minWidth={320}>
                <table>
                  <thead>
                    <tr><th>Estado</th><th className={s.thRight}>Cantidad</th><th className={s.thRight}>% del total</th></tr>
                  </thead>
                  <tbody>
                    {[
                      ['Pendiente',    datos.aspirantes?.pendientes,    'badge-warn'],
                      ['Pre-aprobado', datos.aspirantes?.pre_aprobados, 'badge-info'],
                      ['Asignado',     datos.aspirantes?.asignados,     'badge-sena'],
                      ['Rechazado',    datos.aspirantes?.rechazados,    'badge-danger'],
                    ].map(([label, cant, cls]) => (
                      <tr key={label}>
                        <td><span className={`badge ${cls}`}>{label}</span></td>
                        <td className={s.tdRight}>{cant ?? 0}</td>
                        <td className={s.tdRightMuted}>
                          {datos.aspirantes?.total ? Math.round(((cant ?? 0) / datos.aspirantes.total) * 100) : 0}%
                        </td>
                      </tr>
                    ))}
                    <tr className={s.filaTotal}>
                      <td>TOTAL</td>
                      <td className={s.filaTotalTd}>{datos.aspirantes?.total ?? 0}</td>
                      <td className={s.filaTotalTd}>100%</td>
                    </tr>
                  </tbody>
                </table>
              </ResponsiveTable>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
