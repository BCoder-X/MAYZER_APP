/**
 * pages/public/Landing.jsx
 * Responsabilidad : Página de inicio pública (ruta «/»). Presenta MAYZER y dirige al
 *                   login existente (/login) y al formulario público existente (/solicitud).
 * No consulta la API ni modifica ningún flujo existente.
 */
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.jsx';
import Icon from '../../components/common/Icon.jsx';
import { NOMBRE_APP, LEMA_APP, VERSION_APP } from '../../config/acercaDe.js';
import styles from './Landing.module.css';

const FUNCIONALIDADES = [
  { icon: 'send',      titulo: 'Solicitud en línea',
    texto: 'Empresas, grupos SENA y personas independientes solicitan un curso desde un formulario público, sin crear cuenta.' },
  { icon: 'clipboard', titulo: 'Solicitudes y aspirantes',
    texto: 'El equipo administrador revisa cada solicitud, valida a los aspirantes y los asigna a un grupo de formación.' },
  { icon: 'users',     titulo: 'Grupos y cursos',
    texto: 'Catálogo de cursos y grupos organizados por sede, con seguimiento de cupos y estado.' },
  { icon: 'teacher',   titulo: 'Instructores',
    texto: 'Gestión del equipo de instructores y de su carga de horas.' },
  { icon: 'calendar',  titulo: 'Calendario de clases',
    texto: 'Programación de clases con lugares por sede, visible para administradores e instructores.' },
  { icon: 'chart',     titulo: 'Reportes',
    texto: 'Estadísticas y exportación de información en PDF y Excel.' },
];

const PASOS = [
  { n: '1', titulo: 'Solicita',           texto: 'Completa el formulario público con los datos de la entidad y de los aspirantes.' },
  { n: '2', titulo: 'Revisión y asignación', texto: 'El administrador de la sede revisa la solicitud y asigna a los aspirantes.' },
  { n: '3', titulo: 'Programación y seguimiento', texto: 'Se programan las clases con un instructor y se hace seguimiento del grupo.' },
];

const BENEFICIOS = [
  { icon: 'building', titulo: 'Multisede',
    texto: 'Cada sede gestiona su propia información, con alcance limitado a su sede.' },
  { icon: 'shield',   titulo: 'Acceso por rol',
    texto: 'Administrador, instructor y supervisor ven únicamente lo que les corresponde.' },
  { icon: 'lock',     titulo: 'Datos protegidos',
    texto: 'Contraseñas con hash y datos sensibles cifrados en la base de datos.' },
  { icon: 'file-text', titulo: 'Información centralizada',
    texto: 'Solicitudes, grupos, instructores y calendario en un solo lugar.' },
];

export default function Landing() {
  const { usuario } = useAuth();

  return (
    <div className={styles.page}>
      <header className={styles.topbar}>
        <Link to="/" className={styles.brand} aria-label={`${NOMBRE_APP} — inicio`}>
          <span className={styles.logo}><img src="/ICON_MAYZER_128.png" alt="" /></span>
          <span className={styles.brandText}>
            <span className={styles.brandName}>{NOMBRE_APP}</span>
            <span className={styles.brandSub}>{LEMA_APP}</span>
          </span>
        </Link>
        {usuario && (
          <Link to="/inicio" className={styles.panelLink}>
            <Icon name="home" size={14} /> Ir a mi panel
          </Link>
        )}
      </header>

      <main>
        {/* ── Hero ─────────────────────────────────────────────── */}
        <section className={styles.hero} aria-labelledby="hero-titulo">
          <div className={styles.heroInner}>
            <span className={styles.eyebrow}>Plataforma de gestión de cursos</span>
            <h1 id="hero-titulo">
              Gestiona tus cursos de principio a fin, <span>en un solo lugar</span>
            </h1>
            <p className={styles.lead}>
              {NOMBRE_APP} reúne en una sola aplicación la solicitud de cursos, la revisión de
              aspirantes, la conformación de grupos, la asignación de instructores y la
              programación de clases, para varias sedes.
            </p>
            <div className={styles.ctas}>
              <Link to="/login" className="btn btn-primary btn-lg">
                <Icon name="log-in" size={15} /> Iniciar sesión
              </Link>
              <Link to="/solicitud" className="btn btn-outline btn-lg">
                <Icon name="file-text" size={15} /> Solicitar curso
              </Link>
            </div>
            <p className={styles.ctaHint}>
              ¿Necesitas un curso? No hace falta cuenta: usa «Solicitar curso».
            </p>
          </div>
        </section>

        {/* ── Funcionalidades ──────────────────────────────────── */}
        <section className={styles.section} aria-labelledby="func-titulo">
          <div className={styles.container}>
            <h2 id="func-titulo" className={styles.h2}>Qué puedes hacer con {NOMBRE_APP}</h2>
            <p className={styles.sectionLead}>
              Las herramientas que cubren el recorrido completo de un curso.
            </p>
            <ul className={styles.grid}>
              {FUNCIONALIDADES.map(f => (
                <li key={f.titulo} className={styles.card}>
                  <span className={styles.cardIcon}><Icon name={f.icon} size={20} /></span>
                  <h3>{f.titulo}</h3>
                  <p>{f.texto}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── Cómo funciona ────────────────────────────────────── */}
        <section className={`${styles.section} ${styles.sectionAlt}`} aria-labelledby="pasos-titulo">
          <div className={styles.container}>
            <h2 id="pasos-titulo" className={styles.h2}>Cómo funciona</h2>
            <ol className={styles.steps}>
              {PASOS.map(p => (
                <li key={p.n} className={styles.step}>
                  <span className={styles.stepN}>{p.n}</span>
                  <div>
                    <h3>{p.titulo}</h3>
                    <p>{p.texto}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Beneficios ───────────────────────────────────────── */}
        <section className={styles.section} aria-labelledby="ben-titulo">
          <div className={styles.container}>
            <h2 id="ben-titulo" className={styles.h2}>Beneficios</h2>
            <ul className={`${styles.grid} ${styles.grid4}`}>
              {BENEFICIOS.map(b => (
                <li key={b.titulo} className={styles.card}>
                  <span className={styles.cardIcon}><Icon name={b.icon} size={20} /></span>
                  <h3>{b.titulo}</h3>
                  <p>{b.texto}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── Llamado final ────────────────────────────────────── */}
        <section className={styles.cta} aria-labelledby="cta-titulo">
          <div className={styles.container}>
            <h2 id="cta-titulo">¿Listo para empezar?</h2>
            <p>Ingresa con tu usuario o envía tu solicitud de curso.</p>
            <div className={`${styles.ctas} ${styles.ctasCenter}`}>
              <Link to="/login" className="btn btn-primary btn-lg">
                <Icon name="log-in" size={15} /> Iniciar sesión
              </Link>
              <Link to="/solicitud" className="btn btn-outline btn-lg">
                <Icon name="file-text" size={15} /> Solicitar curso
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <span>{NOMBRE_APP} · {LEMA_APP}</span>
        <nav aria-label="Información legal y ayuda" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px' }}>
          <Link to="/ayuda">Ayuda y contacto</Link>
          <Link to="/ayuda#privacidad">Política de privacidad</Link>
          <Link to="/ayuda#condiciones">Condiciones de uso</Link>
        </nav>
        <span>Versión {VERSION_APP}</span>
      </footer>
    </div>
  );
}
