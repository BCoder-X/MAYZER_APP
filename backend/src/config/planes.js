/**
 * Planes comerciales PREDETERMINADOS de MAYZER.
 *
 * Desde 2.1 los planes viven en la tabla `plan` y el SUPERVISOR los administra desde el panel (precios,
 * nombres, características, límites) y puede crear paquetes personalizados con cualquier número de cuentas.
 * Este archivo solo define los valores con los que se SIEMBRAN los planes iniciales (seed.sql y la migración
 * 2.1.0). Una vez sembrados, la fuente de verdad es la BD: cambiar este archivo no modifica planes ya creados.
 *
 * Los precios son VALORES DE REFERENCIA COMERCIAL en COP por mes (propuesta de lanzamiento). No existe cobro
 * automático ni pasarela de pagos: el plan registra lo contratado y gobierna los límites de uso.
 * `null` en un límite = sin tope numérico, sujeto a política de uso razonable.
 */
const CARACTERISTICAS_B2B = [
  'Instructores y cursos sin tope numérico (uso razonable)',
  'Gestión institucional completa por cuenta',
  'Roles y permisos por usuario',
  'Gestión de estudiantes y aspirantes',
  'Reportes y estadísticas',
  'Cuentas independientes, administradas por separado',
  'Supervisión empresarial centralizada con perfil de gerente',
];

const PLANES_PREDETERMINADOS = [
  {
    codigo: 'PROFESIONAL', nombre: 'Profesional', segmento: 'B2C', precioMensual: 79900, cuentas: 1,
    maxInstructores: 2, maxCursos: 3, destacado: false,
    descripcion: 'Cuenta individual para profesionales independientes',
    caracteristicas: ['Una cuenta individual', 'Gestión de cursos, estudiantes y aspirantes', 'Funcionalidades del perfil profesional'],
  },
  { codigo: 'INSTITUCIONAL', nombre: 'Institucional', segmento: 'B2B', precioMensual: 179900, cuentas: 1,
    maxInstructores: null, maxCursos: null, destacado: false, descripcion: 'Una cuenta institucional', caracteristicas: CARACTERISTICAS_B2B },
  { codigo: 'EMPRESARIAL', nombre: 'Empresarial', segmento: 'B2B', precioMensual: 799500, cuentas: 5,
    maxInstructores: null, maxCursos: null, destacado: true, descripcion: '5 cuentas institucionales', caracteristicas: CARACTERISTICAS_B2B },
  { codigo: 'EMPRESARIAL_PLUS', nombre: 'Empresarial Plus', segmento: 'B2B', precioMensual: 1499000, cuentas: 10,
    maxInstructores: null, maxCursos: null, destacado: false, descripcion: '10 cuentas institucionales', caracteristicas: CARACTERISTICAS_B2B },
  { codigo: 'CORPORATIVO', nombre: 'Corporativo', segmento: 'B2B', precioMensual: 2798000, cuentas: 20,
    maxInstructores: null, maxCursos: null, destacado: false, descripcion: '20 cuentas institucionales', caracteristicas: CARACTERISTICAS_B2B },
];

// Planes de los que depende el sistema: no se pueden ocultar ni eliminar.
//  · PROFESIONAL: único plan B2C (una compañía PROFESIONAL siempre lo usa).
//  · INSTITUCIONAL: plan con el que se crea automáticamente la compañía de una cuenta sin compañía indicada.
const PLANES_PROTEGIDOS = ['PROFESIONAL', 'INSTITUCIONAL'];

module.exports = { PLANES_PREDETERMINADOS, PLANES_PROTEGIDOS, CARACTERISTICAS_B2B };
