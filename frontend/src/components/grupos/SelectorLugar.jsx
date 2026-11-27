import { useState, useEffect, useMemo, useCallback } from 'react';
import { LugarService } from '../../services';
import { useToast } from '../../hooks/useToast.jsx';
import ModalLugares from './ModalLugares.jsx';
import s from './SelectorLugar.module.css';
import Select from '../common/Select.jsx';

const UMBRAL_BUSQUEDA = 8;     // con más lugares activos se muestra el buscador
const NUEVO_VACIO = { nombre: '', direccion: '', capacidad: '' };

// Selector de lugar para eventos: recientes en un clic, catálogo con búsqueda, alta de un lugar
// nuevo sin salir del formulario y acceso al catálogo completo. No toca el resto del formulario:
// solo informa el id elegido con onChange(id).
export default function SelectorLugar({ value, onChange, lugarOriginalId = null, disabled = false }) {
  const toast = useToast();
  const [catalogo, setCatalogo] = useState([]);          // todos (activos e inactivos)
  const [recientes, setRecientes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [nuevo, setNuevo] = useState(null);              // null = panel cerrado
  const [guardando, setGuardando] = useState(false);
  const [errorNuevo, setErrorNuevo] = useState(null);    // { mensaje, existente? }
  const [verCatalogo, setVerCatalogo] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true); setError('');
    try {
      const [c, r] = await Promise.all([
        LugarService.listar({ todos: true }),
        LugarService.recientes(5).catch(() => ({ data: [] })),   // los recientes son un atajo, no bloquean
      ]);
      setCatalogo(Array.isArray(c.data) ? c.data : []);
      setRecientes(Array.isArray(r.data) ? r.data : []);
    } catch (e) {
      setError(e.response?.data?.error || 'No se pudieron cargar los lugares');
    } finally { setCargando(false); }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const recargarRecientes = () => LugarService.recientes(5).then(r => setRecientes(r.data)).catch(() => {});

  const activos = useMemo(() => catalogo.filter(l => l.activo), [catalogo]);
  const seleccionado = catalogo.find(l => String(l.id) === String(value));
  const seleccionadoInactivo = seleccionado && !seleccionado.activo;

  const visibles = useMemo(() => {
    const t = busqueda.trim().toLowerCase();
    return t ? activos.filter(l => l.nombre.toLowerCase().includes(t)) : activos;
  }, [activos, busqueda]);

  async function añadir() {
    if (guardando) return;
    const nombre = nuevo.nombre.trim();
    if (!nombre) { setErrorNuevo({ mensaje: 'Escribe el nombre del lugar' }); return; }
    setGuardando(true); setErrorNuevo(null);
    try {
      const { data } = await LugarService.crear({
        nombre, direccion: nuevo.direccion.trim() || null, capacidad: nuevo.capacidad === '' ? null : nuevo.capacidad,
      });
      setCatalogo(prev => [...prev, data].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
      onChange(String(data.id));
      setNuevo(null); setBusqueda('');
      toast(`Lugar «${data.nombre}» añadido y seleccionado`, 'sena');
    } catch (e) {
      const d = e.response?.data;
      setErrorNuevo({ mensaje: d?.error || 'No se pudo crear el lugar', existente: d?.existente });
    } finally { setGuardando(false); }
  }

  function usarExistente(ex) {
    onChange(String(ex.id));
    setNuevo(null); setErrorNuevo(null);
  }

  function alCambiarCatalogo(siguiente, { id, accion }) {
    setCatalogo(siguiente);
    // Un lugar desactivado o eliminado no puede quedar elegido, salvo el que ya tenía el evento.
    if (String(id) === String(value) && accion !== 'activar' && String(id) !== String(lugarOriginalId)) onChange('');
    recargarRecientes();
  }

  const abrirNuevo = () => { setNuevo({ ...NUEVO_VACIO, nombre: busqueda.trim() }); setErrorNuevo(null); };
  const cerrarNuevo = () => { setNuevo(null); setErrorNuevo(null); };
  const campo = (k) => (e) => setNuevo(p => ({ ...p, [k]: e.target.value }));
  const enter = (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); añadir(); } };

  if (cargando) {
    return <div className={s.estado} role="status"><span className={s['spinner-sm']} />Cargando lugares…</div>;
  }
  if (error) {
    return (
      <div className={`${s.estado} ${s['estado-error']}`} role="alert">
        <span>{error}</span>
        <button type="button" className="btn btn-outline btn-sm" onClick={cargar}>Reintentar</button>
      </div>
    );
  }

  const recientesActivos = recientes.filter(l => l.activo !== 0 && l.activo !== false);

  return (
    <div className={s.selector}>
      {recientesActivos.length > 0 && (
        <div className={s.recientes} aria-label="Lugares usados recientemente">
          <span className={s['recientes-label']}>Recientes</span>
          {recientesActivos.map(l => (
            <button
              key={l.id} type="button" disabled={disabled}
              className={`${s.chip} ${String(l.id) === String(value) ? s['chip-activo'] : ''}`}
              aria-pressed={String(l.id) === String(value)}
              title={l.ultimo_uso ? `Último uso: ${l.ultimo_uso}` : undefined}
              onClick={() => onChange(String(l.id))}
            >
              <span>{l.nombre}</span>
            </button>
          ))}
        </div>
      )}

      {activos.length > UMBRAL_BUSQUEDA && (
        <input
          type="search" value={busqueda} onChange={e => setBusqueda(e.target.value)}
          placeholder="Buscar lugar…" aria-label="Buscar lugar" disabled={disabled}
        />
      )}

      <Select name="lugar_id" value={value ?? ''} onChange={e => onChange(e.target.value)} disabled={disabled} aria-label="Lugar">
        <option value="">-- Sin especificar --</option>
        {seleccionadoInactivo && (
          <option value={seleccionado.id}>{seleccionado.nombre} (desactivado)</option>
        )}
        {visibles.map(l => (
          <option key={l.id} value={l.id}>{l.nombre}{l.capacidad ? ` (cap. ${l.capacidad})` : ''}</option>
        ))}
      </Select>
      {busqueda.trim() && visibles.length === 0 && (
        <div className={s.ayuda}>Ningún lugar coincide con «{busqueda.trim()}». Puedes añadirlo como lugar nuevo.</div>
      )}
      {activos.length === 0 && (
        <div className={s.ayuda}>Esta sede aún no tiene lugares. Añade el primero con «Nuevo lugar».</div>
      )}

      {nuevo ? (
        <div className={s['panel-nuevo']} role="group" aria-label="Nuevo lugar">
          <div className={s['panel-titulo']}>Nuevo lugar</div>
          <div className={s['panel-grid']}>
            <input
              className={s['campo-nombre']} autoFocus placeholder="Nombre del lugar *" aria-label="Nombre del lugar"
              maxLength={200} value={nuevo.nombre} onChange={campo('nombre')} onKeyDown={enter} disabled={guardando}
            />
            <input
              placeholder="Dirección (opcional)" aria-label="Dirección" maxLength={200}
              value={nuevo.direccion} onChange={campo('direccion')} onKeyDown={enter} disabled={guardando}
              style={{ gridColumn: 'span 2' }}
            />
            <input
              type="number" min="1" max="10000" placeholder="Cap." aria-label="Capacidad"
              value={nuevo.capacidad} onChange={campo('capacidad')} onKeyDown={enter} disabled={guardando}
            />
          </div>
          {errorNuevo && (
            <div className={s['error-panel']} role="alert">
              <span>{errorNuevo.mensaje}</span>
              {errorNuevo.existente?.activo && (
                <button type="button" className="btn btn-outline btn-sm" onClick={() => usarExistente(errorNuevo.existente)}>
                  Usar «{errorNuevo.existente.nombre}»
                </button>
              )}
            </div>
          )}
          <div className={s['panel-botones']}>
            <button type="button" className="btn btn-outline btn-sm" onClick={cerrarNuevo} disabled={guardando}>Cancelar</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={añadir} disabled={guardando}>
              {guardando ? 'Añadiendo…' : 'Añadir al catálogo'}
            </button>
          </div>
        </div>
      ) : (
        <div className={s.acciones}>
          <button type="button" className="btn btn-outline btn-sm" onClick={abrirNuevo} disabled={disabled}>+ Nuevo lugar</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setVerCatalogo(true)}>Ver catálogo completo</button>
        </div>
      )}

      {verCatalogo && (
        <ModalLugares
          lugares={catalogo}
          seleccionadoId={value}
          onUsar={l => onChange(String(l.id))}
          onCambio={alCambiarCatalogo}
          onClose={() => setVerCatalogo(false)}
        />
      )}
    </div>
  );
}
