import { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { LugarService } from '../../services';
import { useToast } from '../../hooks/useToast.jsx';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import s from './SelectorLugar.module.css';
import ResponsiveTable from '../common/ResponsiveTable.jsx';

const fmtFecha = (f) => (f ? f.split('-').reverse().join('/') : '—');

// Catálogo completo de lugares de la sede: consulta, selección, (des)activación y eliminación.
// Se dibuja en un portal para no depender del modal de evento que lo abre ni alterar su estado.
export default function ModalLugares({ lugares, seleccionadoId, onUsar, onCambio, onClose }) {
  const toast = useToast();
  const [busqueda, setBusqueda] = useState('');
  const [ocupado, setOcupado] = useState(null);
  const [confirmar, setConfirmar] = useState(null);

  const filtrados = useMemo(() => {
    const t = busqueda.trim().toLowerCase();
    return t ? lugares.filter(l => l.nombre.toLowerCase().includes(t)) : lugares;
  }, [lugares, busqueda]);

  async function ejecutar(lugar, accion) {
    setOcupado(lugar.id);
    try {
      if (accion === 'eliminar') await LugarService.eliminar(lugar.id);
      else if (accion === 'desactivar') await LugarService.desactivar(lugar.id);
      else await LugarService.activar(lugar.id);
      const siguiente = accion === 'eliminar'
        ? lugares.filter(l => l.id !== lugar.id)
        : lugares.map(l => (l.id === lugar.id ? { ...l, activo: accion === 'activar' ? 1 : 0 } : l));
      onCambio(siguiente, { id: lugar.id, accion });
      toast(
        accion === 'eliminar' ? 'Lugar eliminado' : accion === 'desactivar' ? 'Lugar desactivado' : 'Lugar activado',
        'sena'
      );
    } catch (e) {
      toast(e.response?.data?.error || 'No se pudo completar la operación', 'danger');
    } finally {
      setOcupado(null);
      setConfirmar(null);
    }
  }

  const pedirConfirmacion = (lugar, accion) => setConfirmar({
    lugar, accion,
    mensaje: accion === 'eliminar'
      ? `¿Eliminar definitivamente «${lugar.nombre}»? Esta acción no se puede deshacer.`
      : `¿Desactivar «${lugar.nombre}»? Dejará de ofrecerse al programar clases, pero los eventos que ya lo usan lo conservarán.`,
    labelConfirmar: accion === 'eliminar' ? 'Eliminar' : 'Desactivar',
  });

  return createPortal(
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-lg" role="dialog" aria-modal="true" aria-label="Catálogo de lugares">
        <div className="modal-title">Catálogo de lugares</div>

        <div className={s['cat-barra']}>
          <input
            type="search" value={busqueda} onChange={e => setBusqueda(e.target.value)}
            placeholder="Buscar lugar…" aria-label="Buscar lugar"
          />
        </div>

        {lugares.length === 0 ? (
          <div className={s['cat-vacio']}>Aún no hay lugares registrados en esta sede.</div>
        ) : filtrados.length === 0 ? (
          <div className={s['cat-vacio']}>Ningún lugar coincide con «{busqueda}».</div>
        ) : (
          <ResponsiveTable minWidth={560} className={s['cat-tabla']}>
            <table className="data-table">
              <thead>
                <tr><th>Lugar</th><th>Cap.</th><th>Eventos</th><th>Último uso</th><th>Estado</th><th /></tr>
              </thead>
              <tbody>
                {filtrados.map(l => {
                  const enUso = (l.total_eventos || 0) + (l.total_grupos || 0) > 0;
                  return (
                    <tr key={l.id} className={l.activo ? '' : s['cat-inactivo']}>
                      <td>
                        <div className={s['cat-nombre']}>{l.nombre}</div>
                        {l.direccion && <div className={s['cat-sub']}>{l.direccion}</div>}
                      </td>
                      <td>{l.capacidad || '—'}</td>
                      <td>{l.total_eventos}</td>
                      <td>{fmtFecha(l.ultimo_uso)}</td>
                      <td><span className={`badge badge-${l.activo ? 'success' : 'gray'}`}>{l.activo ? 'Activo' : 'Desactivado'}</span></td>
                      <td>
                        <div className={s['cat-acciones']}>
                          {l.activo ? (
                            <button type="button" className="btn btn-outline btn-sm" disabled={String(l.id) === String(seleccionadoId)}
                              onClick={() => { onUsar(l); onClose(); }}>
                              {String(l.id) === String(seleccionadoId) ? 'Seleccionado' : 'Usar'}
                            </button>
                          ) : (
                            <button type="button" className="btn btn-outline btn-sm" disabled={ocupado === l.id}
                              onClick={() => ejecutar(l, 'activar')}>Activar</button>
                          )}
                          {l.activo && (
                            <button type="button" className="btn btn-ghost btn-sm" disabled={ocupado === l.id}
                              onClick={() => pedirConfirmacion(l, 'desactivar')}>Desactivar</button>
                          )}
                          <button type="button" className="btn btn-ghost btn-sm" disabled={ocupado === l.id || enUso}
                            title={enUso ? 'Tiene eventos o grupos asociados: desactívalo para conservar el historial' : 'Eliminar lugar'}
                            onClick={() => pedirConfirmacion(l, 'eliminar')}>Eliminar</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </ResponsiveTable>
        )}

        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cerrar</button>
        </div>
      </div>

      <ConfirmDialog
        open={!!confirmar}
        mensaje={confirmar?.mensaje}
        labelConfirmar={confirmar?.labelConfirmar}
        variante={confirmar?.accion === 'eliminar' ? 'danger' : 'primary'}
        onConfirm={() => ejecutar(confirmar.lugar, confirmar.accion)}
        onCancel={() => setConfirmar(null)}
      />
    </div>,
    document.body
  );
}
