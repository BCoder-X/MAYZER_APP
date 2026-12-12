/**
 * utils/perfilCuenta.js
 * Responsabilidad : Etiquetas del perfil comercial de un usuario (Profesional / Empresarial) y de su
 *                   rol dentro de la compañía. Los DATOS (tipo_cuenta, compañía, plan) los entrega el
 *                   backend en el login y en /perfil; aquí solo se traducen a texto.
 */
import { ROL } from '../constants/index.js';

export const TIPO_CUENTA = {
  PROFESIONAL: { etiqueta: 'Profesional', descripcion: 'Cuenta individual para profesionales independientes (B2C)' },
  EMPRESARIAL: { etiqueta: 'Empresarial', descripcion: 'Cuenta de una empresa o institución (B2B)' },
};

/** Rol visible: distingue gerente, administrador institucional y profesional independiente. */
export function rolEtiqueta(u) {
  if (!u) return '';
  switch (u.rol_id) {
    case ROL.GERENTE:    return 'Gerente empresarial';
    case ROL.SUPERVISOR: return 'Supervisor de plataforma';
    case ROL.INSTRUCTOR: return 'Instructor';
    case ROL.ADMIN:      return u.tipo_cuenta === 'PROFESIONAL' ? 'Profesional independiente' : 'Administrador institucional';
    default:             return u.rol || '';
  }
}

/** Líneas de contexto: compañía, cuenta institucional y plan. */
export function contextoCuenta(u) {
  if (!u) return [];
  const filas = [];
  if (u.compania_nombre) filas.push({ clave: 'Compañía', valor: u.compania_nombre });
  if (u.sede_nombre)     filas.push({ clave: 'Cuenta institucional', valor: u.sede_nombre });
  if (u.plan_nombre)     filas.push({ clave: 'Plan', valor: u.plan_nombre });
  return filas;
}
