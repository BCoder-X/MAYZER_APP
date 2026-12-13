/**
 * pages/admin/ReportarProblema.jsx
 * Responsabilidad : Formulario de reporte de problemas para ADMINISTRADORES e INSTRUCTORES (antes estaba en la
 *                   ventana pública de compra). La persona solo elige el tipo y escribe una nota; el servidor
 *                   completa sus datos (nombre, correo, rol, cuenta, compañía, plan, versión) desde su perfil.
 *                   Aquí se muestran esos datos solo a modo informativo, y la lista de sus reportes anteriores.
 */
import { useCallback, useEffect, useState } from 'react';
import { PerfilService, ReporteProblemaService } from '../../services';
import { SkeletonLineas } from '../../components/common/Skeleton.jsx';
import PerfilBadge from '../../components/common/PerfilBadge.jsx';
import Select from '../../components/common/Select.jsx';
import { useToast } from '../../hooks/useToast.jsx';
import { rolEtiqueta, contextoCuenta } from '../../utils/perfilCuenta.js';
import { formatearFechaHora } from '../../utils/fecha.js';
import { TIPOS_REPORTE, ETIQUETAS_REPORTE, NOTA_MIN, NOTA_MAX } from '../../utils/contacto.js';
import s from './ReportarProblema.module.css';

const ESTADOS = { NUEVA: 'Recibido', EN_GESTION: 'En gestión', CERRADA: 'Cerrado' };
const COLOR = { NUEVA: 'warn', EN_GESTION: 'info', CERRADA: 'success' };

export default function ReportarProblema() {
  const [perfil, setPerfil] = useState(null);
  const [tipo, setTipo] = useState('');
  const [nota, setNota] = useState('');
  const [errores, setErrores] = useState({});
  const [enviando, setEnviando] = useState(false);
  const [mios, setMios] = useState(null);
  const [errorLista, setErrorLista] = useState('');
  const toast = useToast();

  const cargarMios = useCallback(async () => {
    setErrorLista('');
    try { const { data } = await ReporteProblemaService.mios(); setMios(Array.isArray(data) ? data : []); }
    catch { setErrorLista('No se pudieron cargar tus reportes'); setMios([]); }
  }, []);
  useEffect(() => {
    let vivo = true;
    PerfilService.obtener().then(({ data }) => { if (vivo) setPerfil(data); }).catch(() => {});
    cargarMios();
    return () => { vivo = false; };
  }, [cargarMios]);

  async function enviar(e) {
    e.preventDefault();
    const err = {};
    if (!tipo) err.tipo = 'Selecciona el tipo de reporte';
    if (nota.trim().length < NOTA_MIN) err.nota = `Cuéntanos un poco más (mínimo ${NOTA_MIN} caracteres)`;
    setErrores(err);
    if (Object.keys(err).length) { document.getElementById(err.tipo ? 'rp-tipo' : 'rp-nota')?.focus(); return; }
    setEnviando(true);
    try {
      const { data } = await ReporteProblemaService.crear(tipo, nota.trim());
      toast(data.mensaje || 'Reporte registrado', 'sena');
      setTipo(''); setNota(''); setErrores({});
      cargarMios();
    } catch (e2) {
      const r = e2.response?.data;
      if (r?.errores) setErrores(r.errores);
      toast(r?.error || 'No se pudo registrar el reporte', 'danger');
    } finally { setEnviando(false); }
  }

  const filas = perfil ? [
    { clave: 'Nombre', valor: perfil.nombre_completo },
    { clave: 'Correo', valor: perfil.email },
    { clave: 'Rol', valor: rolEtiqueta(perfil) },
    ...contextoCuenta(perfil),
  ] : [];

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h2>Reportar un problema</h2>
          <p className="text-muted">Cuéntanos qué ocurrió. Solo necesitas elegir el tipo y escribir una nota.</p>
        </div>
      </div>

      <div className={s.layout}>
        <form className="card" onSubmit={enviar} noValidate aria-label="Reportar un problema">
          <div className={s.cuerpo}>
            <div className="form-group">
              <label htmlFor="rp-tipo">Tipo de reporte</label>
              <Select id="rp-tipo" value={tipo} onChange={e => setTipo(e.target.value)} aria-invalid={errores.tipo ? 'true' : undefined}>
                <option value="">Selecciona un tipo</option>
                {TIPOS_REPORTE.map(t => <option key={t.valor} value={t.valor}>{t.etiqueta}</option>)}
              </Select>
              {errores.tipo && <div className={s.error} role="alert">{errores.tipo}</div>}
            </div>
            <div className="form-group">
              <label htmlFor="rp-nota">Nota</label>
              <textarea id="rp-nota" rows={7} maxLength={NOTA_MAX} value={nota} onChange={e => setNota(e.target.value)}
                placeholder="¿Qué estabas haciendo? ¿Qué esperabas que pasara y qué pasó? Si hubo un mensaje de error, escríbelo."
                aria-invalid={errores.nota ? 'true' : undefined} />
              <div className={s.contador}>{nota.length}/{NOTA_MAX}</div>
              {errores.nota && <div className={s.error} role="alert">{errores.nota}</div>}
            </div>
            <div className="modal-actions" style={{ justifyContent: 'flex-start' }}>
              <button type="submit" className="btn btn-sena" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar reporte'}</button>
            </div>
          </div>
        </form>

        <aside className={`card ${s.resumen}`} aria-label="Datos con los que se envía el reporte">
          <h3 className={s.tituloLado}>Se enviará con tus datos</h3>
          <p className="text-muted">El sistema los completa automáticamente desde tu perfil; no tienes que escribirlos.</p>
          {!perfil ? <SkeletonLineas n={5} etiqueta="Cargando tu perfil…" /> : (
            <dl className={s.datos}>
              {filas.map(f => <div key={f.clave}><dt>{f.clave}</dt><dd>{f.valor}</dd></div>)}
              {perfil.tipo_cuenta && <div><dt>Tipo de cuenta</dt><dd><PerfilBadge tipo={perfil.tipo_cuenta} compacto /></dd></div>}
            </dl>
          )}
        </aside>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <div className={s.cuerpo}>
          <h3 className={s.tituloLado}>Mis reportes</h3>
          {errorLista && <div className="alert alert-danger">{errorLista}</div>}
          {mios === null ? <SkeletonLineas n={3} etiqueta="Cargando…" />
            : mios.length === 0 ? <p className="text-muted">Aún no has enviado reportes.</p>
            : mios.map(r => (
              <article key={r.id} className={s.item}>
                <header>
                  <strong>{ETIQUETAS_REPORTE[r.tipo] || r.tipo}</strong>
                  <span className="text-muted"> · {formatearFechaHora(r.created_at)}</span>
                  <span className={`badge badge-${COLOR[r.estado]} ${s.estado}`}>{ESTADOS[r.estado]}</span>
                </header>
                <p>{r.nota}</p>
              </article>
            ))}
        </div>
      </div>
    </div>
  );
}
