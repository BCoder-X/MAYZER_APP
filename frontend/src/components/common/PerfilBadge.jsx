/**
 * components/common/PerfilBadge.jsx
 * Responsabilidad : Insignia del tipo de cuenta del usuario: «Profesional» (B2C) o «Empresarial» (B2B).
 *                   El tipo viene del backend (login y /perfil), nunca de una constante del frontend.
 *                   Sin tipo (p. ej. el Supervisor de plataforma) no muestra nada.
 */
import Icon from './Icon.jsx';
import { TIPO_CUENTA } from '../../utils/perfilCuenta.js';
import styles from './PerfilBadge.module.css';

export default function PerfilBadge({ tipo, compacto = false, className = '' }) {
  const def = TIPO_CUENTA[tipo];
  if (!def) return null;
  const claseTipo = tipo === 'PROFESIONAL' ? styles.profesional : styles.empresarial;
  return (
    <span className={`${styles.badge} ${claseTipo} ${compacto ? styles.compacto : ''} ${className}`}
      title={def.descripcion} data-tipo={tipo}>
      <Icon name={tipo === 'PROFESIONAL' ? 'user' : 'building'} size={compacto ? 11 : 12} />
      <span>{def.etiqueta}</span>
    </span>
  );
}
