/**
 * pages/admin/GestionPlanes.jsx
 * Responsabilidad : Administración de planes y paquetes para el Supervisor. Permite crear paquetes
 *                   personalizados con la cantidad de cuentas que se elija (6, 7, 8… o cualquier otra) y
 *                   editar nombre, precio de referencia, características y límites de cualquier plan.
 *                   Los cambios se guardan en la base de datos y se ven al instante en la web pública
 *                   (landing, /planes y formularios); no hay cobro automático.
 */
import { useCallback, useEffect, useState } from 'react';
import { PlanService } from '../../services';
import { SkeletonTabla } from '../../components/common/Skeleton.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import ResponsiveTable from '../../components/common/ResponsiveTable.jsx';
import Icon from '../../components/common/Icon.jsx';
import { useToast } from '../../hooks/useToast.jsx';
import { formatearPesos, precioSugerido } from '../../utils/planes.js';
import s from './GestionPlanes.module.css';

const errMsg = (e, def) => e.response?.data?.error || def;

// Definido FUERA del modal: si se creara dentro, cada tecla lo volvería a montar y el campo perdería el foco.
function Campo({ id, etiqueta, error, ayuda, children }) {
  return (
    <div className="form-group">
      <label htmlFor={id}>{etiqueta}</label>
      {children}
      {ayuda && !error && <div className="text-muted">{ayuda}</div>}
      {error && <div className={s.error} role="alert">{error}</div>}
    </div>
  );
}

