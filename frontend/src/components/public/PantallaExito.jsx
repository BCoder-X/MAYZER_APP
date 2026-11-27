import { useEffect, useRef } from 'react';

export default function PantallaExito({ onReset }) {
  const tituloRef = useRef(null);

  // La solicitud se envió con la tecla Enter sobre un botón que ya no existe: el foco se lleva al
  // mensaje de confirmación (que se anuncia como estado) para que el usuario de teclado no se pierda.
  useEffect(() => { tituloRef.current?.focus(); }, []);

  return (
    <div className="fp-success" id="fp-main" role="main" tabIndex={-1}>
      <div className="fp-success-card">
        <div className="fp-success-icon" aria-hidden="true">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none"
            stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6L9 17l-5-5" />
          </svg>
        </div>
        <h2 ref={tituloRef} tabIndex={-1} id="fp-titulo" role="status">¡Solicitud enviada!</h2>
        <p>
          La sede seleccionada revisará los datos y notificará a cada aspirante
          por correo electrónico en los próximos días hábiles.
        </p>
        <button type="button" className="fp-btn-primary" onClick={onReset}>
          Enviar otra solicitud
        </button>
      </div>
    </div>
  );
}
