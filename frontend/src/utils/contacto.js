/** Opciones de los formularios de contacto (deben coincidir con las listas que valida el backend). */
export const MOTIVOS_COMERCIAL = [
  { valor: 'INFORMACION',  etiqueta: 'Solicitud de información' },
  { valor: 'COTIZACION',   etiqueta: 'Cotización empresarial' },
  { valor: 'CONTRATACION', etiqueta: 'Contratación de cuentas' },
  { valor: 'DEMOSTRACION', etiqueta: 'Solicitud de demostración' },
];
export const CATEGORIAS_SOPORTE = [
  { valor: 'ACCESO',            etiqueta: 'Problemas de acceso' },
  { valor: 'ERROR',             etiqueta: 'Errores de funcionamiento' },
  { valor: 'INCIDENTE_TECNICO', etiqueta: 'Incidentes técnicos' },
  { valor: 'CONSULTA',          etiqueta: 'Consultas de soporte' },
];
const aMapa = (l) => Object.fromEntries(l.map(o => [o.valor, o.etiqueta]));
export const ETIQUETAS_MOTIVO = aMapa(MOTIVOS_COMERCIAL);
export const ETIQUETAS_CATEGORIA = aMapa(CATEGORIAS_SOPORTE);
