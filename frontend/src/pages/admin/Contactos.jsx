/**
 * pages/admin/Contactos.jsx
 * Responsabilidad : Bandeja del Supervisor para las solicitudes enviadas desde /contacto. Mantiene
 *                   SEPARADAS las solicitudes comerciales (comprar MAYZER) de los reportes de soporte.
 */
import { useCallback, useEffect, useState } from 'react';
import { ContactoService } from '../../services';
import { SkeletonTabla } from '../../components/common/Skeleton.jsx';
import PerfilBadge from '../../components/common/PerfilBadge.jsx';
import Select from '../../components/common/Select.jsx';
import { useToast } from '../../hooks/useToast.jsx';
import { formatearFechaHora } from '../../utils/fecha.js';
import { ETIQUETAS_MOTIVO, ETIQUETAS_CATEGORIA } from '../../utils/contacto.js';
import s from './Contactos.module.css';

const ESTADOS = { NUEVA: 'Nueva', EN_GESTION: 'En gestión', CERRADA: 'Cerrada' };
const COLOR = { NUEVA: 'warn', EN_GESTION: 'info', CERRADA: 'success' };

export default function Contactos() {
  const [tipo, setTipo] = useState('COMERCIAL');
  const [estado, setEstado] = useState('');
  const [filas, setFilas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [abierta, setAbierta] = useState(null);
  const toast = useToast();

  const cargar = useCallback(async () => {
    setCargando(true); setError('');
    try { setFilas((await ContactoService.listar({ tipo, ...(estado ? { estado } : {}) })).data); }
    catch (e) { setError(e.response?.data?.error || 'No se pudieron cargar las solicitudes'); }
    finally { setCargando(false); }
  }, [tipo, estado]);
  useEffect(() => { cargar(); }, [cargar]);

  async function cambiar(id, nuevo) {
    try { await ContactoService.cambiarEstado(id, nuevo); toast('Estado actualizado', 'sena'); cargar(); }
    catch (e) { toast(e.response?.data?.error || 'No se pudo actualizar', 'danger'); }
  }
  const comercial = tipo === 'COMERCIAL';
  const etiqueta = (f) => (comercial ? ETIQUETAS_MOTIVO : ETIQUETAS_CATEGORIA)[f.categoria] || f.categoria;

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h2>Contactos</h2>
          <p className="text-muted">Solicitudes recibidas desde el sitio público</p>
        </div>
        <button className="btn btn-outline" onClick={cargar}>Actualizar</button>
      </div>

      <div className={s.filtros}>
        <div className={s.pestanas} role="tablist" aria-label="Tipo de solicitud">
          {[['COMERCIAL', 'Comerciales'], ['SOPORTE', 'Soporte técnico']].map(([v, t]) => (
            <button key={v} role="tab" aria-selected={tipo === v} className={`${s.pestana} ${tipo === v ? s.activa : ''}`} onClick={() => { setTipo(v); setAbierta(null); }}>{t}</button>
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
          : filas.length === 0 ? <div className={s.vacio}>No hay solicitudes {comercial ? 'comerciales' : 'de soporte'}{estado ? ' con ese estado' : ''}.</div>
          : filas.map(f => (
            <article key={f.id} className={s.item}>
              <header className={s.itemCab}>
                <div>
                  <strong>{f.nombre}</strong>{f.organizacion && <span className="text-muted"> · {f.organizacion}</span>}
                  <div className={s.meta}>
                    <PerfilBadge tipo={f.tipo_cliente} compacto />
                    <span>{etiqueta(f)}</span>
                    {comercial && f.cuentas_requeridas ? <span>{f.cuentas_requeridas} cuenta(s)</span> : null}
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
                <span className={s.acciones}>
                  {f.estado !== 'EN_GESTION' && f.estado !== 'CERRADA' && <button className="btn btn-outline btn-sm" onClick={() => cambiar(f.id, 'EN_GESTION')}>Tomar</button>}
                  {f.estado !== 'CERRADA' && <button className="btn btn-sena btn-sm" onClick={() => cambiar(f.id, 'CERRADA')}>Cerrar</button>}
                  {f.estado === 'CERRADA' && <button className="btn btn-outline btn-sm" onClick={() => cambiar(f.id, 'NUEVA')}>Reabrir</button>}
                </span>
              </footer>
            </article>
          ))}
      </div>
    </div>
  );
}
