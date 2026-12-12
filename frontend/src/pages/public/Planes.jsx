/**
 * pages/public/Planes.jsx
 * Responsabilidad : Página «Planes y precios» (ruta «/planes»): modalidades B2C y B2B con sus precios de
 *                   referencia, límites y vías de contratación (siempre a través del contacto comercial).
 */
import { useEffect } from 'react';
import Planes from '../../components/public/Planes.jsx';
import { NOMBRE_APP } from '../../config/acercaDe.js';

export default function PlanesPage() {
  useEffect(() => { document.title = `Planes y precios · ${NOMBRE_APP}`; }, []);
  return <div style={{ paddingTop: 24 }}><Planes titulo="Planes y precios" nivel="h1" /></div>;
}
