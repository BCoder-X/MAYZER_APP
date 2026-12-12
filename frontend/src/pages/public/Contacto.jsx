/**
 * pages/public/Contacto.jsx
 * Responsabilidad : Página de contacto (ruta «/contacto») con DOS canales separados:
 *                   · Comercial: comprar MAYZER (información, cotización, contratación, demostración).
 *                   · Soporte técnico: reportar un problema.
 *                   Cada formulario valida en el cliente y en el servidor. La solicitud queda registrada
 *                   en el sistema (la atiende el equipo desde su bandeja); el mensaje de éxito solo
 *                   confirma ese registro, no promete envío de correo.
 * Admite enlaces: /contacto?tipo=comercial|soporte&motivo=…&categoria=…&plan=…
 */
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ContactoPublicoService } from '../../services';
import Icon from '../../components/common/Icon.jsx';
import { MOTIVOS_COMERCIAL, CATEGORIAS_SOPORTE } from '../../utils/contacto.js';
import { NOMBRE_APP } from '../../config/acercaDe.js';
import styles from '../../components/public/Publico.module.css';

const RE_NOMBRE = /^[a-zA-ZÁÉÍÓÚÑÜáéíóúñü][a-zA-ZÁÉÍÓÚÑÜáéíóúñü\s.'-]*$/;
const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RE_TEL = /^[0-9+()\-\s]{7,20}$/;
const PLAN_A_CUENTAS = { PROFESIONAL: 1, INSTITUCIONAL: 1, EMPRESARIAL: 5, EMPRESARIAL_PLUS: 10, CORPORATIVO: 20 };

function Campo({ id, etiqueta, error, ayuda, ancho = false, children }) {
  return (
    <div className={`${styles.campo} ${ancho ? styles.ancho : ''}`}>
      <label htmlFor={id}>{etiqueta}</label>
      {children}
      {ayuda && !error && <p id={`${id}-ayuda`} className={styles.ayudaCampo}>{ayuda}</p>}
      {error && <p id={`${id}-error`} className={styles.error} role="alert">{error}</p>}
    </div>
  );
}
const attrs = (id, error, ayuda) => ({
  id, 'aria-invalid': error ? 'true' : undefined,
  'aria-describedby': error ? `${id}-error` : ayuda ? `${id}-ayuda` : undefined,
});

function Exito({ mensaje, onOtra }) {
  return (
    <div className={styles.exito} role="status">
      <span className={styles.exitoIcono}><Icon name="check" size={26} /></span>
      <h3>Solicitud registrada</h3>
      <p>{mensaje}</p>
      <button type="button" className={`${styles.btn} ${styles.btnContorno}`} onClick={onOtra}>Enviar otra solicitud</button>
    </div>
  );
}

/** Envío común: valida, llama al servicio y traduce los errores del servidor a mensajes por campo. */
function useEnvio(validar, enviar) {
  const [errores, setErrores] = useState({});
  const [general, setGeneral] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [exito, setExito] = useState('');

  async function onSubmit(e, valores) {
    e.preventDefault();
    setGeneral('');
    const err = validar(valores);
    setErrores(err);
    if (Object.keys(err).length) {
      document.getElementById(Object.keys(err)[0])?.focus();
      return;
    }
    setEnviando(true);
    try {
      const { data } = await enviar(valores);
      setExito(data.mensaje);
    } catch (e2) {
      const r = e2.response;
      if (r?.status === 400 && r.data?.errores) {
        setErrores(r.data.errores);
        setGeneral(r.data.error || 'Revisa los campos marcados');
      } else if (r?.status === 429) {
        setGeneral('Has enviado muchas solicitudes. Intenta de nuevo en una hora.');
      } else {
        setGeneral(r?.data?.error || 'No pudimos registrar tu solicitud. Revisa tu conexión e intenta de nuevo.');
      }
    } finally { setEnviando(false); }
  }
  return { errores, general, enviando, exito, onSubmit, reiniciar: () => { setExito(''); setErrores({}); setGeneral(''); } };
}

function validarComun(v) {
  const e = {};
  const nombre = v.nombre.trim();
  if (nombre.length < 2) e.nombre = 'Ingresa tu nombre';
  else if (!RE_NOMBRE.test(nombre)) e.nombre = 'El nombre solo debe contener letras';
  if (!v.email.trim()) e.email = 'El correo es obligatorio';
  else if (!RE_EMAIL.test(v.email.trim())) e.email = 'Ingresa un correo electrónico válido';
  if (!v.tipo_cliente) e.tipo_cliente = 'Selecciona el tipo de cliente';
  if (v.mensaje.trim().length < 10) e.mensaje = 'Cuéntanos un poco más (mínimo 10 caracteres)';
  else if (v.mensaje.length > 2000) e.mensaje = 'Máximo 2000 caracteres';
  return e;
}

function FormComercial({ inicial }) {
  const [v, setV] = useState({
    nombre: '', organizacion: '', email: '', telefono: '', tipo_cliente: inicial.tipo_cliente,
    cuentas: inicial.cuentas, motivo: inicial.motivo, mensaje: '',
  });
  const set = (k) => (e) => setV(p => ({ ...p, [k]: e.target.value }));
  const validar = (x) => {
    const e = validarComun(x);
    if (x.tipo_cliente === 'EMPRESARIAL' && !x.organizacion.trim()) e.organizacion = 'Indica la empresa o institución';
    if (!x.telefono.trim()) e.telefono = 'El teléfono es obligatorio';
    else if (!RE_TEL.test(x.telefono.trim())) e.telefono = 'Teléfono inválido (7 a 20 dígitos)';
    const c = Number(x.cuentas);
    if (x.tipo_cliente === 'EMPRESARIAL' && (!Number.isInteger(c) || c < 1 || c > 1000)) e.cuentas = 'Indica cuántas cuentas necesitas (1 a 1000)';
    if (!x.motivo) e.motivo = 'Selecciona el motivo de contacto';
    return e;
  };
  const envio = useEnvio(validar, (x) => ContactoPublicoService.comercial({
    nombre: x.nombre.trim(), organizacion: x.organizacion.trim(), email: x.email.trim(), telefono: x.telefono.trim(),
    tipo_cliente: x.tipo_cliente, cuentas: x.tipo_cliente === 'PROFESIONAL' ? 1 : Number(x.cuentas), motivo: x.motivo, mensaje: x.mensaje.trim(),
  }));
  const { errores: er } = envio;
  const emp = v.tipo_cliente === 'EMPRESARIAL';

  if (envio.exito) return <Exito mensaje={envio.exito} onOtra={() => { envio.reiniciar(); setV(p => ({ ...p, mensaje: '' })); }} />;
  return (
    <form onSubmit={(e) => envio.onSubmit(e, v)} noValidate aria-label="Contacto comercial">
      {envio.general && <div className={styles.alertaForm} role="alert">{envio.general}</div>}
      <div className={styles.filaCampos}>
        <Campo id="nombre" etiqueta="Nombre" error={er.nombre}><input {...attrs('nombre', er.nombre)} value={v.nombre} onChange={set('nombre')} autoComplete="name" maxLength={150} /></Campo>
        <Campo id="email" etiqueta="Correo electrónico" error={er.email}><input {...attrs('email', er.email)} type="email" value={v.email} onChange={set('email')} autoComplete="email" maxLength={150} /></Campo>
        <Campo id="tipo_cliente" etiqueta="Tipo de cliente" error={er.tipo_cliente}>
          <select {...attrs('tipo_cliente', er.tipo_cliente)} value={v.tipo_cliente} onChange={set('tipo_cliente')}>
            <option value="EMPRESARIAL">Empresarial (empresa o institución)</option>
            <option value="PROFESIONAL">Profesional (independiente)</option>
          </select>
        </Campo>
        <Campo id="telefono" etiqueta="Teléfono" error={er.telefono}><input {...attrs('telefono', er.telefono)} type="tel" value={v.telefono} onChange={set('telefono')} autoComplete="tel" /></Campo>
        <Campo id="organizacion" etiqueta={emp ? 'Empresa o institución' : 'Empresa o institución (opcional)'} error={er.organizacion}>
          <input {...attrs('organizacion', er.organizacion)} value={v.organizacion} onChange={set('organizacion')} autoComplete="organization" maxLength={150} />
        </Campo>
        {emp ? (
          <Campo id="cuentas" etiqueta="Cantidad de cuentas que necesita" error={er.cuentas} ayuda="Cada cuenta institucional es un espacio independiente (por ejemplo, una sede).">
            <input {...attrs('cuentas', er.cuentas, true)} type="number" min="1" max="1000" inputMode="numeric" value={v.cuentas} onChange={set('cuentas')} />
          </Campo>
        ) : (
          <Campo id="cuentas" etiqueta="Cantidad de cuentas" ayuda="El plan Profesional incluye una cuenta individual.">
            <input {...attrs('cuentas', null, true)} value="1" disabled readOnly />
          </Campo>
        )}
        <Campo id="motivo" etiqueta="Motivo de contacto" error={er.motivo} ancho>
          <select {...attrs('motivo', er.motivo)} value={v.motivo} onChange={set('motivo')}>
            <option value="">Selecciona un motivo</option>
            {MOTIVOS_COMERCIAL.map(m => <option key={m.valor} value={m.valor}>{m.etiqueta}</option>)}
          </select>
        </Campo>
        <Campo id="mensaje" etiqueta="Mensaje" error={er.mensaje} ancho>
          <textarea {...attrs('mensaje', er.mensaje)} value={v.mensaje} onChange={set('mensaje')} maxLength={2000} />
          <div className={styles.contador}>{v.mensaje.length}/2000</div>
        </Campo>
      </div>
      <div className={styles.formPie}>
        <small>Usaremos tus datos solo para responder esta solicitud. Consulta la <Link to="/ayuda#privacidad">política de privacidad</Link>.</small>
        <button type="submit" className={`${styles.btn} ${styles.btnPrimario}`} disabled={envio.enviando}>{envio.enviando ? 'Enviando…' : 'Enviar solicitud'}</button>
      </div>
    </form>
  );
}

function FormSoporte({ inicial }) {
  const [v, setV] = useState({ nombre: '', email: '', tipo_cliente: '', categoria: inicial.categoria, mensaje: '', informacion_adicional: '' });
  const set = (k) => (e) => setV(p => ({ ...p, [k]: e.target.value }));
  const validar = (x) => {
    const e = validarComun(x);
    if (!x.categoria) e.categoria = 'Selecciona la categoría del problema';
    if (x.informacion_adicional.length > 1000) e.informacion_adicional = 'Máximo 1000 caracteres';
    return e;
  };
  const envio = useEnvio(validar, (x) => ContactoPublicoService.soporte({
    nombre: x.nombre.trim(), email: x.email.trim(), tipo_cliente: x.tipo_cliente, categoria: x.categoria,
    mensaje: x.mensaje.trim(), informacion_adicional: x.informacion_adicional.trim(),
  }));
  const { errores: er } = envio;

  if (envio.exito) return <Exito mensaje={envio.exito} onOtra={() => { envio.reiniciar(); setV(p => ({ ...p, mensaje: '', informacion_adicional: '' })); }} />;
  return (
    <form onSubmit={(e) => envio.onSubmit(e, v)} noValidate aria-label="Soporte técnico">
      {envio.general && <div className={styles.alertaForm} role="alert">{envio.general}</div>}
      <div className={styles.filaCampos}>
        <Campo id="nombre" etiqueta="Nombre" error={er.nombre}><input {...attrs('nombre', er.nombre)} value={v.nombre} onChange={set('nombre')} autoComplete="name" maxLength={150} /></Campo>
        <Campo id="email" etiqueta="Correo" error={er.email}><input {...attrs('email', er.email)} type="email" value={v.email} onChange={set('email')} autoComplete="email" maxLength={150} /></Campo>
        <Campo id="tipo_cliente" etiqueta="Tipo de cuenta" error={er.tipo_cliente}>
          <select {...attrs('tipo_cliente', er.tipo_cliente)} value={v.tipo_cliente} onChange={set('tipo_cliente')}>
            <option value="">Selecciona</option>
            <option value="PROFESIONAL">Profesional</option>
            <option value="EMPRESARIAL">Empresarial</option>
          </select>
        </Campo>
        <Campo id="categoria" etiqueta="Categoría del problema" error={er.categoria}>
          <select {...attrs('categoria', er.categoria)} value={v.categoria} onChange={set('categoria')}>
            <option value="">Selecciona una categoría</option>
            {CATEGORIAS_SOPORTE.map(c => <option key={c.valor} value={c.valor}>{c.etiqueta}</option>)}
          </select>
        </Campo>
        <Campo id="mensaje" etiqueta="Descripción del problema" error={er.mensaje} ancho>
          <textarea {...attrs('mensaje', er.mensaje)} value={v.mensaje} onChange={set('mensaje')} maxLength={2000} />
          <div className={styles.contador}>{v.mensaje.length}/2000</div>
        </Campo>
        <Campo id="informacion_adicional" etiqueta="Información adicional para identificar el incidente (opcional)" error={er.informacion_adicional}
          ayuda="Por ejemplo: tu usuario, la compañía o cuenta, la pantalla donde ocurrió, la fecha y hora y el navegador. No escribas contraseñas." ancho>
          <textarea {...attrs('informacion_adicional', er.informacion_adicional, true)} style={{ minHeight: 90 }} value={v.informacion_adicional} onChange={set('informacion_adicional')} maxLength={1000} />
        </Campo>
      </div>
      <div className={styles.formPie}>
        <small>Para consultas de compra o cotización usa el canal comercial.</small>
        <button type="submit" className={`${styles.btn} ${styles.btnPrimario}`} disabled={envio.enviando}>{envio.enviando ? 'Enviando…' : 'Reportar problema'}</button>
      </div>
    </form>
  );
}

export default function Contacto() {
  const [params, setParams] = useSearchParams();
  const tipo = params.get('tipo') === 'soporte' ? 'soporte' : 'comercial';
  useEffect(() => { document.title = `Contacto · ${NOMBRE_APP}`; }, []);

  // Valores iniciales desde el enlace (planes, footer). Solo se aceptan valores conocidos.
  const inicial = useMemo(() => {
    const plan = params.get('plan');
    const motivo = params.get('motivo');
    const categoria = params.get('categoria');
    return {
      tipo_cliente: plan === 'PROFESIONAL' ? 'PROFESIONAL' : 'EMPRESARIAL',
      cuentas: plan && PLAN_A_CUENTAS[plan] ? String(PLAN_A_CUENTAS[plan]) : '1',
      motivo: MOTIVOS_COMERCIAL.some(m => m.valor === motivo) ? motivo : '',
      categoria: CATEGORIAS_SOPORTE.some(c => c.valor === categoria) ? categoria : '',
    };
  }, [params]);

  const elegir = (t) => setParams(prev => { const n = new URLSearchParams(prev); n.set('tipo', t); return n; }, { replace: true });

  return (
    <>
      <div className={`${styles.cabPagina}`}>
        <div className={`${styles.contenedor} ${styles.estrecho}`}>
          <span className={styles.sobretitulo}>Contacto</span>
          <h1 className={styles.h2} style={{ fontSize: 'clamp(30px,4.4vw,46px)' }}>¿En qué podemos ayudarte?</h1>
          <p className={styles.lead}>Elige el canal que corresponde: las consultas de compra y los reportes técnicos los atienden equipos distintos.</p>
        </div>
      </div>
      <section id="formulario" className={styles.seccion} style={{ paddingTop: 8 }} aria-label="Formularios de contacto">
        <div className={`${styles.contenedor} ${styles.estrecho}`}>
          <div className={styles.opciones}>
            <button type="button" className={styles.opcion} aria-pressed={tipo === 'comercial'} onClick={() => elegir('comercial')}>
              <b><Icon name="send" size={17} /> Comprar {NOMBRE_APP}</b>
              <span>Información, cotizaciones empresariales, contratación de cuentas o una demostración.</span>
            </button>
            <button type="button" className={styles.opcion} aria-pressed={tipo === 'soporte'} onClick={() => elegir('soporte')}>
              <b><Icon name="help" size={17} /> Reportar un problema</b>
              <span>Problemas de acceso, errores de funcionamiento, incidentes técnicos o consultas de soporte.</span>
            </button>
          </div>
          <div className={styles.formCard}>
            {tipo === 'comercial' ? <FormComercial key="c" inicial={inicial} /> : <FormSoporte key="s" inicial={inicial} />}
          </div>
        </div>
      </section>
    </>
  );
}
