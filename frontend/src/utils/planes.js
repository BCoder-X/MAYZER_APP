/** Formato de precios en pesos colombianos (valores de referencia comercial). */
export function formatearPesos(valor) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(valor);
}

/**
 * Precio mensual SUGERIDO para un paquete de N cuentas, siguiendo el descuento por volumen de los planes base
 * (179.900 / 159.900 / 149.900 / 139.900 por cuenta). Es solo una ayuda al crear un paquete: el Supervisor
 * escribe el precio que quiera.
 */
export function precioSugerido(cuentas) {
  const n = Number(cuentas);
  if (!Number.isInteger(n) || n < 1) return null;
  const porCuenta = n >= 20 ? 139900 : n >= 10 ? 149900 : n >= 5 ? 159900 : 179900;
  return n * porCuenta;
}
