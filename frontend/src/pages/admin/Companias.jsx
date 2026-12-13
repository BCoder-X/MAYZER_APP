/**
 * pages/admin/Companias.jsx
 * Responsabilidad : Gestión de compañías (clientes de MAYZER) para el Supervisor: plan contratado
 *                   (B2C Profesional o B2B), cupo de cuentas institucionales, gerente empresarial y
 *                   estado. Los planes (incluidos los paquetes personalizados) vienen del catálogo que se edita en «Planes y paquetes»;
 *                   no hay cobro automático.
 */
import { useCallback, useEffect, useState } from 'react';
import { CompaniaService, PlanService } from '../../services';
import { SkeletonTabla } from '../../components/common/Skeleton.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import ResponsiveTable from '../../components/common/ResponsiveTable.jsx';
import PerfilBadge from '../../components/common/PerfilBadge.jsx';
import Select from '../../components/common/Select.jsx';
import { useToast } from '../../hooks/useToast.jsx';
import { formatearPesos } from '../../utils/planes.js';
import s from './Companias.module.css';

const RE_USUARIO = /^[a-zA-Z0-9._-]{3,50}$/;
const RE_EMAIL   = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RE_NOMBRE  = /^[a-zA-ZÁÉÍÓÚÑÜáéíóúñü\s]+$/;
const errMsg = (e, def) => e.response?.data?.error || def;

