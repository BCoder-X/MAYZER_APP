/**
 * tests/rutasComerciales.test.jsx — Rutas del relanzamiento 2.x: páginas públicas sin sesión y permisos
 * de las pantallas nuevas del panel (el gerente no entra a la gestión de compañías ni a contactos).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

vi.mock('../src/pages/admin/Inicio.jsx', () => ({ default: () => <div>PANEL INICIO</div> }));
vi.mock('../src/pages/admin/Companias.jsx', () => ({ default: () => <div>PANEL COMPANIAS</div> }));
vi.mock('../src/pages/admin/Contactos.jsx', () => ({ default: () => <div>PANEL CONTACTOS</div> }));
vi.mock('../src/services/api', () => ({ default: { get: vi.fn(() => Promise.resolve({ data: { planes: [] } })), post: vi.fn(() => Promise.resolve({ data: {} })) } }));
vi.mock('../src/components/layout/ModalPerfil.jsx', () => ({ default: () => null }));

import App from '../src/App.jsx';

function sesion(rol_id) {
  localStorage.setItem('accessToken', 'tok');
  localStorage.setItem('usuario', JSON.stringify({ id: 1, nombre: 'Prueba', rol_id }));
  sessionStorage.setItem('splash_shown', '1');
}
const irA = (ruta) => window.history.pushState({}, '', ruta);
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });

describe('Páginas públicas comerciales', () => {
  it.each([
    ['/planes', /un plan para cada forma de trabajar/i],
    ['/acerca', /gestión integral de cursos/i],
    ['/contacto', /en qué podemos ayudarte/i],
  ])('%s se muestra sin sesión, dentro del layout público con footer', async (ruta, titulo) => {
    irA(ruta);
    render(<App />);
    expect(await screen.findByRole('heading', { level: 1, name: titulo })).toBeInTheDocument();
    expect(window.location.pathname).toBe(ruta);
    expect(screen.getByRole('navigation', { name: /información legal/i })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /navegación principal/i })).toBeInTheDocument();
  });
});

describe('Permisos de las pantallas nuevas', () => {
  it('sin sesión, /companias y /contactos redirigen a /login', async () => {
    irA('/companias'); render(<App />);
    await waitFor(() => expect(window.location.pathname).toBe('/login'));
  });
  it('el SUPERVISOR abre /companias y /contactos', async () => {
    sesion(3); irA('/companias'); const a = render(<App />);
    expect(await screen.findByText('PANEL COMPANIAS')).toBeInTheDocument();
    a.unmount(); irA('/contactos'); render(<App />);
    expect(await screen.findByText('PANEL CONTACTOS')).toBeInTheDocument();
  });
  it.each([[1, 'ADMIN'], [2, 'INSTRUCTOR'], [4, 'GERENTE']])('%s (%s) no accede a /companias ni /contactos: vuelve a /inicio', async (rol) => {
    sesion(rol); irA('/companias'); const a = render(<App />);
    await waitFor(() => expect(window.location.pathname).toBe('/inicio'));
    a.unmount(); irA('/contactos'); render(<App />);
    await waitFor(() => expect(window.location.pathname).toBe('/inicio'));
  });
  it('el GERENTE tampoco entra a los módulos operativos', async () => {
    for (const ruta of ['/cursos', '/instructores', '/solicitudes', '/aspirantes', '/administradores']) {
      sesion(4); irA(ruta); const a = render(<App />);
      await waitFor(() => expect(window.location.pathname).toBe('/inicio'));
      a.unmount();
    }
  });
});
