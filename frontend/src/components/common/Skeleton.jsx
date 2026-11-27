// Esqueletos de carga (skeleton screens): muestran la FORMA del contenido mientras llegan los datos.
// Accesibles: el contenedor es un `role="status"` con `aria-busy` y una etiqueta solo para lectores de
// pantalla; los bloques son decorativos (`aria-hidden`). Sin parpadeo: se hacen visibles a los 150 ms
// (solo CSS, ver styles/skeleton.css), así una respuesta rápida no muestra nada. Sin animación si el
// usuario pidió menos movimiento. Para acciones puntuales (guardar, enviar) se sigue usando el spinner.

// Anchos fijos y repetidos (sin azar) para que el aspecto sea estable entre renders y pruebas.
const ANCHOS = [72, 92, 58, 84, 66, 88, 52, 78];
const ancho = (i) => `${ANCHOS[i % ANCHOS.length]}%`;

function Bloque({ w = '100%', h = 12, className = '' }) {
  return <span className={`sk ${className}`.trim()} style={{ width: w, height: h }} aria-hidden="true" />;
}

function Contenedor({ etiqueta, className = '', children }) {
  return (
    <div className={`sk-wrap ${className}`.trim()} role="status" aria-busy="true">
      <span className="sk-sr">{etiqueta}</span>
      {children}
    </div>
  );
}

// Tabla: una fila de encabezado y `filas` filas con `columnas` celdas.
export function SkeletonTabla({ filas = 6, columnas = 5, etiqueta = 'Cargando…' }) {
  const col = { '--sk-cols': columnas };
  return (
    <Contenedor etiqueta={etiqueta} className="sk-tabla">
      <div className="sk-fila sk-fila-head" style={col} data-sk="encabezado">
        {Array.from({ length: columnas }, (_, c) => <Bloque key={c} w="55%" h={10} />)}
      </div>
      {Array.from({ length: filas }, (_, f) => (
        <div className="sk-fila" style={col} key={f} data-sk="fila">
          {Array.from({ length: columnas }, (_, c) => <Bloque key={c} w={ancho(f + c * 3)} />)}
        </div>
      ))}
    </Contenedor>
  );
}

// Texto: `n` líneas (la última más corta). Para modales y bloques de detalle.
export function SkeletonLineas({ n = 4, etiqueta = 'Cargando…' }) {
  return (
    <Contenedor etiqueta={etiqueta} className="sk-lineas">
      {Array.from({ length: n }, (_, i) => <Bloque key={i} w={i === n - 1 ? '45%' : ancho(i)} h={13} />)}
    </Contenedor>
  );
}

// Panel: tarjetas de estadísticas + dos tarjetas con listado (usa las clases globales del panel).
export function SkeletonPanel({ etiqueta = 'Cargando…', tarjetas = 4 }) {
  return (
    <Contenedor etiqueta={etiqueta} className="sk-panel">
      <div className="stat-grid">
        {Array.from({ length: tarjetas }, (_, i) => (
          <div className="stat-card" key={i} data-sk="tarjeta">
            <Bloque w="40%" h={10} />
            <Bloque w="30%" h={26} className="sk-gap" />
          </div>
        ))}
      </div>
      <div className="section-two">
        {[0, 1].map(i => (
          <div className="card sk-card" key={i}>
            <Bloque w="38%" h={14} />
            {Array.from({ length: 4 }, (_, j) => <Bloque key={j} w={ancho(i * 4 + j)} h={12} className="sk-gap" />)}
          </div>
        ))}
      </div>
    </Contenedor>
  );
}

// Página: título + tabla. Para el respaldo de carga diferida de las rutas.
export function SkeletonPagina({ etiqueta = 'Cargando…' }) {
  return (
    <Contenedor etiqueta={etiqueta} className="sk-pagina">
      <Bloque w="220px" h={22} />
      <Bloque w="340px" h={12} className="sk-gap" />
      <div className="card sk-card sk-gap-lg">
        {Array.from({ length: 5 }, (_, i) => <Bloque key={i} w={ancho(i)} h={12} className="sk-gap" />)}
      </div>
    </Contenedor>
  );
}
