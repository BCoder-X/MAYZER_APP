import { useRef, useLayoutEffect } from 'react';

// Contenedor de tablas de MAYZER. Un único lugar define cómo se ven los listados en cada tamaño:
//   mode="stack"  (por defecto): escritorio/tablet = tabla con scroll horizontal controlado;
//                                móvil (≤ 640 px)   = cada fila pasa a ser una tarjeta con etiquetas.
//   mode="scroll": siempre tabla con scroll horizontal (para tablas muy cortas o numéricas).
// No cambia el contenido de la tabla: solo copia el texto de cada <th> a `data-label` de sus
// celdas para que la vista en tarjetas muestre el nombre de la columna.
export default function ResponsiveTable({ children, mode = 'stack', minWidth, className = '' }) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const raiz = ref.current;
    if (!raiz) return;
    raiz.querySelectorAll('table').forEach((tabla) => {
      const etiquetas = [];
      tabla.querySelectorAll('thead tr:first-child th').forEach((th) => {
        const texto = (th.textContent || '').replace(/\s+/g, ' ').trim();
        for (let i = 0; i < (th.colSpan || 1); i += 1) etiquetas.push(texto);
      });
      tabla.querySelectorAll('tbody tr').forEach((fila) => {
        let col = 0;
        Array.from(fila.children).forEach((celda) => {
          const span = celda.colSpan || 1;
          if (celda.tagName === 'TD') {
            const completa = span > 1 && span >= etiquetas.length;
            const etiqueta = completa ? '' : (etiquetas[col] || '');
            if (celda.getAttribute('data-label') !== etiqueta) celda.setAttribute('data-label', etiqueta);
          }
          col += span;
        });
      });
    });
  });

  return (
    <div
      ref={ref}
      className={`ui-table-wrap ui-table-${mode}${className ? ` ${className}` : ''}`}
      style={minWidth !== undefined ? { '--ui-table-min': typeof minWidth === 'number' ? `${minWidth}px` : minWidth } : undefined}
    >
      {children}
    </div>
  );
}
