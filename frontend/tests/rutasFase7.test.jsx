import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

// Se aíslan las páginas que consultan la API; aquí solo se prueban rutas y permisos.
vi.mock('../src/pages/admin/Inicio.jsx', () => ({ default: () => <div>PANEL INICIO</div> }));
vi.mock('../src/services/api', () => ({ default: { get: vi.fn(() => Promise.resolve({ data: [] })), post: vi.fn(() => Promise.resolve({ data: {} })) } }));
vi.mock('../src/components/layout/ModalPerfil.jsx', () => ({ default: () => null }));

import App from '../src/App.jsx';

function sesion(rol_id) {
  localStorage.setItem('accessToken', 'tok');
  localStorage.setItem('usuario', JSON.stringify({ id: 1, nombre: 'Prueba', rol_id }));
  sessionStorage.setItem('splash_shown', '1');
}
function irA(ruta) { window.history.pushState({}, '', ruta); }

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });

describe('Rutas Fase 7', () => {
  it('«/» es pública: muestra la página de inicio sin sesión (no redirige a login)', async () => {
    irA('/');
    render(<App />);
    expect(await screen.findByRole('heading', { level: 1, name: /toda la formación de tu organización/i })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/');
  });
  it('/acerca-de sin sesión redirige a /login', async () => {
    irA('/acerca-de');
    render(<App />);
    await waitFor(() => expect(window.location.pathname).toBe('/login'));
  });
  it('ADMIN abre /acerca-de dentro del layout y ve el enlace en la navbar', async () => {
    sesion(1); irA('/acerca-de');
    render(<App />);
    expect(await screen.findByRole('heading', { level: 1, name: /acerca de mayzer/i })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/acerca-de');
    expect(screen.getByRole('link', { name: /acerca de/i })).toHaveAttribute('href', '/acerca-de');
  });
  it.each([[2, 'INSTRUCTOR'], [3, 'SUPERVISOR']])('%s (%s) no accede a /acerca-de: vuelve a /inicio', async (rol) => {
    sesion(rol); irA('/acerca-de');
    render(<App />);
    await waitFor(() => expect(window.location.pathname).toBe('/inicio'));
    expect(await screen.findByText('PANEL INICIO')).toBeInTheDocument();
  });
  it('/inicio sigue funcionando para un usuario con sesión', async () => {
    sesion(1); irA('/inicio');
    render(<App />);
    expect(await screen.findByText('PANEL INICIO')).toBeInTheDocument();
  });
  it('/login y /solicitud siguen siendo rutas públicas', async () => {
    irA('/login');
    const a = render(<App />);
    expect(await screen.findByText(/entrar al sistema/i)).toBeInTheDocument();
    a.unmount();
    irA('/solicitud');
    render(<App />);
    expect(await screen.findAllByText(/iniciar sesión/i)).not.toHaveLength(0);
  });
});
