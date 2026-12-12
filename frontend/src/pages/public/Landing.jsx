/**
 * pages/public/Landing.jsx
 * Responsabilidad : Página de bienvenida comercial (ruta «/»). Presenta MAYZER, sus funcionalidades
 *                   REALES, ventajas y planes (leídos del backend), y dirige a planes, contacto comercial,
 *                   login y al formulario público existente (/solicitud). No anuncia nada que no exista.
 */
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../components/common/Icon.jsx';
import Planes from '../../components/public/Planes.jsx';
import { NOMBRE_APP, LEMA_APP } from '../../config/acercaDe.js';
import styles from '../../components/public/Publico.module.css';

const FUNCIONES = [
  { icon: 'book',      titulo: 'Gestión de cursos',
    texto: 'Catálogo de cursos por cuenta, con intensidad horaria y estado, y grupos con seguimiento de cupos.' },
  { icon: 'teacher',   titulo: 'Gestión de instructores',
    texto: 'Alta y seguimiento del equipo de instructores y de su carga de horas.' },
  { icon: 'users',     titulo: 'Estudiantes y aspirantes',
    texto: 'Revisión de aspirantes, aprobación, asignación a grupos e inscripciones, con datos sensibles cifrados.' },
  { icon: 'clipboard', titulo: 'Solicitudes de formación',
    texto: 'Empresas y personas solicitan un curso desde un formulario público, sin crear cuenta, y la cuenta lo gestiona.' },
  { icon: 'building',  titulo: 'Administración institucional',
    texto: 'Cada sede es una cuenta independiente con su propio administrador, sus lugares y su calendario de clases.' },
  { icon: 'shield',    titulo: 'Roles y permisos',
    texto: 'Gerente empresarial, administrador, instructor y supervisor: cada uno ve y hace solo lo que le corresponde.' },
  { icon: 'chart',     titulo: 'Reportes y estadísticas',
    texto: 'Indicadores por cuenta y exportación de información en PDF y Excel.' },
  { icon: 'eye',       titulo: 'Supervisión empresarial',
    texto: 'El gerente de una compañía consulta todas sus cuentas institucionales en una vista consolidada de solo lectura.' },
];

const VENTAJAS = [
  { icon: 'database',   titulo: 'Información centralizada', texto: 'Cursos, instructores, aspirantes y solicitudes en un solo lugar, en vez de hojas de cálculo y correos dispersos.' },
  { icon: 'clipboard', titulo: 'Procesos organizados', texto: 'Un flujo claro desde la solicitud hasta la programación y el seguimiento del grupo.' },
  { icon: 'building', titulo: 'Varias cuentas, una compañía', texto: 'Una organización puede contratar varias cuentas institucionales y administrarlas bajo una misma compañía.' },
  { icon: 'shield',   titulo: 'Control de acceso por roles', texto: 'Los permisos se aplican en el servidor, no solo en la pantalla.' },
  { icon: 'lock',     titulo: 'Independencia entre instituciones', texto: 'Los datos de una cuenta no se mezclan con los de otra, y no hay acceso entre compañías.' },
  { icon: 'eye',      titulo: 'Supervisión sin interferir', texto: 'La gerencia ve el estado de cada cuenta sin modificar la operación interna de las sedes.' },
];

