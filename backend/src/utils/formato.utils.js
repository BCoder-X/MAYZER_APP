
const NOMBRES_MES = [
  '', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

function etiquetaPeriodo(anio, mes) {
  if (anio && mes) return `${NOMBRES_MES[Number(mes)]} ${anio}`;
  if (anio) return `Año ${anio}`;
  return 'Todos los períodos';
}

function formatearFechaCO(fecha) {
  return new Date(fecha).toLocaleDateString('es-CO', {
    year: 'numeric', month: 'long', day: 'numeric',
  });
}

// ── Enmascarado de correos para registros persistentes (correo_log) ──────────
// El correo real del aspirante vive CIFRADO en aspirante.email; los registros de envío solo deben
// conservar lo necesario para diagnosticar (inicial + dominio), nunca la dirección completa.
//   maria.lopez@empresa.com → m***@empresa.com        texto sin forma de correo → ''
const SIN_CORREO_VALIDO = '(sin correo válido)';
function enmascararCorreo(valor) {
  const m = /^([^@\s])[^@\s]*@([^@\s]+)$/.exec(String(valor ?? '').trim());
  return m ? `${m[1]}***@${m[2]}` : '';
}

// Enmascara TODA dirección que aparezca dentro de un texto libre (p. ej. errores SMTP como
// «550 5.1.1 <ana@x.com>: Recipient address rejected»).
const RE_CORREO_EN_TEXTO = /[^\s@<>()[\]",;:]+@[^\s@<>()[\]",;:]+\.[^\s@<>()[\]",;:]+/g;
function enmascararCorreosEnTexto(texto) {
  return String(texto ?? '').replace(RE_CORREO_EN_TEXTO, (c) => enmascararCorreo(c) || c);
}

module.exports = {
  etiquetaPeriodo, formatearFechaCO, NOMBRES_MES,
  enmascararCorreo, enmascararCorreosEnTexto, SIN_CORREO_VALIDO,
};
