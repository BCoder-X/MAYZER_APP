import { useRef } from 'react';
import { TIPO_ENTIDAD_PUBLICO } from '../../constants/index.js';
import Icon from '../common/Icon.jsx';

const ICONS = {
  empresa:      'building',
  institucion:  'award',
  persona:      'user',
};

// Selector de perfil = grupo de opciones excluyentes (radiogroup, patrón de WAI-ARIA):
//  · Tab entra al grupo (en la opción elegida) y sale de él; no recorre cada opción.
//  · ↑ ↓ ← → mueven la selección (con vuelta al inicio/fin), Inicio/Fin saltan a los extremos.
//  · Espacio selecciona; Enter confirma la elección y avanza (onConfirm).
export default function SeccionTipo({ tipoEntidad, onChange, onConfirm }) {
  const refs = useRef({});
  const claves = Object.keys(TIPO_ENTIDAD_PUBLICO);

  function mover(desde, paso) {
    const i = (claves.indexOf(desde) + paso + claves.length) % claves.length;
    const k = claves[i];
    onChange(k);
    refs.current[k]?.focus();
  }

  function alTeclear(e, key) {
    switch (e.key) {
      case 'ArrowDown': case 'ArrowRight': e.preventDefault(); mover(key, 1); break;
      case 'ArrowUp':   case 'ArrowLeft':  e.preventDefault(); mover(key, -1); break;
      case 'Home': e.preventDefault(); onChange(claves[0]); refs.current[claves[0]]?.focus(); break;
      case 'End':  e.preventDefault(); onChange(claves.at(-1)); refs.current[claves.at(-1)]?.focus(); break;
      case 'Enter': e.preventDefault(); onChange(key); onConfirm?.(key); break;
      default:
    }
  }

  // Con un valor que no está en la lista, al menos la primera opción debe ser alcanzable con Tab.
  const tabulable = claves.includes(tipoEntidad) ? tipoEntidad : claves[0];

  return (
    <div className="fp-tipo-list" role="radiogroup" aria-label="Tipo de perfil">
      {Object.entries(TIPO_ENTIDAD_PUBLICO).map(([key, info]) => (
        <button
          key={key}
          ref={el => { refs.current[key] = el; }}
          type="button"
          role="radio"
          aria-checked={tipoEntidad === key}
          tabIndex={tabulable === key ? 0 : -1}
          className={`fp-tipo-option${tipoEntidad === key ? ' selected' : ''}`}
          onClick={() => onChange(key)}
          onKeyDown={e => alTeclear(e, key)}
        >
          <div className="fp-tipo-icon"><Icon name={ICONS[key]} size={20} /></div>
          <div className="fp-tipo-text">
            <div className="fp-tipo-label">{info.label}</div>
            <div className="fp-tipo-desc">{info.desc}</div>
          </div>
          <div className="fp-tipo-check" aria-hidden="true">
            <div className="fp-tipo-check-dot" />
          </div>
        </button>
      ))}
    </div>
  );
}
