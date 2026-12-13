/**
 * pages/admin/Contactos.jsx
 * Responsabilidad : Bandeja del Supervisor con DOS canales separados:
 *                   · Comerciales: solicitudes del formulario público de contacto (comprar MAYZER).
 *                   · Reportes de problemas: los que envían administradores e instructores desde su panel,
 *                     con los datos del reportante completados por el sistema.
 *                   Si existen solicitudes de soporte públicas anteriores a 2.1 se muestran en una pestaña aparte.
 */
import { useCallback, useEffect, useState } from 'react';
import { ContactoService, ReporteProblemaService, PlanService } from '../../services';
import { SkeletonTabla } from '../../components/common/Skeleton.jsx';
import PerfilBadge from '../../components/common/PerfilBadge.jsx';
import Select from '../../components/common/Select.jsx';
import { useToast } from '../../hooks/useToast.jsx';
import { formatearFechaHora } from '../../utils/fecha.js';
import { ETIQUETAS_MOTIVO, ETIQUETAS_REPORTE } from '../../utils/contacto.js';
import s from './Contactos.module.css';

const ESTADOS = { NUEVA: 'Nueva', EN_GESTION: 'En gestión', CERRADA: 'Cerrada' };
const COLOR = { NUEVA: 'warn', EN_GESTION: 'info', CERRADA: 'success' };
const ROLES = { ADMIN: 'Administrador', INSTRUCTOR: 'Instructor' };

function Acciones({ f, onCambiar }) {
  return (
    <span className={s.acciones}>
      {f.estado === 'NUEVA' && <button className="btn btn-outline btn-sm" onClick={() => onCambiar(f.id, 'EN_GESTION')}>Tomar</button>}
      {f.estado !== 'CERRADA' && <button className="btn btn-sena btn-sm" onClick={() => onCambiar(f.id, 'CERRADA')}>Cerrar</button>}
      {f.estado === 'CERRADA' && <button className="btn btn-outline btn-sm" onClick={() => onCambiar(f.id, 'NUEVA')}>Reabrir</button>}
    </span>
  );
}

