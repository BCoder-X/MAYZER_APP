import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import { SkeletonTabla, SkeletonLineas, SkeletonPanel, SkeletonPagina } from '../src/components/common/Skeleton.jsx';

vi.mock('../src/services', () => ({
  UbicacionService: { listarPaises: vi.fn(), listarCiudades: vi.fn(), crearPais: vi.fn(), editarPais: vi.fn(), eliminarPais: vi.fn(), crearCiudad: vi.fn(), editarCiudad: vi.fn(), eliminarCiudad: vi.fn() },
  AdminUsuarioService: { listar: vi.fn(), crear: vi.fn(), toggleEstado: vi.fn(), cambiarPassword: vi.fn(), editarNombre: vi.fn() },
}));
vi.mock('../src/hooks/useToast.jsx', () => ({ useToast: () => vi.fn() }));
import Ubicaciones from '../src/pages/admin/Ubicaciones.jsx';
import Administradores from '../src/pages/admin/Administradores.jsx';
import { UbicacionService, AdminUsuarioService } from '../src/services';

const SRC = path.join(__dirname, '../src');
const leer = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8');

describe('componentes Skeleton', () => {
  it('SkeletonTabla: encabezado + filas × columnas, anunciado como «cargando» y bloques decorativos', () => {
    const { container } = render(<SkeletonTabla filas={3} columnas={4} etiqueta="Cargando aspirantes..." />);
    const estado = screen.getByRole('status');
    expect(estado).toHaveAttribute('aria-busy', 'true');
    expect(within(estado).getByText('Cargando aspirantes...')).toBeInTheDocument();
    expect(container.querySelectorAll('[data-sk="fila"]')).toHaveLength(3);
    expect(container.querySelectorAll('[data-sk="encabezado"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-sk="fila"]')[0].querySelectorAll('.sk')).toHaveLength(4);
    container.querySelectorAll('.sk').forEach(b => expect(b).toHaveAttribute('aria-hidden', 'true'));
    expect(container.querySelector('.spinner')).toBeNull();
  });

  it('SkeletonLineas: n líneas y la última más corta', () => {
    const { container } = render(<SkeletonLineas n={5} etiqueta="Cargando tu perfil…" />);
    const lineas = container.querySelectorAll('.sk');
    expect(lineas).toHaveLength(5);
    expect(lineas[4].style.width).toBe('45%');
    expect(lineas[0].style.width).not.toBe('45%');
    expect(screen.getByRole('status')).toHaveTextContent('Cargando tu perfil…');
  });

  it('SkeletonPanel: tarjetas de estadísticas y dos tarjetas con la estructura del panel real', () => {
    const { container } = render(<SkeletonPanel etiqueta="Cargando panel..." tarjetas={4} />);
    expect(container.querySelectorAll('.stat-grid > .stat-card')).toHaveLength(4);
    expect(container.querySelectorAll('.section-two > .card')).toHaveLength(2);
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
  });

  it('SkeletonPagina: título y tarjeta; es estable (sin azar) entre renders', () => {
    const a = render(<SkeletonPagina />).container.innerHTML;
    document.body.innerHTML = '';
    const b = render(<SkeletonPagina />).container.innerHTML;
    expect(a).toBe(b);
    expect(a).toContain('role="status"');
  });
});

describe('las páginas muestran el esqueleto mientras cargan y lo reemplazan por el contenido', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('Países y ciudades', async () => {
    let resolver;
    UbicacionService.listarPaises.mockReturnValue(new Promise(r => { resolver = r; }));
    UbicacionService.listarCiudades.mockResolvedValue({ data: [] });
    render(<Ubicaciones />);
    expect(screen.getAllByRole('status').length).toBeGreaterThan(0);
    expect(document.querySelector('.spinner')).toBeNull();
    resolver({ data: [{ id: 1, nombre: 'Colombia', total_ciudades: 0 }] });
    expect(await screen.findByText('Colombia')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryAllByRole('status')).toHaveLength(0));
  });

  it('Administradores', async () => {
    let resolver;
    AdminUsuarioService.listar.mockReturnValue(new Promise(r => { resolver = r; }));
    render(<Administradores />);
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
    resolver({ data: [] });
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
  });
});

describe('contrato del CSS y de las pantallas', () => {
  const css = leer('styles/skeleton.css');
  it('respeta prefers-reduced-motion y evita el parpadeo (aparece tras 150 ms)', () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*\.sk\s*\{\s*animation:\s*none/);
    expect(css).toMatch(/\.sk-wrap\s*\{[^}]*animation:\s*sk-aparecer[^}]*150ms/);
  });
  it('global.css importa los estilos del esqueleto', () => {
    expect(leer('styles/global.css')).toContain("@import './skeleton.css';");
  });
  it('las pantallas de listado y detalle ya no usan el spinner para la carga inicial de datos', () => {
    for (const f of ['pages/admin/Aspirantes.jsx', 'pages/admin/Solicitudes.jsx', 'pages/admin/Grupos.jsx', 'pages/admin/Inicio.jsx',
      'pages/admin/Reportes.jsx', 'pages/admin/Administradores.jsx', 'pages/admin/Ubicaciones.jsx', 'pages/admin/Respaldos.jsx',
      'components/aspirantes/ModalDetalle.jsx', 'components/instructores/ModalHistorialInstructor.jsx',
      'components/solicitudes/ModalSolicitud.jsx', 'components/layout/ModalPerfil.jsx']) {
      const t = leer(f);
      expect(t, f).toMatch(/Skeleton(Tabla|Panel|Lineas)/);
      expect(t, f).not.toContain('className="loading-wrap"');
    }
  });
});
