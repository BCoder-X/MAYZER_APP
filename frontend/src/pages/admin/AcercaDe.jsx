/**
 * pages/admin/AcercaDe.jsx
 * Responsabilidad : Página «Acerca de» (ruta «/acerca-de», solo ADMIN). Información general,
 *                   tecnologías, versión, autoría, aspectos legales y canales de contacto.
 * Los datos institucionales salen de config/acercaDe.js; lo no confirmado se muestra como
 * «Pendiente de confirmar» (no se inventan contactos, nombres ni compromisos legales).
 */
import Icon from '../../components/common/Icon.jsx';
import {
  NOMBRE_APP, LEMA_APP, VERSION_APP, AUTORIA, CONTACTO, PENDIENTES,
} from '../../config/acercaDe.js';
import styles from './AcercaDe.module.css';

const SECCIONES = [
  { id: 'sobre',       label: 'Sobre MAYZER' },
  { id: 'funciones',   label: 'Funcionalidades' },
  { id: 'tecnologias', label: 'Tecnologías' },
  { id: 'ayuda',       label: 'Ayuda' },
  { id: 'version',     label: 'Versión y autoría' },
  { id: 'privacidad',  label: 'Privacidad y datos' },
  { id: 'condiciones', label: 'Condiciones de uso' },
  { id: 'derechos',    label: 'Derechos' },
  { id: 'contacto',    label: 'Contacto' },
  { id: 'pendientes',  label: 'Pendientes' },
];

const FUNCIONES = [
  'Formulario público de solicitud de cursos para empresas, grupos SENA y personas independientes.',
  'Revisión de solicitudes y aspirantes, con asignación a grupos de formación.',
  'Catálogo de cursos, grupos, instructores y lugares de clase por sede.',
  'Calendario de clases para administradores e instructores.',
  'Reportes y exportación en PDF y Excel.',
  'Tres roles con permisos distintos: administrador, instructor y supervisor.',
];

const TECNOLOGIAS = [
  { grupo: 'Interfaz',      items: ['React 19', 'Vite', 'React Router', 'Axios', 'Sonner'] },
  { grupo: 'Servidor',      items: ['Node.js 22', 'Express 5', 'PDFKit', 'Nodemailer'] },
  { grupo: 'Datos',         items: ['MySQL 8.4 (compatible con MariaDB 10.11)'] },
  { grupo: 'Seguridad',     items: ['JWT (HS256) con refresh token en cookie httpOnly', 'Contraseñas con bcrypt', 'Cifrado AES-256-GCM de datos sensibles'] },
  { grupo: 'Exportación',   items: ['xlsx-js-style (Excel)', 'PDFKit (PDF)'] },
];

