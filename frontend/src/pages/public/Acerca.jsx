/**
 * pages/public/Acerca.jsx
 * Responsabilidad : Página institucional «Acerca de MAYZER» (ruta «/acerca»). Solo describe lo que el
 *                   producto es y hace; no declara certificaciones, clientes, alianzas ni trayectoria.
 */
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { NOMBRE_APP, LEMA_APP } from '../../config/acercaDe.js';
import styles from '../../components/public/Publico.module.css';

export default function Acerca() {
  useEffect(() => { document.title = `Acerca de ${NOMBRE_APP}`; }, []);
  return (
    <>
      <article className={styles.articulo}>
        <div className={`${styles.contenedor} ${styles.estrecho}`}>
          <span className={styles.sobretitulo}>Acerca de {NOMBRE_APP}</span>
          <h1 className={styles.h2} style={{ fontSize: 'clamp(30px,4.4vw,46px)' }}>{LEMA_APP}</h1>
          <p className={styles.lead}>{NOMBRE_APP} es una plataforma tecnológica para administrar cursos y procesos de formación: de la solicitud del curso a la programación, el seguimiento de los grupos y los reportes.</p>

          <section className={styles.bloqueTexto} id="que-es">
            <h2>Qué es {NOMBRE_APP}</h2>
            <p>{NOMBRE_APP} reúne en un solo sistema la gestión de cursos, instructores, estudiantes y aspirantes, junto con la administración de cada institución, sus roles y sus reportes. Se ofrece como servicio por suscripción: el cliente accede desde el navegador y no instala ni administra servidores.</p>
          </section>

          <section className={styles.bloqueTexto} id="necesidad">
            <h2>La necesidad que busca resolver</h2>
            <p>Las organizaciones que forman personas suelen administrar la información en hojas de cálculo, correos y registros separados: es difícil saber cuántos aspirantes hay, qué grupo está en curso o quién dicta cada formación, y más aún cuando hay varias sedes. {NOMBRE_APP} busca reducir esa carga administrativa, ordenar los procesos y facilitar la consulta de la información.</p>
          </section>

          <section className={styles.bloqueTexto} id="propuesta">
            <h2>Nuestra propuesta</h2>
            <p>Una plataforma de gestión integral de cursos para dos tipos de cliente:</p>
            <div className={styles.tarjetasDos}>
              <div className={styles.tarjetaSimple}><h3>Profesionales independientes</h3><p>Instructores, capacitadores y consultores que gestionan sus propios cursos con una cuenta individual.</p></div>
              <div className={styles.tarjetaSimple}><h3>Empresas e instituciones</h3><p>Organizaciones que contratan una o varias cuentas institucionales, cada una con su administración, y las supervisan de forma centralizada.</p></div>
            </div>
          </section>

          <section className={styles.bloqueTexto} id="organizaciones">
            <h2>Qué organizaciones pueden utilizarla</h2>
            <p>Centros e institutos de formación, áreas de capacitación de empresas, entidades con varias sedes o unidades y profesionales que dictan cursos por cuenta propia. La plataforma se organiza por compañía y cuentas institucionales, de modo que una sede no ve la información de otra.</p>
          </section>

          <section className={styles.bloqueTexto} id="modelo">
            <h2>Modelo de servicio: SaaS</h2>
            <p>{NOMBRE_APP} funciona como software como servicio: el cliente paga una suscripción mensual y MAYZER opera la infraestructura y mantiene el producto. El plan define el alcance: el plan individual limita instructores y cursos; los planes empresariales se dimensionan por número de cuentas institucionales. Los precios publicados son valores de referencia y la contratación se gestiona con el equipo comercial.</p>
            <p><Link to="/planes">Ver planes y precios</Link></p>
          </section>

          <section className={styles.bloqueTexto} id="compromiso">
            <h2>Organización, seguridad y eficiencia de la información</h2>
            <p>La plataforma separa los datos por cuenta y aplica los permisos por rol en el servidor, protege las contraseñas con hash, cifra los datos sensibles de los aspirantes y registra las operaciones relevantes. Los textos de privacidad y de condiciones de uso son informativos y están pendientes de validación jurídica; puedes consultarlos en el <Link to="/ayuda#privacidad">centro de ayuda</Link>.</p>
          </section>
        </div>
      </article>

      <section className={styles.cta} aria-labelledby="acerca-cta">
        <h2 id="acerca-cta" className={styles.h2}>¿Quieres ver cómo encaja en tu organización?</h2>
        <div className={styles.ctaAcciones}>
          <Link to="/contacto?tipo=comercial&motivo=DEMOSTRACION#formulario" className={`${styles.btn} ${styles.btnPrimario}`}>Solicitar una demostración</Link>
          <Link to="/contacto?tipo=comercial&motivo=INFORMACION#formulario" className={`${styles.btn} ${styles.btnContorno}`}>Solicitar información</Link>
        </div>
      </section>
    </>
  );
}
