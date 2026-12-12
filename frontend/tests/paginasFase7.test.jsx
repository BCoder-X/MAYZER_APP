import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

vi.mock('../src/hooks/useAuth.jsx', () => ({ useAuth: vi.fn() }));
import { useAuth } from '../src/hooks/useAuth.jsx';
vi.mock('../src/services', () => ({
  ContactoPublicoService: { planes: vi.fn(() => Promise.resolve({ data: { planes: [] } })) },
}));
import Landing from '../src/pages/public/Landing.jsx';
import PublicLayout from '../src/components/public/PublicLayout.jsx';
import AcercaDe from '../src/pages/admin/AcercaDe.jsx';
import { VERSION_APP } from '../src/config/acercaDe.js';
import pkg from '../package.json';

function montarLanding(usuario = null) {
  useAuth.mockReturnValue({ usuario });
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route element={<PublicLayout />}><Route path="/" element={<Landing />} /></Route>
        <Route path="/login" element={<div>PAGINA LOGIN</div>} />
        <Route path="/solicitud" element={<div>PAGINA FORMULARIO</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('Página de inicio pública', () => {
  it('muestra los dos botones principales con los destinos existentes', () => {
    montarLanding();
    const login = screen.getAllByRole('link', { name: /iniciar sesión/i });
    const solicitud = screen.getAllByRole('link', { name: /solicítalo aquí/i });
    expect(login.length).toBeGreaterThan(0);
    expect(solicitud.length).toBeGreaterThan(0);
    login.forEach(a => expect(a).toHaveAttribute('href', '/login'));
    solicitud.forEach(a => expect(a).toHaveAttribute('href', '/solicitud'));
  });
  it('presenta funcionalidades y tiene un único h1', () => {
    montarLanding();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/gestión de cursos/i)).toBeInTheDocument();
    expect(screen.getAllByText(/supervisión empresarial/i).length).toBeGreaterThan(0);
  });
  it('sin sesión no ofrece «Ir a mi panel»; con sesión sí', () => {
    const { unmount } = montarLanding();
    expect(screen.queryByRole('link', { name: /ir a mi panel/i })).toBeNull();
    unmount();
    montarLanding({ rol_id: 1 });
    expect(screen.getByRole('link', { name: /ir a mi panel/i })).toHaveAttribute('href', '/inicio');
  });
});

describe('Página «Acerca de»', () => {
  it('muestra la versión de lanzamiento (mayzerVersion) y las secciones requeridas', () => {
    render(<AcercaDe />);
    expect(VERSION_APP).toBe(pkg.mayzerVersion);
    expect(screen.getAllByText(new RegExp(pkg.mayzerVersion.replace(/\./g, '\\.'))).length).toBeGreaterThan(0);
    for (const t of [/sobre mayzer/i, /funcionalidades principales/i, /tecnologías utilizadas/i,
      /versión y autoría/i, /política de privacidad/i, /condiciones de uso/i,
      /derechos de los titulares/i, /contacto: consultas/i]) {
      expect(screen.getByRole('heading', { name: t })).toBeInTheDocument();
    }
  });
  it('no inventa contactos: los datos sin confirmar salen como pendientes y no hay mailto/tel', () => {
    const { container } = render(<AcercaDe />);
    expect(screen.getAllByText(/pendiente de confirmar/i).length).toBeGreaterThan(5);
    expect(container.querySelector('a[href^="mailto:"], a[href^="tel:"]')).toBeNull();
    expect(screen.getByRole('note')).toHaveTextContent(/no constituye una política definitiva/i);
  });
});