function ModalCompania({ compania, planes, onClose, onDone }) {
  const edicion = !!compania;
  const [nombre, setNombre] = useState(compania?.nombre ?? '');
  const [plan, setPlan] = useState(compania?.plan ?? 'INSTITUCIONAL');
  const [enviando, setEnviando] = useState(false);
  const toast = useToast();

  async function guardar(e) {
    e.preventDefault();
    const n = nombre.trim();
    if (!n) { toast('El nombre de la compañía es obligatorio', 'danger'); return; }
    setEnviando(true);
    try {
      if (edicion) await CompaniaService.actualizar(compania.id, { nombre: n, plan });
      else await CompaniaService.crear({ nombre: n, plan });
      toast(edicion ? 'Compañía actualizada' : 'Compañía creada', 'sena');
      onDone();
    } catch (err) { toast(errMsg(err, 'No se pudo guardar la compañía'), 'danger'); }
    finally { setEnviando(false); }
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <form className="modal" onSubmit={guardar}>
        <div className="modal-title">{edicion ? 'Editar compañía y plan' : 'Nueva compañía'}</div>
        <div className="form-group">
          <label htmlFor="comp-nombre">Nombre de la compañía</label>
          <input id="comp-nombre" value={nombre} maxLength={150} onChange={e => setNombre(e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="comp-plan">Plan contratado</label>
          <Select id="comp-plan" value={plan} onChange={e => setPlan(e.target.value)}>
            {planes.filter(p => p.activo || p.codigo === compania?.plan).map(p => (
              <option key={p.codigo} value={p.codigo}>
                {p.segmento === 'B2C' ? 'B2C' : 'B2B'} · {p.nombre} — {p.cuentas} cuenta(s) · {formatearPesos(p.precioMensual)}/mes (ref.){p.activo ? '' : ' · oculto'}
              </option>
            ))}
          </Select>
          <div className="text-muted">El plan fija el cupo de cuentas y, en Profesional, los límites de instructores y cursos. Es un registro comercial: MAYZER no cobra automáticamente.</div>
        </div>
        <div className="modal-actions">
          <button type="submit" className="btn btn-sena" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar'}</button>
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancelar</button>
        </div>
      </form>
    </div>
  );
}

function ModalGerente({ compania, onClose, onDone }) {
  const tiene = !!compania.gerente_id;
  const [form, setForm] = useState({ nombre_completo: '', nombre_usuario: '', email: '', contrasena: '' });
  const [nueva, setNueva] = useState('');
  const [enviando, setEnviando] = useState(false);
  const toast = useToast();
  const cambiar = e => setForm(p => ({ ...p, [e.target.name]: e.target.value }));

  async function ejecutar(fn, ok) {
    setEnviando(true);
    try { await fn(); toast(ok, 'sena'); onDone(); }
    catch (err) { toast(errMsg(err, 'No se pudo completar la acción'), 'danger'); }
    finally { setEnviando(false); }
  }

  function crear(e) {
    e.preventDefault();
    const d = { ...form, nombre_completo: form.nombre_completo.trim(), nombre_usuario: form.nombre_usuario.trim(), email: form.email.trim() };
    if (!d.nombre_completo || !RE_NOMBRE.test(d.nombre_completo)) { toast('El nombre solo debe contener letras', 'danger'); return; }
    if (!RE_USUARIO.test(d.nombre_usuario)) { toast('El usuario debe tener 3-50 caracteres (letras, números, . _ -)', 'danger'); return; }
    if (!RE_EMAIL.test(d.email)) { toast('Correo inválido', 'danger'); return; }
    if (d.contrasena.length < 8) { toast('La contraseña debe tener al menos 8 caracteres', 'danger'); return; }
    ejecutar(() => CompaniaService.crearGerente(compania.id, d), 'Gerente empresarial creado');
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-title">Gerente empresarial · {compania.nombre}</div>
        {tiene ? (
          <>
            <p><strong>{compania.gerente_nombre}</strong><br /><span className="text-muted">{compania.gerente_usuario} · {compania.gerente_email}</span></p>
            <p><span className={`badge badge-${compania.gerente_activo ? 'success' : 'danger'}`}>{compania.gerente_activo ? 'Activo' : 'Inactivo'}</span></p>
            <p className="text-muted">El gerente solo consulta las cuentas de su compañía; no modifica su operación.</p>
            <div className="form-group">
              <label htmlFor="ger-pass">Restablecer contraseña</label>
              <input id="ger-pass" type="password" autoComplete="new-password" value={nueva} onChange={e => setNueva(e.target.value)} placeholder="Nueva contraseña (mín. 8 caracteres)" />
            </div>
            <div className="modal-actions">
              <button className="btn btn-sena" disabled={enviando || nueva.length < 8}
                onClick={() => ejecutar(() => CompaniaService.passwordGerente(compania.id, nueva), 'Contraseña actualizada')}>Cambiar contraseña</button>
              <button className="btn btn-outline" disabled={enviando}
                onClick={() => ejecutar(() => CompaniaService.toggleGerente(compania.id, compania.gerente_activo ? 'desactivar' : 'activar'),
                  compania.gerente_activo ? 'Gerente desactivado' : 'Gerente activado')}>
                {compania.gerente_activo ? 'Desactivar' : 'Activar'}
              </button>
              <button className="btn btn-outline" onClick={onClose}>Cerrar</button>
            </div>
          </>
        ) : (
          <form onSubmit={crear}>
            <div className="form-group"><label htmlFor="g-nombre">Nombre completo</label><input id="g-nombre" name="nombre_completo" value={form.nombre_completo} onChange={cambiar} /></div>
            <div className="form-group"><label htmlFor="g-user">Usuario</label><input id="g-user" name="nombre_usuario" value={form.nombre_usuario} onChange={cambiar} autoComplete="off" /></div>
            <div className="form-group"><label htmlFor="g-mail">Correo</label><input id="g-mail" name="email" type="email" value={form.email} onChange={cambiar} /></div>
            <div className="form-group"><label htmlFor="g-pass">Contraseña inicial</label><input id="g-pass" name="contrasena" type="password" autoComplete="new-password" value={form.contrasena} onChange={cambiar} /></div>
            <div className="modal-actions">
              <button type="submit" className="btn btn-sena" disabled={enviando}>{enviando ? 'Creando…' : 'Crear gerente'}</button>
              <button type="button" className="btn btn-outline" onClick={onClose}>Cancelar</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default function Companias() {
  const [lista, setLista] = useState([]);
  const [planes, setPlanes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);       // { tipo: 'compania'|'gerente', compania? }
  const [confirmar, setConfirmar] = useState(null);
  const toast = useToast();

  const cargar = useCallback(async () => {
    setCargando(true); setError('');
    try {
      const [c, p] = await Promise.all([CompaniaService.listar(), PlanService.listar()]);
      setLista(c.data); setPlanes(p.data.planes);
    } catch (e) { setError(errMsg(e, 'No se pudieron cargar las compañías')); }
    finally { setCargando(false); }
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  const cerrar = () => setModal(null);
  const hecho = () => { cerrar(); cargar(); };

  async function cambiarEstado() {
    const { compania, accion } = confirmar;
    setConfirmar(null);
    try { await CompaniaService.toggleEstado(compania.id, accion); toast(accion === 'activar' ? 'Compañía activada' : 'Compañía desactivada', 'sena'); cargar(); }
    catch (e) { toast(errMsg(e, 'No se pudo cambiar el estado'), 'danger'); }
  }

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h2>Compañías</h2>
          <p className="text-muted">Clientes de MAYZER: plan, cuentas institucionales y gerente empresarial</p>
        </div>
        <div className="td-actions">
          <button className="btn btn-sena" onClick={() => setModal({ tipo: 'compania' })} disabled={!planes.length}>Nueva compañía</button>
          <button className="btn btn-outline" onClick={cargar}>Actualizar</button>
        </div>
      </div>

      <div className={`card ${s.cardTable}`}>
        {error ? <div className="alert alert-danger">{error}</div>
          : cargando ? <SkeletonTabla filas={4} columnas={5} etiqueta="Cargando…" />
          : lista.length === 0 ? <div className={s.vacio}>Aún no hay compañías registradas.</div> : (
          <ResponsiveTable mode="stack" minWidth={820}>
            <table className="data-table">
              <thead><tr><th>Compañía</th><th>Plan</th><th>Cuentas</th><th>Gerente</th><th>Estado</th><th>Acción</th></tr></thead>
              <tbody>
                {lista.map(c => (
                  <tr key={c.id}>
                    <td><strong>{c.nombre}</strong><div><PerfilBadge tipo={c.tipo} compacto /></div></td>
                    <td>{c.plan_nombre}</td>
                    <td>{c.cuentas_usadas} de {c.cuentas_contratadas}</td>
                    <td>{c.tipo === 'PROFESIONAL' ? <span className="text-muted">No aplica (B2C)</span>
                      : c.gerente_id ? <>{c.gerente_nombre}{!c.gerente_activo && <> <span className="badge badge-danger">Inactivo</span></>}</>
                      : <span className="text-muted">Sin gerente</span>}</td>
                    <td><span className={`badge badge-${c.activo ? 'success' : 'danger'}`}>{c.activo ? 'Activa' : 'Inactiva'}</span></td>
                    <td>
                      <div className="td-actions">
                        <button className="btn btn-outline btn-sm" onClick={() => setModal({ tipo: 'compania', compania: c })}>Plan</button>
                        {c.tipo === 'EMPRESARIAL' && (
                          <button className="btn btn-outline btn-sm" onClick={() => setModal({ tipo: 'gerente', compania: c })}>{c.gerente_id ? 'Gerente' : 'Crear gerente'}</button>
                        )}
                        <button className={`btn btn-sm ${c.activo ? 'btn-danger' : 'btn-outline'}`}
                          onClick={() => setConfirmar({ compania: c, accion: c.activo ? 'desactivar' : 'activar' })}>
                          {c.activo ? 'Desactivar' : 'Activar'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ResponsiveTable>
        )}
      </div>

      {modal?.tipo === 'compania' && <ModalCompania compania={modal.compania} planes={planes} onClose={cerrar} onDone={hecho} />}
      {modal?.tipo === 'gerente' && <ModalGerente compania={modal.compania} onClose={cerrar} onDone={hecho} />}
      <ConfirmDialog open={!!confirmar}
        mensaje={confirmar?.accion === 'desactivar'
          ? `¿Desactivar «${confirmar?.compania.nombre}»? Todas sus cuentas y su gerente perderán el acceso de inmediato; los datos se conservan.`
          : `¿Activar «${confirmar?.compania.nombre}»?`}
        labelConfirmar={confirmar?.accion === 'desactivar' ? 'Desactivar' : 'Activar'}
        variante={confirmar?.accion === 'desactivar' ? 'danger' : 'primary'}
        onConfirm={cambiarEstado} onCancel={() => setConfirmar(null)} />
    </div>
  );
}
