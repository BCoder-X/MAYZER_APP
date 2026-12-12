import PerfilBadge from '../common/PerfilBadge.jsx';
import { rolEtiqueta } from '../../utils/perfilCuenta.js';
import { useEffect, useRef, useState } from 'react';
import { SkeletonLineas } from '../common/Skeleton.jsx';
import Icon from '../common/Icon.jsx';
import { PerfilService } from '../../services';
import { useAuth } from '../../hooks/useAuth.jsx';
import { useToast } from '../../hooks/useToast.jsx';
import styles from './ModalPerfil.module.css';

const RE_NOMBRE = /^[a-zA-ZÁÉÍÓÚÑÜáéíóúñü\s]+$/;
const RE_EMAIL  = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const normNombre   = (v) => v.trim().replace(/\s+/g, ' ');
const normEmail    = (v) => v.trim().toLowerCase();
const normTelefono = (v) => {
  let t = v.trim().replace(/[\s\-().]/g, '');
  if (/^\+?57\d{10}$/.test(t)) t = t.replace(/^\+?57/, '');
  return t;
};

function mensajeApi(err, porDefecto) {
  if (!err.response) return 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
  return err.response.data?.error || porDefecto;
}

export default function ModalPerfil({ onClose }) {
  const { actualizarUsuario } = useAuth();
  const toast = useToast();

  const [tab, setTab]             = useState('datos');
  const [perfil, setPerfil]       = useState(null);
  const [cargando, setCargando]   = useState(true);
  const [errorCarga, setErrorCarga] = useState('');

  // Datos personales
  const [form, setForm]           = useState({ nombre_completo: '', email: '', telefono: '' });
  const [errores, setErrores]     = useState({});
  const [alertaDatos, setAlertaDatos] = useState(null);   // { tipo: 'error' | 'ok', texto }
  const [guardando, setGuardando] = useState(false);

  // Contraseña
  const [pass, setPass]           = useState({ actual: '', nueva: '', conf: '' });
  const [erroresPass, setErroresPass] = useState({});
  const [alertaPass, setAlertaPass]   = useState(null);
  const [verPass, setVerPass]     = useState(false);
  const [cambiando, setCambiando] = useState(false);

  const enviando   = useRef(false);   // evita envíos repetidos aunque se pulse varias veces
  const primerCampo = useRef(null);
  const ocupado    = guardando || cambiando;

  // Carga el perfil actual
  useEffect(() => {
    let vivo = true;
    PerfilService.obtener()
      .then(({ data }) => {
        if (!vivo) return;
        setPerfil(data);
        setForm({ nombre_completo: data.nombre_completo || '', email: data.email || '', telefono: data.telefono || '' });
      })
      .catch((err) => vivo && setErrorCarga(mensajeApi(err, 'No se pudo cargar tu perfil')))
      .finally(() => vivo && setCargando(false));
    return () => { vivo = false; };
  }, []);

  // Teclado: ESC cierra (si no se está guardando); el foco entra al primer campo
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !ocupado) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [ocupado, onClose]);
  useEffect(() => { primerCampo.current?.focus(); }, [cargando, tab]);

  const cambiosPendientes = perfil && (
    normNombre(form.nombre_completo) !== perfil.nombre_completo ||
    normEmail(form.email) !== perfil.email ||
    (perfil.telefono_editable && normTelefono(form.telefono) !== (perfil.telefono || ''))
  );

  function validarDatos() {
    const e = {};
    const nombre = normNombre(form.nombre_completo);
    if (nombre.length < 2 || nombre.length > 150) e.nombre_completo = 'El nombre debe tener entre 2 y 150 caracteres';
    else if (!RE_NOMBRE.test(nombre))             e.nombre_completo = 'El nombre solo debe contener letras y espacios';
    const email = normEmail(form.email);
    if (!email)                                   e.email = 'El correo es obligatorio';
    else if (email.length > 150 || !RE_EMAIL.test(email)) e.email = 'Ingresa un correo electrónico válido';
    if (perfil?.telefono_editable) {
      const tel = normTelefono(form.telefono);
      if (tel !== '' && tel !== (perfil.telefono || '') && !/^\d{10}$/.test(tel)) e.telefono = 'El teléfono debe tener 10 dígitos numéricos';
    }
    return e;
  }

  async function guardarDatos(ev) {
    ev.preventDefault();
    if (enviando.current || !cambiosPendientes) return;
    const e = validarDatos();
    setErrores(e); setAlertaDatos(null);
    if (Object.keys(e).length) return;

    enviando.current = true; setGuardando(true);
    try {
      const cuerpo = { nombre_completo: normNombre(form.nombre_completo), email: normEmail(form.email) };
      if (perfil.telefono_editable) cuerpo.telefono = normTelefono(form.telefono);
      const { data } = await PerfilService.actualizar(cuerpo);
      setPerfil(data.perfil);
      setForm({ nombre_completo: data.perfil.nombre_completo, email: data.perfil.email, telefono: data.perfil.telefono || '' });
      actualizarUsuario({ nombre: data.perfil.nombre_completo });
      setAlertaDatos({ tipo: 'ok', texto: data.mensaje });
      toast('Perfil actualizado', 'sena');
    } catch (err) {
      setErrores(err.response?.data?.errores || {});
      setAlertaDatos({ tipo: 'error', texto: mensajeApi(err, 'No se pudo guardar el perfil') });
    } finally {
      enviando.current = false; setGuardando(false);
    }
  }

  function validarPassword() {
    const e = {};
    const bytes = new TextEncoder().encode(pass.nueva).length;
    if (!pass.actual)                      e.actual = 'Ingresa tu contraseña actual';
    if (pass.nueva.length < 8)             e.nueva = 'Debe tener al menos 8 caracteres';
    else if (bytes > 72)                   e.nueva = 'Es demasiado larga (máximo 72 caracteres)';
    else if (pass.nueva !== pass.nueva.trim()) e.nueva = 'No puede empezar ni terminar con espacios';
    else if (!/[A-Za-zÁÉÍÓÚÑÜáéíóúñü]/.test(pass.nueva)) e.nueva = 'Debe incluir al menos una letra';
    else if (!/\d/.test(pass.nueva))       e.nueva = 'Debe incluir al menos un número';
    else if (pass.nueva === pass.actual)   e.nueva = 'Debe ser distinta de la actual';
    if (!pass.conf)                        e.conf = 'Confirma la contraseña nueva';
    else if (pass.conf !== pass.nueva)     e.conf = 'La confirmación no coincide';
    return e;
  }

  async function cambiarPassword(ev) {
    ev.preventDefault();
    if (enviando.current) return;
    const e = validarPassword();
    setErroresPass(e); setAlertaPass(null);
    if (Object.keys(e).length) return;

    enviando.current = true; setCambiando(true);
    try {
      const { data } = await PerfilService.cambiarPassword({
        contrasena_actual: pass.actual, contrasena_nueva: pass.nueva, confirmacion: pass.conf,
      });
      // El servidor revocó los refresh tokens anteriores y emitió una sesión nueva para este dispositivo.
      localStorage.setItem('accessToken', data.accessToken);
      setPass({ actual: '', nueva: '', conf: '' });
      setErroresPass({});
      setAlertaPass({ tipo: 'ok', texto: data.mensaje });
      toast('Contraseña actualizada', 'sena');
    } catch (err) {
      const mapa = err.response?.data?.errores || {};
      setErroresPass({ actual: mapa.contrasena_actual, nueva: mapa.contrasena_nueva, conf: mapa.confirmacion });
      setAlertaPass({ tipo: 'error', texto: mensajeApi(err, 'No se pudo cambiar la contraseña') });
    } finally {
      enviando.current = false; setCambiando(false);
    }
  }

  const campoError = (e, id) => e[id] && <div className={styles['error-campo']} id={`${id}-err`} role="alert">{e[id]}</div>;
  const inv = (e, id) => (e[id] ? { 'aria-invalid': true, 'aria-describedby': `${id}-err`, className: styles['input-invalido'] } : {});

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && !ocupado && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="perfil-titulo">
        <div className={styles['perfil-head']}>
          <div className={styles['perfil-avatar']} aria-hidden="true">
            {(perfil?.nombre_completo || '?').charAt(0).toUpperCase()}
          </div>
          <div className={styles['perfil-head-info']}>
            <div className={styles['perfil-nombre']} id="perfil-titulo">Mi perfil</div>
            <div className={styles['perfil-meta']}>
              {perfil ? `${rolEtiqueta(perfil)}${perfil.sede_nombre ? ' · ' + perfil.sede_nombre : perfil.compania_nombre ? ' · ' + perfil.compania_nombre : ' · Todas las sedes'}` : 'Ajustes de tu cuenta'}
            </div>
            {perfil?.tipo_cuenta && (
              <div className={styles['perfil-cuenta']}>
                <PerfilBadge tipo={perfil.tipo_cuenta} />
                {perfil.plan_nombre && <span className={styles['perfil-plan']}>Plan {perfil.plan_nombre}</span>}
              </div>
            )}
          </div>
        </div>

        {cargando && <SkeletonLineas n={5} etiqueta="Cargando tu perfil…" />}
        {!cargando && errorCarga && (
          <>
            <div className={`${styles.alerta} ${styles['alerta-error']}`} role="alert">{errorCarga}</div>
            <div className="modal-actions"><button className="btn btn-outline" onClick={onClose}>Cerrar</button></div>
          </>
        )}

        {!cargando && perfil && (
          <>
            <div className={styles.tabs} role="tablist" aria-label="Ajustes del perfil">
              {[['datos', 'Datos personales'], ['password', 'Contraseña']].map(([id, texto]) => (
                <button key={id} type="button" role="tab" aria-selected={tab === id} disabled={ocupado}
                  className={`${styles.tab} ${tab === id ? styles['tab-activa'] : ''}`} onClick={() => setTab(id)}>
                  {texto}
                </button>
              ))}
            </div>

            {tab === 'datos' && (
              <form onSubmit={guardarDatos} noValidate>
                {alertaDatos && (
                  <div className={`${styles.alerta} ${alertaDatos.tipo === 'ok' ? styles['alerta-ok'] : styles['alerta-error']}`} role={alertaDatos.tipo === 'ok' ? 'status' : 'alert'}>
                    {alertaDatos.texto}
                  </div>
                )}
                <div className={styles.campos}>
                  <div className="form-group">
                    <label htmlFor="perfil-nombre">Nombre completo</label>
                    <input id="perfil-nombre" ref={primerCampo} value={form.nombre_completo} autoComplete="name" maxLength={150}
                      disabled={guardando} onChange={(e) => setForm({ ...form, nombre_completo: e.target.value })} {...inv(errores, 'nombre_completo')} />
                    {campoError(errores, 'nombre_completo')}
                  </div>
                  <div className="form-group">
                    <label htmlFor="perfil-email">Correo electrónico</label>
                    <input id="perfil-email" type="email" value={form.email} autoComplete="email" maxLength={150} inputMode="email"
                      disabled={guardando} onChange={(e) => setForm({ ...form, email: e.target.value })} {...inv(errores, 'email')} />
                    {campoError(errores, 'email')}
                  </div>
                  {perfil.telefono_editable && (
                    <div className="form-group">
                      <label htmlFor="perfil-telefono">Teléfono</label>
                      <input id="perfil-telefono" type="tel" value={form.telefono} autoComplete="tel" inputMode="tel" maxLength={20}
                        disabled={guardando} onChange={(e) => setForm({ ...form, telefono: e.target.value })} {...inv(errores, 'telefono')} />
                      {campoError(errores, 'telefono')}
                      <div className={styles.ayuda}>10 dígitos, sin indicativo.</div>
                    </div>
                  )}
                  <div className="form-group">
                    <label>Usuario</label>
                    <div className={styles['campo-solo-lectura']}>{perfil.nombre_usuario}</div>
                    <div className={styles.ayuda}>El usuario, el rol y la sede los gestiona la administración y no se pueden cambiar aquí.</div>
                  </div>
                </div>
                <div className={`modal-actions ${styles['acciones-perfil']}`}>
                  <button type="button" className="btn btn-outline" onClick={onClose} disabled={guardando}>Cerrar</button>
                  <button type="submit" className="btn btn-sena" disabled={guardando || !cambiosPendientes}>
                    {guardando ? 'Guardando…' : 'Guardar cambios'}
                  </button>
                </div>
              </form>
            )}

            {tab === 'password' && (
              <form onSubmit={cambiarPassword} noValidate>
                {alertaPass && (
                  <div className={`${styles.alerta} ${alertaPass.tipo === 'ok' ? styles['alerta-ok'] : styles['alerta-error']}`} role={alertaPass.tipo === 'ok' ? 'status' : 'alert'}>
                    {alertaPass.texto}
                  </div>
                )}
                <div className={styles.campos}>
                  {[
                    ['actual', 'Contraseña actual', 'current-password', primerCampo],
                    ['nueva',  'Contraseña nueva',  'new-password',     null],
                    ['conf',   'Confirmar contraseña nueva', 'new-password', null],
                  ].map(([id, etiqueta, ac, ref]) => (
                    <div className="form-group" key={id}>
                      <label htmlFor={`pw-${id}`}>{etiqueta}</label>
                      <div className={styles['pass-wrap']}>
                        <input id={`pw-${id}`} ref={ref} type={verPass ? 'text' : 'password'} value={pass[id]} autoComplete={ac}
                          disabled={cambiando} onChange={(e) => setPass({ ...pass, [id]: e.target.value })} {...inv(erroresPass, id)} />
                        {id === 'actual' && (
                          <button type="button" className={styles['pass-toggle']} onClick={() => setVerPass(v => !v)}
                            aria-label={verPass ? 'Ocultar contraseñas' : 'Mostrar contraseñas'} aria-pressed={verPass}>
                            <Icon name="eye" size={16} />
                          </button>
                        )}
                      </div>
                      {campoError(erroresPass, id)}
                      {id === 'nueva' && <div className={styles.ayuda}>Mínimo 8 caracteres, con al menos una letra y un número.</div>}
                    </div>
                  ))}
                  <div className={styles.ayuda}>
                    Al cambiarla se cerrarán tus sesiones en otros dispositivos; en este seguirás conectado.
                  </div>
                </div>
                <div className={`modal-actions ${styles['acciones-perfil']}`}>
                  <button type="button" className="btn btn-outline" onClick={onClose} disabled={cambiando}>Cerrar</button>
                  <button type="submit" className="btn btn-sena" disabled={cambiando}>
                    {cambiando ? 'Actualizando…' : 'Cambiar contraseña'}
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
