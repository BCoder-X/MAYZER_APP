/**
 * components/public/PublicFooter.jsx
 * Responsabilidad : Footer comercial. Cada enlace lleva a una página o ancla que existe; el contacto
 *                   comercial (comprar MAYZER) y el soporte técnico se mantienen en grupos separados.
 */
import { Link } from 'react-router-dom';
import { NOMBRE_APP, LEMA_APP, VERSION_APP } from '../../config/acercaDe.js';
import styles from './Publico.module.css';

const COMERCIAL = (motivo) => `/contacto?tipo=comercial&motivo=${motivo}#formulario`;
const SOPORTE   = (cat)    => `/contacto?tipo=soporte&categoria=${cat}#formulario`;

export const COLUMNAS_FOOTER = [
  { titulo: 'Plataforma', enlaces: [
    { to: '/#caracteristicas', texto: 'Características' },
    { to: '/#ventajas',        texto: 'Ventajas' },
    { to: '/planes',           texto: 'Planes y precios' },
    { to: '/planes#b2b',       texto: 'Modalidad B2B (empresas)' },
    { to: '/planes#b2c',       texto: 'Modalidad B2C (profesionales)' },
  ]},
  { titulo: 'Empresa', enlaces: [
    { to: '/acerca',            texto: 'Acerca de MAYZER' },
    { to: '/acerca#propuesta',  texto: 'Nuestra propuesta' },
    { to: '/acerca#modelo',     texto: 'Modelo de servicio' },
  ]},
  { titulo: 'Ayuda y soporte', enlaces: [
    { to: '/ayuda',                  texto: 'Centro de ayuda' },
    { to: '/contacto?tipo=soporte#formulario', texto: 'Reportar un problema' },
    { to: '/ayuda#contacto',         texto: 'Contactar soporte' },
    { to: '/solicitud',              texto: 'Solicitar un curso' },
  ]},
];

export const CONTACTO_FOOTER = [
  { titulo: 'Comprar MAYZER', enlaces: [
    { to: COMERCIAL('INFORMACION'),  texto: 'Solicitud de información' },
    { to: COMERCIAL('COTIZACION'),   texto: 'Cotizaciones empresariales' },
    { to: COMERCIAL('CONTRATACION'), texto: 'Contratación de cuentas' },
    { to: COMERCIAL('DEMOSTRACION'), texto: 'Solicitud de demostración' },
  ]},
  { titulo: 'Reportar un problema', enlaces: [
    { to: SOPORTE('ACCESO'),            texto: 'Problemas de acceso' },
    { to: SOPORTE('ERROR'),             texto: 'Errores de funcionamiento' },
    { to: SOPORTE('INCIDENTE_TECNICO'), texto: 'Incidentes técnicos' },
    { to: SOPORTE('CONSULTA'),          texto: 'Consultas de soporte' },
  ]},
];

function Lista({ titulo, enlaces, nivel = 'h3' }) {
  const Titulo = nivel;
  return (
    <div className={styles.footGrupo}>
      <Titulo className={styles.footTitulo}>{titulo}</Titulo>
      <ul className={styles.footLista}>
        {enlaces.map(e => <li key={e.to}><Link to={e.to}>{e.texto}</Link></li>)}
      </ul>
    </div>
  );
}

export default function PublicFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.footInterno}>
        <div className={styles.footMarca}>
          <Link to="/" className={styles.marca} aria-label={`${NOMBRE_APP} — inicio`}>
            <span className={styles.logo}><img src="/ICON_MAYZER_128.png" alt="" /></span>
            <span className={styles.marcaTexto}>
              <span className={`${styles.marcaNombre} ${styles.claro}`}>{NOMBRE_APP}</span>
              <span className={`${styles.marcaLema} ${styles.claro}`}>{LEMA_APP}</span>
            </span>
          </Link>
          <p>Plataforma SaaS para administrar cursos, instructores, aspirantes y procesos de formación, para profesionales independientes y para organizaciones con varias sedes.</p>
        </div>
        {COLUMNAS_FOOTER.map(c => <Lista key={c.titulo} {...c} />)}
        <div className={styles.footGrupo}>
          <h3 className={styles.footTitulo}>Contacto comercial</h3>
          {CONTACTO_FOOTER.map(g => (
            <div key={g.titulo} className={styles.footSub}>
              <h4>{g.titulo}</h4>
              <ul className={styles.footLista}>
                {g.enlaces.map(e => <li key={e.to}><Link to={e.to}>{e.texto}</Link></li>)}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className={styles.footLegal}>
        <nav aria-label="Información legal" className={styles.footLegalNav}>
          <Link to="/ayuda#privacidad">Política de privacidad y tratamiento de datos personales</Link>
          <Link to="/ayuda#condiciones">Términos y condiciones</Link>
        </nav>
        <p className={styles.footNota}>Los textos legales son informativos y están pendientes de validación jurídica.</p>
        <p className={styles.footCopy}>{NOMBRE_APP} · {LEMA_APP} · Versión {VERSION_APP}</p>
      </div>
    </footer>
  );
}
