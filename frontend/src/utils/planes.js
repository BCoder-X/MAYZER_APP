/** Formato de precios en pesos colombianos (valores de referencia comercial). */
export function formatearPesos(valor) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(valor);
}