function ModalPlan({ plan, sugeridas, onClose, onDone }) {
  const edicion = !!plan;
  const [f, setF] = useState(() => ({
    nombre: plan?.nombre ?? '',
    cuentas: plan ? String(plan.cuentas) : '',
    precioMensual: plan ? String(plan.precioMensual) : '',
    descripcion: plan?.descripcion ?? '',
    maxInstructores: plan?.maxInstructores != null ? String(plan.maxInstructores) : '',
    maxCursos: plan?.maxCursos != null ? String(plan.maxCursos) : '',
    caracteristicas: (plan ? plan.caracteristicasBase : sugeridas).join('\n'),
    destacado: plan?.destacado ?? false,
    activo: plan?.activo ?? true,
  }));
  const [errores, setErrores] = useState({});
  const [enviando, setEnviando] = useState(false);
  const toast = useToast();
  const set = (k) => (e) => setF(p => ({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  // Las cuentas no se cambian si el plan lo usa el sistema, es B2C o ya lo contrataron compañías.
  const cuentasBloqueadas = edicion && (plan.protegido || plan.segmento === 'B2C' || plan.companiasUsando > 0);
  const sugerido = !edicion ? precioSugerido(f.cuentas) : null;

  async function guardar(e) {
    e.preventDefault();
    setEnviando(true); setErrores({});
    const cuerpo = {
      nombre: f.nombre, precioMensual: f.precioMensual, descripcion: f.descripcion,
      maxInstructores: f.maxInstructores, maxCursos: f.maxCursos, caracteristicas: f.caracteristicas,
      destacado: f.destacado, activo: f.activo,
      ...(cuentasBloqueadas ? {} : { cuentas: f.cuentas }),
    };
    try {
      if (edicion) await PlanService.actualizar(plan.codigo, cuerpo);
      else await PlanService.crear(cuerpo);
      toast(edicion ? 'Plan actualizado: ya se ve en la web' : 'Paquete creado: ya se ve en la web', 'sena');
      onDone();
    } catch (err) {
      const r = err.response?.data;
      if (r?.errores) setErrores(r.errores);
      toast(errMsg(err, 'No se pudo guardar el plan'), 'danger');
    } finally { setEnviando(false); }
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <form className="modal modal-lg" onSubmit={guardar} noValidate>
        <div className="modal-title">{edicion ? `Editar plan · ${plan.nombre}` : 'Nuevo paquete personalizado'}</div>
        <div className={s.grid2}>
          <Campo id="pl-nombre" etiqueta="Nombre" error={errores.nombre}>
            <input id="pl-nombre" value={f.nombre} maxLength={80} onChange={set('nombre')} placeholder="Ej. Paquete 7 cuentas" />
          </Campo>
          <Campo id="pl-cuentas" etiqueta="Cuentas institucionales incluidas" error={errores.cuentas}
            ayuda={cuentasBloqueadas ? 'No se puede cambiar: el plan está en uso o lo usa el sistema.' : 'Cualquier cantidad de 1 a 1000.'}>
            <input id="pl-cuentas" type="number" min="1" max="1000" inputMode="numeric" value={f.cuentas} disabled={cuentasBloqueadas} onChange={set('cuentas')} />
          </Campo>
          <Campo id="pl-precio" etiqueta="Precio mensual de referencia (COP)" error={errores.precioMensual}
            ayuda={f.precioMensual && Number(f.cuentas) > 0 ? `${formatearPesos(Math.round(Number(f.precioMensual) / Number(f.cuentas)))} por cuenta` : 'Valor de referencia: no hay cobro automático.'}>
            <input id="pl-precio" type="number" min="1" inputMode="numeric" value={f.precioMensual} onChange={set('precioMensual')} />
            {sugerido && (
              <button type="button" className={`btn btn-outline btn-sm ${s.sugerido}`} onClick={() => setF(p => ({ ...p, precioMensual: String(sugerido) }))}>
                Usar sugerido: {formatearPesos(sugerido)}
              </button>
            )}
          </Campo>
          <Campo id="pl-desc" etiqueta="Descripción corta (opcional)" error={errores.descripcion}>
            <input id="pl-desc" value={f.descripcion} maxLength={200} onChange={set('descripcion')} />
          </Campo>
          <Campo id="pl-inst" etiqueta="Límite de instructores por cuenta" error={errores.maxInstructores} ayuda="Vacío = sin tope numérico (uso razonable).">
            <input id="pl-inst" type="number" min="1" inputMode="numeric" value={f.maxInstructores} onChange={set('maxInstructores')} placeholder="Sin tope" />
          </Campo>
          <Campo id="pl-cursos" etiqueta="Límite de cursos activos por cuenta" error={errores.maxCursos} ayuda="Vacío = sin tope numérico (uso razonable).">
            <input id="pl-cursos" type="number" min="1" inputMode="numeric" value={f.maxCursos} onChange={set('maxCursos')} placeholder="Sin tope" />
          </Campo>
        </div>
        <Campo id="pl-car" etiqueta="Características (una por línea)" error={errores.caracteristicas}
          ayuda="Se muestran en la web. Los límites de instructores y cursos se agregan solos, no los escribas aquí.">
          <textarea id="pl-car" rows={7} value={f.caracteristicas} onChange={set('caracteristicas')} />
        </Campo>
        <div className={s.checks}>
          <label><input type="checkbox" checked={f.destacado} onChange={set('destacado')} /> Destacar en la web</label>
          <label><input type="checkbox" checked={f.activo} onChange={set('activo')} disabled={edicion && plan.protegido} /> Visible en la web</label>
        </div>
        <div className="modal-actions">
          <button type="submit" className="btn btn-sena" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar'}</button>
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancelar</button>
        </div>
      </form>
    </div>
  );
}

export default function GestionPlanes() {
  const [planes, setPlanes] = useState([]);
  const [sugeridas, setSugeridas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);       // { plan? }
  const [confirmar, setConfirmar] = useState(null);
  const toast = useToast();

  const cargar = useCallback(async () => {
    setCargando(true); setError('');
    try {
      const { data } = await PlanService.listar();
      setPlanes(data.planes); setSugeridas(data.caracteristicasB2BSugeridas || []);
    } catch (e) { setError(errMsg(e, 'No se pudieron cargar los planes')); }
    finally { setCargando(false); }
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  const hecho = () => { setModal(null); cargar(); };

  async function ejecutar() {
    const { plan, accion } = confirmar; setConfirmar(null);
    try {
      if (accion === 'eliminar') await PlanService.eliminar(plan.codigo);
      else await PlanService.actualizar(plan.codigo, { activo: accion === 'mostrar' });
      toast(accion === 'eliminar' ? 'Paquete eliminado' : accion === 'mostrar' ? 'Plan visible en la web' : 'Plan oculto de la web', 'sena');
      cargar();
    } catch (e) { toast(errMsg(e, 'No se pudo completar la acción'), 'danger'); }
  }

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h2>Planes y paquetes</h2>
          <p className="text-muted">Precios, nombres y características que ve el público. Los cambios se reflejan al instante en la web.</p>
        </div>
        <div className="td-actions">
          <a className="btn btn-outline" href="/planes" target="_blank" rel="noreferrer"><Icon name="eye" size={13} /> Ver en la web</a>
          <button className="btn btn-sena" onClick={() => setModal({})}><Icon name="plus" size={13} /> Nuevo paquete</button>
        </div>
      </div>

      <div className={`card ${s.cardTable}`}>
        {error ? <div className="alert alert-danger">{error}</div>
          : cargando ? <SkeletonTabla filas={5} columnas={6} etiqueta="Cargando planes…" /> : (
          <ResponsiveTable mode="stack" minWidth={900}>
            <table className="data-table">
              <thead><tr><th>Plan</th><th>Cuentas</th><th>Precio mensual</th><th>Por cuenta</th><th>Compañías</th><th>Web</th><th>Acción</th></tr></thead>
              <tbody>
                {planes.map(p => (
                  <tr key={p.codigo} className={!p.activo ? s.oculto : ''}>
                    <td>
                      <strong>{p.nombre}</strong>
                      <div className={s.meta}>
                        <span className="badge badge-gray">{p.segmento === 'B2C' ? 'Profesional (B2C)' : 'Empresarial (B2B)'}</span>
                        {p.predeterminado ? <span className="badge badge-info">Predeterminado</span> : <span className="badge badge-sena">Personalizado</span>}
                        {p.destacado && <span className="badge badge-warn">Destacado</span>}
                      </div>
                      <div className={s.codigo}>{p.codigo}</div>
                    </td>
                    <td>{p.cuentas}</td>
                    <td>{formatearPesos(p.precioMensual)}</td>
                    <td>{formatearPesos(p.precioPorCuenta)}</td>
                    <td>{p.companiasUsando}</td>
                    <td><span className={`badge badge-${p.activo ? 'success' : 'danger'}`}>{p.activo ? 'Visible' : 'Oculto'}</span></td>
                    <td>
                      <div className="td-actions">
                        <button className="btn btn-outline btn-sm" onClick={() => setModal({ plan: p })}>Editar</button>
                        {!p.protegido && (
                          <button className="btn btn-outline btn-sm" onClick={() => setConfirmar({ plan: p, accion: p.activo ? 'ocultar' : 'mostrar' })}>
                            {p.activo ? 'Ocultar' : 'Mostrar'}
                          </button>
                        )}
                        {!p.predeterminado && p.companiasUsando === 0 && (
                          <button className="btn btn-danger btn-sm" onClick={() => setConfirmar({ plan: p, accion: 'eliminar' })}>Eliminar</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ResponsiveTable>
        )}
      </div>
      <p className={`text-muted ${s.nota}`}>Los precios son valores de referencia comercial; MAYZER no cobra automáticamente. Cambiar el precio o las características no altera lo que ya contrataron las compañías; los límites de instructores y cursos sí rigen de inmediato.</p>

      {modal && <ModalPlan plan={modal.plan} sugeridas={sugeridas} onClose={() => setModal(null)} onDone={hecho} />}
      <ConfirmDialog open={!!confirmar}
        mensaje={confirmar?.accion === 'eliminar' ? `¿Eliminar el paquete «${confirmar?.plan.nombre}»? Esta acción no se puede deshacer.`
          : confirmar?.accion === 'ocultar' ? `¿Ocultar «${confirmar?.plan.nombre}» de la web? Las compañías que ya lo tienen no se afectan.`
          : `¿Mostrar «${confirmar?.plan.nombre}» en la web?`}
        labelConfirmar={confirmar?.accion === 'eliminar' ? 'Eliminar' : confirmar?.accion === 'ocultar' ? 'Ocultar' : 'Mostrar'}
        variante={confirmar?.accion === 'mostrar' ? 'primary' : 'danger'}
        onConfirm={ejecutar} onCancel={() => setConfirmar(null)} />
    </div>
  );
}