export default function Landing() {
  useEffect(() => {
    document.title = `${NOMBRE_APP} – ${LEMA_APP}`;
  }, []);

  return (
    <>
      <section className={styles.hero} aria-labelledby="hero-titulo">
        <div className={styles.heroGrid}>
          <div>
            <span className={styles.eslogan}><i aria-hidden="true" />{LEMA_APP}</span>
            <h1 id="hero-titulo" className={styles.heroTitulo}>Toda la formación de tu organización, <em>en una sola plataforma</em></h1>
            <p className={styles.heroTexto}>
              {NOMBRE_APP} centraliza cursos, instructores, aspirantes y procesos administrativos. Para profesionales independientes y para empresas e instituciones con varias sedes.
            </p>
            <div className={styles.heroAcciones}>
              <a href="#plataforma" className={`${styles.btn} ${styles.btnPrimario}`}>Conocer la plataforma <Icon name="chevron-right" size={16} /></a>
              <a href="#planes" className={`${styles.btn} ${styles.btnContorno}`}>Ver planes y precios</a>
            </div>
            <p className={styles.heroNota}>¿Buscas un curso? <Link to="/solicitud">Solicítalo aquí</Link> · ¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link></p>
          </div>

          <figure className={styles.modelo} aria-label="Cómo se organiza una compañía en MAYZER" style={{ margin: 0 }}>
            <div className={styles.modeloCab}>
              <div className={styles.modeloEmpresa}>
                <span className={styles.modeloIcono}><Icon name="building" size={18} /></span>
                <div><div className={styles.modeloEtiqueta}>Compañía</div>Tu organización</div>
              </div>
              <span className={styles.modeloGerente}>Gerente · vista de solo lectura</span>
            </div>
            <div className={styles.modeloCuentas}>
              {['Cuenta institucional A', 'Cuenta institucional B', 'Cuenta institucional C'].map(n => (
                <div key={n} className={styles.cuenta}>
                  <strong>{n}</strong>
                  <span>Administrador propio</span>
                  <div className={styles.cuentaEtiquetas}>
                    <span className={styles.chip}>Cursos</span><span className={styles.chip}>Instructores</span><span className={styles.chip}>Aspirantes</span>
                  </div>
                </div>
              ))}
            </div>
            <figcaption className={styles.modeloPie}>Cada cuenta se administra de forma independiente; la gerencia las consulta todas sin mezclar su información.</figcaption>
          </figure>
        </div>
      </section>

      <section id="plataforma" className={`${styles.seccion}`} aria-labelledby="que-es">
        <div className={`${styles.contenedor} ${styles.dosCol}`}>
          <div>
            <span className={styles.sobretitulo}>¿Qué es {NOMBRE_APP}?</span>
            <h2 id="que-es" className={styles.h2}>Menos trabajo administrativo, más tiempo para formar</h2>
          </div>
          <div className={styles.parrafos}>
            <p>Gestionar cursos suele significar hojas de cálculo, correos y listados que cada persona mantiene por su lado. {NOMBRE_APP} reemplaza esa dispersión con una plataforma donde la información de formación vive en un solo lugar y cada rol accede solo a lo que necesita.</p>
            <p>Está pensada para <strong>profesionales independientes</strong> que dictan cursos y para <strong>empresas e instituciones</strong> que forman a muchas personas en varias sedes y necesitan ordenar solicitudes, aspirantes, grupos e instructores.</p>
          </div>
        </div>
      </section>

      <section id="caracteristicas" className={`${styles.seccion} ${styles.seccionAlt}`} aria-labelledby="caracteristicas-titulo">
        <div className={styles.contenedor}>
          <span className={styles.sobretitulo}>Características</span>
          <h2 id="caracteristicas-titulo" className={styles.h2}>Lo que ya puedes hacer con {NOMBRE_APP}</h2>
          <p className={styles.lead}>Funcionalidades disponibles hoy en la plataforma, según el plan y el rol de cada usuario.</p>
          <div className={styles.funciones}>
            {FUNCIONES.map(f => (
              <article key={f.titulo} className={styles.funcion}>
                <span className={styles.icono}><Icon name={f.icon} size={19} /></span>
                <h3>{f.titulo}</h3>
                <p>{f.texto}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="ventajas" className={styles.seccion} aria-labelledby="ventajas-titulo">
        <div className={styles.contenedor}>
          <span className={styles.sobretitulo}>Ventajas</span>
          <h2 id="ventajas-titulo" className={styles.h2}>Orden, control y visibilidad</h2>
          <div className={styles.ventajas}>
            {VENTAJAS.map(v => (
              <article key={v.titulo} className={styles.ventaja}>
                <span className={styles.icono}><Icon name={v.icon} size={19} /></span>
                <div><h3>{v.titulo}</h3><p>{v.texto}</p></div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <div className={styles.seccionAlt} style={{ borderBottom: '1px solid var(--border)' }}><Planes /></div>

      <section className={styles.cta} aria-labelledby="cta-titulo">
        <h2 id="cta-titulo" className={styles.h2}>Conoce {NOMBRE_APP} con nuestro equipo</h2>
        <p className={styles.lead}>Cuéntanos cómo gestionas hoy tus cursos y te mostramos cómo se vería en la plataforma.</p>
        <div className={styles.ctaAcciones}>
          <Link to="/contacto?tipo=comercial&motivo=DEMOSTRACION#formulario" className={`${styles.btn} ${styles.btnPrimario}`}>Solicitar una demostración</Link>
          <Link to="/contacto?tipo=comercial&motivo=INFORMACION#formulario" className={`${styles.btn} ${styles.btnContorno}`}>Solicitar información</Link>
        </div>
      </section>
    </>
  );
}
