/** Opciones del formulario de contacto COMERCIAL y de los reportes de problemas (deben coincidir con el backend). */
export const MOTIVOS_COMERCIAL = [
  { valor: 'INFORMACION',  etiqueta: 'Solicitud de información' },
  { valor: 'COTIZACION',   etiqueta: 'Cotización empresarial' },
  { valor: 'CONTRATACION', etiqueta: 'Contratación de cuentas' },
  { valor: 'DEMOSTRACION', etiqueta: 'Solicitud de demostración' },
];

/** Tipos de reporte de problemas (panel de administradores e instructores). */
export const TIPOS_REPORTE = [
  { valor: 'ERROR',             etiqueta: 'Error de funcionamiento' },
  { valor: 'ACCESO',            etiqueta: 'Problema de acceso' },
  { valor: 'INCIDENTE_TECNICO', etiqueta: 'Incidente técnico' },
  { valor: 'CONSULTA',          etiqueta: 'Consulta de soporte' },
];
export const NOTA_MIN = 10;
export const NOTA_MAX = 2000;

const aMapa = (l) => Object.fromEntries(l.map(o => [o.valor, o.etiqueta]));
export const ETIQUETAS_MOTIVO = aMapa(MOTIVOS_COMERCIAL);
export const ETIQUETAS_REPORTE = aMapa(TIPOS_REPORTE);
// Las solicitudes de soporte públicas anteriores a 2.1 usaban las mismas cuatro categorías.
export const ETIQUETAS_CATEGORIA = ETIQUETAS_REPORTE;
