import { describe, it, expect } from 'vitest';
import { NAV_ADMIN, NAV_INSTRUCTOR, NAV_SUPERVISOR, NAV_GERENTE } from '../src/components/layout/navConfig.js';

const rutas = (nav) => nav.flatMap(g => g.items.map(i => i.to));

describe('Navegación por rol', () => {
  it('SUPERVISOR: inicio, compañías, planes y paquetes, administradores, contactos, países y ciudades, y respaldos', () => {
    expect(rutas(NAV_SUPERVISOR)).toEqual(['/inicio', '/companias', '/gestion-planes', '/administradores', '/contactos', '/ubicaciones', '/respaldos']);
    expect(JSON.stringify(NAV_SUPERVISOR)).not.toMatch(/lectura/i);
  });
  it('ADMIN: conserva sus módulos y no gestiona administradores', () => {
    const r = rutas(NAV_ADMIN);
    expect(r).not.toContain('/administradores');
    expect(r).toEqual(expect.arrayContaining(['/solicitudes', '/aspirantes', '/grupos', '/cursos', '/instructores', '/calendario', '/reportes', '/empresas', '/instituciones', '/reportar-problema', '/acerca-de']));
  });
  it('«Países y ciudades» es del supervisor: el administrador y el instructor no lo ven', () => {
    expect(rutas(NAV_SUPERVISOR)).toContain('/ubicaciones');
    expect(rutas(NAV_ADMIN)).not.toContain('/ubicaciones');
    expect(rutas(NAV_INSTRUCTOR)).not.toContain('/ubicaciones');
  });
  it('«Acerca de» solo aparece en la navbar del administrador', () => {
    expect(rutas(NAV_ADMIN)).toContain('/acerca-de');
    expect(rutas(NAV_INSTRUCTOR)).not.toContain('/acerca-de');
    expect(rutas(NAV_SUPERVISOR)).not.toContain('/acerca-de');
  });
  it('«Reportar problema» lo tienen administrador e instructor, no el gerente ni el supervisor', () => {
    expect(rutas(NAV_ADMIN)).toContain('/reportar-problema');
    expect(rutas(NAV_INSTRUCTOR)).toContain('/reportar-problema');
    expect(rutas(NAV_GERENTE)).not.toContain('/reportar-problema');
    expect(rutas(NAV_SUPERVISOR)).not.toContain('/reportar-problema');
  });
  it('«Instituciones» es del administrador (junto a «Empresas»)', () => {
    expect(rutas(NAV_ADMIN)).toContain('/instituciones');
    for (const nav of [NAV_INSTRUCTOR, NAV_GERENTE, NAV_SUPERVISOR]) expect(rutas(nav)).not.toContain('/instituciones');
  });
  it('GERENTE: solo su vista de supervisión empresarial (nada operativo)', () => {
    expect(rutas(NAV_GERENTE)).toEqual(['/inicio']);
  });
  it('«Planes y paquetes», «Compañías» y «Contactos» son solo del supervisor', () => {
    for (const nav of [NAV_ADMIN, NAV_INSTRUCTOR, NAV_GERENTE]) {
      expect(rutas(nav)).not.toContain('/gestion-planes');
      expect(rutas(nav)).not.toEqual(expect.arrayContaining(['/companias']));
      expect(rutas(nav)).not.toContain('/contactos');
    }
  });
  it('INSTRUCTOR: sin cambios y sin gestión de administradores', () => {
    expect(rutas(NAV_INSTRUCTOR)).toEqual(['/inicio', '/calendario', '/grupos', '/reportar-problema']);
  });
});
