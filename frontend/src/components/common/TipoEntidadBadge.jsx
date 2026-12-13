import s from './TipoEntidadBadge.module.css';

const TIPO_MAP = {
  'empresa':    { label: 'Empresa',        color: '#1a6bbf', bg: '#e8f0fb' },
  'institucion': { label: 'Institución',    color: '#1e7e34', bg: '#e6f4ea' },
  'grupo SENA':  { label: 'Institución',    color: '#1e7e34', bg: '#e6f4ea' },   // valor anterior a 2.1 (por si llega en datos viejos)
  'persona':    { label: 'Independiente',  color: '#7b3f00', bg: '#fff3e0' },
};

import { memo } from 'react';

const TipoEntidadBadge = memo(function TipoEntidadBadge({ tipo }) {
  const cfg = TIPO_MAP[tipo] || {
    label: tipo || '—',
    color: 'var(--text-tertiary)',
    bg:    'var(--bg)',
  };

  return (
    <span
      className={s['tipo-badge']}
      style={{ color: cfg.color, background: cfg.bg }}
    >
      {cfg.label}
    </span>
  );
});

export default TipoEntidadBadge;