export default function Contactos() {
  const [tab, setTab] = useState('COMERCIAL');       // COMERCIAL | REPORTES | SOPORTE
  const [estado, setEstado] = useState('');
  const [filas, setFilas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [hayLegado, setHayLegado] = useState(false);
  const [nombresPlan, setNombresPlan] = useState({});
  const toast = useToast();

  // Datos auxiliares (una vez): nombres de planes y existencia de soporte público anterior.
  useEffect(() => {
    let vivo = true;
    PlanService.listar().then(({ data }) => { if (vivo) setNombresPlan(Object.fromEntries(data.planes.map(p => [p.codigo, p.nombre]))); }).catch(() => {});
    ContactoService.listar({ tipo: 'SOPORTE' }).then(({ data }) => { if (vivo) setHayLegado(data.length > 0); }).catch(() => {});
    return () => { vivo = false; };
  }, []);

  const cargar = useCallback(async () => {
    setCargando(true); setError('');
    try {
      const params = estado ? { estado } : {};
      const { data } = tab === 'REPORTES' ? await ReporteProblemaService.listar(params) : await ContactoService.listar({ tipo: tab, ...params });
      setFilas(data);
    } catch (e) { setError(e.response?.data?.error || 'No se pudieron cargar las solicitudes'); }
    finally { setCargando(false); }
  }, [tab, estado]);
  useEffect(() => { cargar(); }, [cargar]);

  async function cambiar(id, nuevo) {
    try {
      if (tab === 'REPORTES') await ReporteProblemaService.cambiarEstado(id, nuevo);
      else await ContactoService.cambiarEstado(id, nuevo);
      toast('Estado actualizado', 'sena'); cargar();
    } catch (e) { toast(e.response?.data?.error || 'No se pudo actualizar', 'danger'); }
  }

  const pestanas = [['COMERCIAL', 'Comerciales'], ['REPORTES', 'Reportes de problemas'], ...(hayLegado ? [['SOPORTE', 'Soporte público (anterior)']] : [])];
  const nombreVacio = { COMERCIAL: 'comerciales', REPORTES: 'de problemas', SOPORTE: 'de soporte' }[tab];

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h2>Contactos</h2>
          <p className="text-muted">Solicitudes comerciales del sitio público y reportes de problemas del panel</p>
        </div>
        <button className="btn btn-outline" onClick={cargar}>Actualizar</button>
      </div>

      <div className={s.filtros}>
        <div className={s.pestanas} role="tablist" aria-label="Tipo de solicitud">
          {pestanas.map(([v, t]) => (
            <button key={v} role="tab" aria-selected={tab === v} className={`${s.pestana} ${tab === v ? s.activa : ''}`} onClick={() => setTab(v)}>{t}</button>
          ))}
        </div>
        <Select value={estado} onChange={e => setEstado(e.target.value)} aria-label="Filtrar por estado">
          <option value="">Todos los estados</option>
          {Object.entries(ESTADOS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </Select>
      </div>

      <div className="card">
        {error ? <div className="alert alert-danger">{error}</div>
          : cargando ? <SkeletonTabla filas={4} columnas={4} etiqueta="Cargando…" />
          : filas.length === 0 ? <div className={s.vacio}>No hay solicitudes {nombreVacio}{estado ? ' con ese estado' : ''}.</div>
          : tab === 'REPORTES' ? filas.map(f => (
            <article key={f.id} className={s.item}>
              <header className={s.itemCab}>
                <div>
                  <strong>{f.nombre}</strong><span className="text-muted"> · {ROLES[f.rol] || f.rol}</span>
                  <div className={s.meta}>
                    <PerfilBadge tipo={f.tipo_cuenta} compacto />
                    <span>{ETIQUETAS_REPORTE[f.tipo] || f.tipo}</span>
                    {f.sede_nombre && <span>Cuenta: {f.sede_nombre}</span>}
                    {f.compania_nombre && <span>Compañía: {f.compania_nombre}</span>}
                    {f.plan && <span>Plan: {nombresPlan[f.plan] || f.plan}</span>}
                    <span>{formatearFechaHora(f.created_at)}</span>
                  </div>
                </div>
                <span className={`badge badge-${COLOR[f.estado]}`}>{ESTADOS[f.estado]}</span>
              </header>
              <p className={s.mensaje}>{f.nota}</p>
              <footer className={s.pie}>
                <a href={`mailto:${f.email}`}>{f.email}</a>
                {f.version_app && <span className="text-muted">Versión {f.version_app}</span>}
                {f.navegador && <span className={`text-muted ${s.navegador}`} title={f.navegador}>{f.navegador}</span>}
                <Acciones f={f} onCambiar={cambiar} />
              </footer>
            </article>
          )) : filas.map(f => (
            <article key={f.id} className={s.item}>
              <header className={s.itemCab}>
                <div>
                  <strong>{f.nombre}</strong>{f.organizacion && <span className="text-muted"> · {f.organizacion}</span>}
                  <div className={s.meta}>
                    <PerfilBadge tipo={f.tipo_cliente} compacto />
                    <span>{(tab === 'COMERCIAL' ? ETIQUETAS_MOTIVO : ETIQUETAS_REPORTE)[f.categoria] || f.categoria}</span>
                    {f.plan_interes && <span>Plan de interés: {nombresPlan[f.plan_interes] || f.plan_interes}</span>}
                    {tab === 'COMERCIAL' && f.cuentas_requeridas ? <span>{f.cuentas_requeridas} cuenta(s)</span> : null}
                    <span>{formatearFechaHora(f.created_at)}</span>
                  </div>
                </div>
                <span className={`badge badge-${COLOR[f.estado]}`}>{ESTADOS[f.estado]}</span>
              </header>
              <p className={s.mensaje}>{f.mensaje}</p>
              {f.informacion_adicional && <p className={s.adicional}><strong>Información adicional:</strong> {f.informacion_adicional}</p>}
              <footer className={s.pie}>
                <a href={`mailto:${f.email}`}>{f.email}</a>
                {f.telefono && <a href={`tel:${f.telefono}`}>{f.telefono}</a>}
                <Acciones f={f} onCambiar={cambiar} />
              </footer>
            </article>
          ))}
      </div>
    </div>
  );
}