function irA(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/** Muestra el valor o la marca «Pendiente de confirmar». */
function Dato({ valor }) {
  if (valor) return <span>{valor}</span>;
  return <span className={styles.pendiente}><Icon name="clock" size={11} /> Pendiente de confirmar</span>;
}

function Seccion({ id, icon, titulo, children }) {
  return (
    <section id={id} className={`card ${styles.seccion}`} aria-labelledby={`${id}-t`}>
      <div className="card-header">
        <h2 id={`${id}-t`} className={`card-title ${styles.h2}`}>
          <Icon name={icon} size={15} /> {titulo}
        </h2>
      </div>
      <div className={`card-body ${styles.cuerpo}`}>{children}</div>
    </section>
  );
}

export default function AcercaDe() {
  return (
    <div className={styles.wrap}>
      <div className="page-header">
        <div>
          <h1>Acerca de {NOMBRE_APP}</h1>
          <p>Información general, legal y de contacto</p>
        </div>
        <span className={styles.versionPill}>Versión {VERSION_APP}</span>
      </div>

      <nav className={styles.indice} aria-label="Secciones de esta página">
        {SECCIONES.map(s => (
          <button key={s.id} type="button" className={styles.chip} onClick={() => irA(s.id)}>
            {s.label}
          </button>
        ))}
      </nav>

      <div className={styles.aviso} role="note">
        <Icon name="alert-triangle" size={15} />
        <div>
          <strong>Textos legales en revisión.</strong> La información legal y de contacto de esta
          página es un texto base y no constituye una política definitiva. Los datos marcados como
          «Pendiente de confirmar» deben ser validados por el responsable de {NOMBRE_APP} antes de
          considerarse oficiales.
        </div>
      </div>

      <Seccion id="sobre" icon="info" titulo={`Sobre ${NOMBRE_APP}`}>
        <p>
          <strong>{NOMBRE_APP} — {LEMA_APP}</strong> es una aplicación web para gestionar el ciclo
          completo de los cursos: desde la solicitud pública hasta la programación de clases y los
          reportes, con operación por sedes.
        </p>
      </Seccion>

      <Seccion id="funciones" icon="check-circle" titulo="Funcionalidades principales">
        <ul className={styles.lista}>
          {FUNCIONES.map(f => <li key={f}>{f}</li>)}
        </ul>
      </Seccion>

      <Seccion id="tecnologias" icon="settings" titulo="Tecnologías utilizadas">
        <dl className={styles.tec}>
          {TECNOLOGIAS.map(t => (
            <div key={t.grupo} className={styles.tecFila}>
              <dt>{t.grupo}</dt>
              <dd>{t.items.join(' · ')}</dd>
            </div>
          ))}
        </dl>
      </Seccion>

      <Seccion id="ayuda" icon="info" titulo="Ayuda">
        <ul className={styles.lista}>
          <li><strong>Solicitar un curso:</strong> no necesitas cuenta; usa «Solicitar curso» en la página de inicio y completa el formulario.</li>
          <li><strong>Después de enviarla:</strong> el administrador de la sede revisa la solicitud y se comunica con la entidad solicitante.</li>
          <li><strong>Acceso al panel:</strong> requiere una cuenta asignada. Si no puedes entrar, pide apoyo al administrador de tu sede o a un supervisor.</li>
          <li><strong>Fallos técnicos o vulnerabilidades:</strong> repórtalos al desarrollador a través de su perfil de GitHub (ver sección Contacto).</li>
        </ul>
      </Seccion>

      <Seccion id="version" icon="award" titulo="Versión y autoría">
        <dl className={styles.datos}>
          <div><dt>Versión actual</dt><dd><strong>{VERSION_APP}</strong></dd></div>
          <div><dt>Desarrollador / equipo</dt><dd><Dato valor={AUTORIA.desarrollador} /></dd></div>
          <div><dt>Alias de GitHub</dt><dd><a href={AUTORIA.perfil} target="_blank" rel="noopener noreferrer">{AUTORIA.alias}</a></dd></div>
          <div><dt>Entidad titular</dt><dd><Dato valor={AUTORIA.entidad} /></dd></div>
          <div><dt>Año</dt><dd><Dato valor={AUTORIA.anio} /></dd></div>
          <div><dt>Licencia</dt><dd><Dato valor={AUTORIA.licencia} /></dd></div>
        </dl>
      </Seccion>

      <Seccion id="privacidad" icon="lock" titulo="Política de privacidad y tratamiento de datos personales">
        <p className={styles.borrador}>Texto base sujeto a validación. No es una política definitiva.</p>
        <h3>Datos que se recogen</h3>
        <p>
          A través del formulario público se recopilan datos de la entidad solicitante y de los
          aspirantes (por ejemplo nombre, documento, correo, teléfono y documentos adjuntos en PDF),
          y el sistema registra los datos de las cuentas de usuario necesarios para operar.
        </p>
        <h3>Finalidad</h3>
        <p>
          Según el aviso que acompaña al formulario público, los datos se usan con fines de gestión
          formativa, conforme a la Ley 1581 de 2012 (Habeas Data).
        </p>
        <h3>Medidas técnicas</h3>
        <ul className={styles.lista}>
          <li>Acceso restringido por rol y por sede, validado en el servidor.</li>
          <li>Contraseñas almacenadas con hash y datos sensibles cifrados en la base de datos.</li>
          <li>Sesiones con tokens de corta duración.</li>
        </ul>
        <h3>Por definir</h3>
        <dl className={styles.datos}>
          <div><dt>Responsable del tratamiento</dt><dd><Dato valor={CONTACTO.responsableDatos} /></dd></div>
          <div><dt>Plazo de conservación</dt><dd><Dato valor={null} /></dd></div>
          <div><dt>Transferencias a terceros</dt><dd><Dato valor={null} /></dd></div>
        </dl>
      </Seccion>

      <Seccion id="condiciones" icon="file-text" titulo="Condiciones de uso">
        <p className={styles.borrador}>Texto base sujeto a validación. No es un acuerdo definitivo.</p>
        <ul className={styles.lista}>
          <li>El acceso al panel requiere una cuenta asignada; las credenciales son personales e intransferibles.</li>
          <li>Cada usuario solo debe usar las funciones que corresponden a su rol y su sede.</li>
          <li>La información de solicitudes y aspirantes es confidencial y se usa únicamente para la gestión de los cursos.</li>
          <li>El formulario público debe diligenciarse con datos veraces.</li>
        </ul>
      </Seccion>

      <Seccion id="derechos" icon="shield" titulo="Derechos de los titulares de datos">
        <p className={styles.borrador}>Referencia general a la Ley 1581 de 2012; por validar.</p>
        <p>Como titular de datos personales puedes, en general:</p>
        <ul className={styles.lista}>
          <li>Conocer, actualizar y rectificar tus datos.</li>
          <li>Solicitar prueba de la autorización otorgada.</li>
          <li>Ser informado sobre el uso que se da a tus datos.</li>
          <li>Presentar quejas ante la autoridad competente (Superintendencia de Industria y Comercio).</li>
          <li>Revocar la autorización y solicitar la supresión de tus datos, cuando proceda.</li>
        </ul>
        <p>Los pasos y plazos para ejercer estos derechos en {NOMBRE_APP} están pendientes de confirmar.</p>
      </Seccion>

      <Seccion id="contacto" icon="send" titulo="Contacto: consultas, solicitudes, reclamos y quejas">
        <dl className={styles.datos}>
          <div><dt>Soporte técnico (desarrollador)</dt><dd><a href={CONTACTO.soporteTecnico} target="_blank" rel="noopener noreferrer">{CONTACTO.soporteTecnico}</a></dd></div>
          <div><dt>Correo</dt><dd><Dato valor={CONTACTO.correo} /></dd></div>
          <div><dt>Teléfono</dt><dd><Dato valor={CONTACTO.telefono} /></dd></div>
          <div><dt>Dirección</dt><dd><Dato valor={CONTACTO.direccion} /></dd></div>
          <div><dt>Horario de atención</dt><dd><Dato valor={CONTACTO.horario} /></dd></div>
          <div><dt>Tiempo de respuesta</dt><dd><Dato valor={CONTACTO.tiempoRespuesta} /></dd></div>
        </dl>
      </Seccion>

      <Seccion id="pendientes" icon="alert-circle" titulo="Información pendiente de confirmar">
        <ul className={styles.lista}>
          {PENDIENTES.map(p => <li key={p}>{p}</li>)}
        </ul>
      </Seccion>
    </div>
  );
}
