/**
 * components/public/Planes.jsx
 * Responsabilidad : Sección «Planes y precios». Los planes (nombres, precios, características, paquetes con
 *                   cualquier número de cuentas) se leen de la base de datos por GET /api/public/planes, de modo
 *                   que lo que edite el Supervisor se ve aquí al instante, sin redesplegar. Son valores de
 *                   REFERENCIA comercial: no hay compra ni cobro en línea; «Contratar» y «Solicitar información»
 *                   llevan al formulario de contacto comercial con el plan elegido.
 */
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ContactoPublicoService } from '../../services';
import { SkeletonLineas } from '../common/Skeleton.jsx';
import Icon from '../common/Icon.jsx';
import { formatearPesos } from '../../utils/planes.js';
import styles from './Publico.module.css';

const enlaceContacto = (plan, motivo) =>
  `/contacto?tipo=comercial&motivo=${motivo}&plan=${encodeURIComponent(plan.codigo)}#formulario`;

function Lista({ items, dos = false }) {
  return (
    <ul className={`${styles.lista} ${dos ? styles.listaDos : ''}`}>
      {items.map((t, i) => <li key={`${i}-${t}`}><Icon name="check" size={15} /><span>{t}</span></li>)}
    </ul>
  );
}

export default function Planes({ titulo = 'Planes y precios', nivel = 'h2' }) {
  const [planes, setPlanes] = useState(null);
  const [error, setError] = useState(false);
  const Titulo = nivel;

  const cargar = useCallback(() => {
    setError(false);
    ContactoPublicoService.planes().then(({ data }) => setPlanes(data.planes)).catch(() => setError(true));
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const b2c = planes?.find(p => p.segmento === 'B2C');
  const b2b = planes?.filter(p => p.segmento === 'B2B') ?? [];

  return (
    <section id="planes" className={`${styles.seccion}`} aria-labelledby="planes-titulo">
      <div className={styles.contenedor}>
        <div className={styles.planesCab}>
          <div>
            <span className={styles.sobretitulo}>Planes y precios</span>
            <Titulo id="planes-titulo" className={styles.h2}>{titulo === 'Planes y precios' ? 'Un plan para cada forma de trabajar' : titulo}</Titulo>
            <p className={styles.lead}>Profesionales independientes y organizaciones con varias sedes: elige la modalidad y solicita información o contrata con nuestro equipo.</p>
          </div>
        </div>

        {error && (
          <div className={styles.alertaForm} role="alert">
            No pudimos cargar los planes en este momento.{' '}
            <button type="button" className={`${styles.btn} ${styles.btnContorno} ${styles.btnPequeno}`} onClick={cargar}>Reintentar</button>
            {' '}También puedes <Link to="/contacto?tipo=comercial&motivo=INFORMACION#formulario">solicitar información</Link>.
          </div>
        )}
        {!planes && !error && <SkeletonLineas n={6} etiqueta="Cargando planes…" />}

        {planes && (
          <>
            {b2c && (
              <div id="b2c" className={styles.bloquePlan}>
                <div className={styles.bloqueTitulo}><h3>{b2c.nombre === 'Profesional' ? 'Profesional independiente' : b2c.nombre}</h3><span>Modalidad B2C</span></div>
                <div className={styles.planB2c}>
                  <div>
                    <div className={styles.precio}><strong>{formatearPesos(b2c.precioMensual)}</strong><span>COP / mes · valor de referencia</span></div>
                    <Lista items={b2c.caracteristicas} dos />
                  </div>
                  <div className={styles.acciones}>
                    <Link to={enlaceContacto(b2c, 'CONTRATACION')} className={`${styles.btn} ${styles.btnPrimario}`}>Contratar</Link>
                    <Link to={enlaceContacto(b2c, 'INFORMACION')} className={`${styles.btn} ${styles.btnContorno}`}>Solicitar información</Link>
                  </div>
                </div>
              </div>
            )}

            {b2b.length > 0 && (
              <div id="b2b" className={styles.bloquePlan}>
                <div className={styles.bloqueTitulo}><h3>Empresas e instituciones</h3><span>Modalidad B2B · más cuentas, menor precio por cuenta</span></div>
                <div className={styles.tablaB2b} role="table" aria-label="Planes empresariales">
                  <div className={`${styles.filaPlan} ${styles.filaEncabezado}`} role="row">
                    <span role="columnheader">Plan</span><span role="columnheader">Cuentas</span>
                    <span role="columnheader">Precio mensual</span><span role="columnheader">Por cuenta</span><span role="columnheader">Contratación</span>
                  </div>
                  {b2b.map(p => (
                    <div key={p.codigo} className={styles.grupoPlan}>
                      <div className={`${styles.filaPlan} ${p.destacado ? styles.destacado : ''}`} role="row" data-plan={p.codigo}>
                        <div role="cell" className={styles.planNombre}>{p.nombre}<small>{p.descripcion || (p.cuentas === 1 ? 'Una cuenta institucional' : `${p.cuentas} cuentas institucionales`)}</small></div>
                        <div role="cell"><span className={styles.etiquetaMovil}>Cuentas</span><span className={styles.cifra}>{p.cuentas}</span></div>
                        <div role="cell"><span className={styles.etiquetaMovil}>Precio mensual</span><span className={styles.cifra}>{formatearPesos(p.precioMensual)}</span></div>
                        <div role="cell"><span className={styles.etiquetaMovil}>Por cuenta</span><span className={styles.cifra}>{formatearPesos(p.precioPorCuenta)}</span></div>
                        <div role="cell" className={styles.acciones} style={{ minWidth: 0, flexDirection: 'row', flexWrap: 'wrap' }}>
                          <Link to={enlaceContacto(p, 'CONTRATACION')} className={`${styles.btn} ${styles.btnPrimario} ${styles.btnPequeno}`}>Contratar</Link>
                          <Link to={enlaceContacto(p, 'INFORMACION')} className={`${styles.btn} ${styles.btnContorno} ${styles.btnPequeno}`}>Solicitar información</Link>
                        </div>
                      </div>
                      {p.caracteristicas.length > 0 && (
                        <details className={styles.detallesPlan}>
                          <summary>Qué incluye {p.nombre}</summary>
                          <Lista items={p.caracteristicas} dos />
                        </details>
                      )}
                    </div>
                  ))}
                </div>
                <div className={styles.ventasBarra}>
                  <p>¿Necesitas otra cantidad de cuentas o un esquema a la medida? Hablemos de una cotización empresarial.</p>
                  <Link to="/contacto?tipo=comercial&motivo=COTIZACION#formulario" className={styles.btn}>Contactar con ventas</Link>
                </div>
              </div>
            )}
          </>
        )}

        <p className={styles.nota}>
          Valores de referencia comercial en pesos colombianos (COP) por mes, sujetos a validación y a las condiciones del servicio. MAYZER no realiza cobros en línea: la contratación se gestiona con nuestro equipo.
          «Ilimitado» está sujeto a una política de uso razonable. Las cuentas institucionales son espacios independientes; no equivalen al número de usuarios.
        </p>
      </div>
    </section>
  );
}
