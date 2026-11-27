import { useState, useEffect, useCallback } from 'react';
import { SkeletonTabla } from '../../components/common/Skeleton.jsx';
import { RespaldoService } from '../../services';
import { useToast } from '../../hooks/useToast.jsx';
import Icon from '../../components/common/Icon.jsx';
import ResponsiveTable from '../../components/common/ResponsiveTable.jsx';
import { formatearFechaHora } from '../../utils/fecha.js';
import { formatearBytes, haceCuanto, ORIGEN_LABEL, mensajeErrorBlob } from '../../utils/respaldo.js';
import s from './Respaldos.module.css';

const SALUD = {
  ok:      { clase: 'alert-success', icono: 'check',  titulo: 'Tus datos están respaldados' },
  alerta:  { clase: 'alert-warn',    icono: 'info',   titulo: 'Atención: revisa los respaldos' },
  critico: { clase: 'alert-danger',  icono: 'shield', titulo: 'Acción requerida: no hay una copia confiable' },
};

function ModalDescarga({ respaldo, onClose }) {
  const [contrasena, setContrasena] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  async function descargar(e) {
    e.preventDefault();
    if (!contrasena) { setError('Escribe tu contraseña'); return; }
    setEnviando(true); setError('');
    try {
      const res = await RespaldoService.descargar(respaldo.id, contrasena);
      const sufijo = respaldo.cifrado ? '.tar.gz.enc' : '.tar.gz';
      const enlace = document.createElement('a');
      enlace.href = URL.createObjectURL(res.data);
      enlace.download = `mayzer_${respaldo.id}${sufijo}`;
      enlace.click();
      URL.revokeObjectURL(enlace.href);
      onClose();
    } catch (err) {
      setError(await mensajeErrorBlob(err, 'No se pudo descargar el respaldo'));
    } finally { setEnviando(false); }
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && !enviando && onClose()}>
      <form className="modal" onSubmit={descargar}>
        <div className="modal-title">Descargar respaldo</div>
        <p className={s.modalTexto}>
          Contiene datos personales y de salud de los aspirantes. Guárdalo en un lugar seguro, fuera del servidor.
          Por seguridad, confirma tu contraseña.
        </p>
        <div className="form-group">
          <label htmlFor="resp-pass">Tu contraseña</label>
          <input id="resp-pass" type="password" autoComplete="current-password" autoFocus
                 value={contrasena} onChange={e => setContrasena(e.target.value)} />
        </div>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={enviando}>Cancelar</button>
          <button type="submit" className="btn btn-sena" disabled={enviando}>{enviando ? 'Descargando…' : 'Descargar'}</button>
        </div>
      </form>
    </div>
  );
}

