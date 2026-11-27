/**
 * config/acercaDe.js
 * Responsabilidad : Datos institucionales, de contacto y legales que muestra la página «Acerca de».
 *
 * REGLA: aquí no se inventa nada. Todo dato que aún no ha sido confirmado por el responsable
 * de MAYZER se deja en `null` y la interfaz lo muestra como «Pendiente de confirmar».
 * Para publicarlo, basta reemplazar el `null` por el valor oficial (texto) y quitar el
 * elemento correspondiente de `PENDIENTES`.
 */
import pkg from '../../package.json';

export const NOMBRE_APP = 'MAYZER';
export const LEMA_APP   = 'Gestión Integral de Cursos';

/**
 * Versión de LANZAMIENTO (cuatro números), tomada del campo `mayzerVersion` de frontend/package.json
 * (única fuente; no se escribe a mano en la interfaz). El campo estándar `version` de package.json
 * lleva solo tres números porque npm lo exige (1.0.0). Los números 11, 13, 14, 1.1.1… del historial
 * son versiones INTERNAS de desarrollo y no se muestran al público.
 */
export const VERSION_APP = pkg.mayzerVersion;

/** Datos de autoría y desarrollo. null = pendiente de confirmar. */
export const AUTORIA = {
  desarrollador: 'Bryan David López Campos',   // autoría declarada por el desarrollador (identificación textual, no una firma digital)
  alias:         'BCoder-X',                    // alias de GitHub
  perfil:        'https://github.com/BCoder-X',
  entidad:       null,   // entidad titular / responsable de la aplicación
  anio:          '2026', // año de publicación y de derechos de autor
  licencia:      'Todos los derechos reservados (ver archivo LICENSE)',
};

/** Canales de contacto para consultas, solicitudes, reclamos o quejas. null = pendiente. */
export const CONTACTO = {
  soporteTecnico: 'https://github.com/BCoder-X',  // canal de contacto del desarrollador (fallos técnicos y vulnerabilidades)
  correo:       null,    // correo oficial de atención
  telefono:     null,
  direccion:    null,
  horario:      null,
  responsableDatos: null, // responsable / encargado del tratamiento de datos personales
  tiempoRespuesta:  null, // plazo de respuesta a consultas y reclamos
};

/** Lista visible de los datos que faltan por validar (se muestra al final de la página). */
export const PENDIENTES = [
  'Entidad titular y responsable del tratamiento de los datos personales (razón social, NIT, domicilio).',
  'Correo, teléfono, dirección y horario oficiales de atención de la entidad.',
  'Responsable o área que atiende consultas, solicitudes, reclamos y quejas, y los plazos de respuesta.',
  'Plazos de conservación y criterios de eliminación de los datos personales.',
  'Existencia de transferencias o encargados externos del tratamiento (por ejemplo, proveedor de correo o de alojamiento).',
  'Texto definitivo de la política de privacidad y de las condiciones de uso, validado por quien corresponda (asesoría jurídica).',
];