export default function Respaldos() {
  const toast = useToast();
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(false);
  const [solicitando, setSolicitando] = useState(false);
  const [aDescargar, setADescargar] = useState(null);

  const cargar = useCallback(async () => {
    try { setDatos(await RespaldoService.estado()); setError(false); } catch { setError(true); }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const trabajando = !!(datos?.servicio.ocupado || datos?.en_cola);
  // Mientras hay un respaldo en curso se consulta cada pocos segundos; en reposo, cada minuto.
  useEffect(() => {
    const t = setInterval(cargar, trabajando ? 4000 : 60000);
    return () => clearInterval(t);
  }, [cargar, trabajando]);

  async function respaldarAhora() {
    setSolicitando(true);
    try {
      await RespaldoService.solicitar();
      toast('Respaldo solicitado. Tarda unos segundos o minutos según el tamaño de los datos.', 'sena');
      await cargar();
    } catch (err) {
      toast(err.response?.data?.error || 'No se pudo solicitar el respaldo', 'danger');
    } finally { setSolicitando(false); }
  }

  if (!datos) {
    return error
      ? <div className="card"><div className="card-body"><div className="alert alert-danger" role="alert">
          No se pudo consultar el estado de los respaldos.{' '}
          <button className="btn btn-outline btn-sm" onClick={cargar}>Reintentar</button></div></div></div>
      : <div className="card"><SkeletonTabla filas={4} columnas={4} etiqueta="Cargando respaldos…" /></div>;
  }

  const { servicio, configuracion: cfg, salud, disco, respaldos } = datos;
  const meta = SALUD[salud.nivel] ?? SALUD.critico;
  const puedeSolicitar = servicio.activo && !trabajando && !solicitando;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Respaldos</h1>
          <p>Copias de seguridad de la base de datos y de los documentos subidos</p>
        </div>
        <button className="btn btn-sena" onClick={respaldarAhora} disabled={!puedeSolicitar}>
          <Icon name="database" size={15} />
          {trabajando ? 'Respaldo en curso…' : 'Respaldar ahora'}
        </button>
      </div>

      {error && <div className="alert alert-warn" role="alert" style={{ marginBottom: 16 }}>No se pudo actualizar el estado; se muestran los últimos datos.</div>}

      <div className={`alert ${meta.clase} ${s.salud}`} role="status">
        <Icon name={meta.icono} size={18} />
        <div>
          <div className={s.saludTitulo}>{meta.titulo}</div>
          {salud.ultimo_verificado && (
            <div>Último respaldo verificado: <strong>{haceCuanto(salud.ultimo_verificado.creado)}</strong> ({formatearFechaHora(salud.ultimo_verificado.creado)})</div>
          )}
          {servicio.ocupado && servicio.tarea && <div>En curso: {servicio.tarea}…</div>}
          {salud.mensajes.length > 0 && <ul className={s.mensajes}>{salud.mensajes.map(m => <li key={m}>{m}</li>)}</ul>}
        </div>
      </div>

      <div className={s.infoGrid}>
        <div className="card"><div className="card-body">
          <div className={s.infoLabel}>Servicio</div>
          <div className={s.infoValor}>{servicio.activo ? 'Activo' : 'Detenido'}</div>
          <div className={s.infoSub}>{servicio.activo ? 'Responde con normalidad' : 'No hay latido reciente'}</div>
        </div></div>
        <div className="card"><div className="card-body">
          <div className={s.infoLabel}>Programación</div>
          <div className={s.infoValor}>{cfg.hora ? `Diario ${cfg.hora}` : '—'}</div>
          <div className={s.infoSub}>{cfg.retencion_dias != null ? `Conserva ${cfg.retencion_dias} días (mín. ${cfg.minimo_conservar})` : ''}</div>
        </div></div>
        <div className="card"><div className="card-body">
          <div className={s.infoLabel}>Cifrado</div>
          <div className={s.infoValor}>{cfg.cifrado === true ? 'Activado' : cfg.cifrado === false ? 'Desactivado' : '—'}</div>
          <div className={s.infoSub}>{cfg.cifrado ? 'AES-256 con la frase BACKUP_PASSPHRASE' : 'Los archivos no están protegidos'}</div>
        </div></div>
        <div className="card"><div className="card-body">
          <div className={s.infoLabel}>Espacio libre</div>
          <div className={s.infoValor}>{disco ? formatearBytes(disco.libre_bytes) : '—'}</div>
          <div className={s.infoSub}>{disco ? `de ${formatearBytes(disco.total_bytes)}` : 'No disponible'}</div>
        </div></div>
      </div>

      <div className={`card ${s.cardTabla}`}>
        <div className="card-header"><div className="card-title"><Icon name="database" size={15} /> Historial de respaldos</div></div>
        {respaldos.length === 0 ? (
          <div className={s.vacio}>Todavía no hay respaldos.</div>
        ) : (
          <ResponsiveTable minWidth={760}>
            <table>
              <thead>
                <tr><th>Fecha</th><th>Origen</th><th>Tamaño</th><th>Contenido</th><th>Verificación</th><th aria-label="Acciones" /></tr>
              </thead>
              <tbody>
                {respaldos.map(r => (
                  <tr key={r.id}>
                    <td>{formatearFechaHora(r.creado)}</td>
                    <td>{ORIGEN_LABEL[r.origen] ?? r.origen ?? '—'}</td>
                    <td>{formatearBytes(r.tam_bytes)}</td>
                    <td>{r.estado === 'ok' ? `${r.tablas} tablas · ${r.filas} filas · ${r.documentos} documentos` : '—'}</td>
                    <td>
                      {r.estado !== 'ok' ? <span className="badge badge-danger" title={r.error || ''}>Falló</span>
                        : r.verificado ? <span className="badge badge-success" title={r.verificacion || ''}>Verificado</span>
                        : <span className="badge badge-warn" title={r.verificacion || ''}>Sin verificar</span>}
                    </td>
                    <td>
                      {r.descargable && (
                        <button className="btn btn-outline btn-sm" onClick={() => setADescargar(r)}>
                          <Icon name="download" size={13} /> Descargar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ResponsiveTable>
        )}
      </div>

      <div className={`card ${s.nota}`}><div className="card-body">
        <strong>Para que la copia sea realmente segura</strong>
        <ul>
          <li>Descarga un respaldo cada semana y guárdalo <strong>fuera del servidor</strong>: si el disco falla, los respaldos que están en él también se pierden.</li>
          <li>Guarda la frase <code>BACKUP_PASSPHRASE</code> y la <code>ENCRYPTION_KEY</code> en un gestor de contraseñas, aparte del servidor. Sin ellas los datos cifrados no se pueden leer.</li>
          <li>Restaurar es un procedimiento manual y deliberado: consulta <code>database/README.md</code> → «Restaurar un respaldo».</li>
        </ul>
      </div></div>

      {aDescargar && <ModalDescarga respaldo={aDescargar} onClose={() => setADescargar(null)} />}
    </div>
  );
}
