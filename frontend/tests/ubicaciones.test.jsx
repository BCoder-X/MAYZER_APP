import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

vi.mock('../src/services', () => ({
  UbicacionService: {
    listarPaises: vi.fn(), listarCiudades: vi.fn(),
    crearPais: vi.fn(), editarPais: vi.fn(), eliminarPais: vi.fn(),
    crearCiudad: vi.fn(), editarCiudad: vi.fn(), eliminarCiudad: vi.fn(),
  },
  CompaniaService: { listar: vi.fn(() => Promise.resolve({ data: [] })), moverCuenta: vi.fn() },
  AdminUsuarioService: { listar: vi.fn(), crear: vi.fn(), toggleEstado: vi.fn(), cambiarPassword: vi.fn(), editarNombre: vi.fn() },
}));
const toast = vi.fn();
vi.mock('../src/hooks/useToast.jsx', () => ({ useToast: () => toast }));

import Ubicaciones from '../src/pages/admin/Ubicaciones.jsx';
import Administradores from '../src/pages/admin/Administradores.jsx';
import { UbicacionService, AdminUsuarioService } from '../src/services';

const PAISES = [
  { id: 1, nombre: 'Colombia', total_ciudades: 2 },
  { id: 2, nombre: 'Ecuador', total_ciudades: 1 },
  { id: 3, nombre: 'Bolivia', total_ciudades: 0 },
];
const CIUDADES = [
  { id: 10, nombre: 'Palmira', departamento: 'Valle del Cauca', pais: 'Colombia', pais_id: 1, en_uso: 1 },
  { id: 11, nombre: 'Buga', departamento: 'Valle del Cauca', pais: 'Colombia', pais_id: 1, en_uso: 0 },
  { id: 12, nombre: 'Quito', departamento: 'Pichincha', pais: 'Ecuador', pais_id: 2, en_uso: 0 },
];

const elegir = async (nombreCampo, opcion) => {
  fireEvent.click(await screen.findByRole('combobox', { name: nombreCampo }));
  fireEvent.click(await screen.findByRole('option', { name: opcion }));
};

describe('Países y ciudades (panel del supervisor)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    UbicacionService.listarPaises.mockResolvedValue({ data: PAISES });
    UbicacionService.listarCiudades.mockResolvedValue({ data: CIUDADES });
  });

  it('lista países y ciudades; no deja eliminar lo que está en uso o tiene ciudades', async () => {
    render(<Ubicaciones />);
    expect(await screen.findByText('Palmira')).toBeTruthy();
    expect(screen.getAllByText('Colombia').length).toBeGreaterThan(0);
    // Orden: Colombia, Ecuador, Bolivia, Palmira, Buga, Quito
    const bloqueados = screen.getAllByRole('button', { name: 'Eliminar' }).map(b => b.disabled);
    expect(bloqueados).toEqual([true, true, false, true, false, false]);
  });

  it('el filtro por país muestra solo las ciudades de ese país', async () => {
    render(<Ubicaciones />);
    await screen.findByText('Palmira');
    await elegir('Filtrar ciudades por país', 'Ecuador');
    expect(screen.queryByText('Palmira')).toBeNull();
    expect(screen.getAllByText('Quito').length).toBeGreaterThan(0);
  });

  it('crear ciudad: el país se elige de una lista y se envía su identificador', async () => {
    UbicacionService.crearCiudad.mockResolvedValue({ data: {} });
    const { container } = render(<Ubicaciones />);
    await screen.findByText('Palmira');
    fireEvent.click(screen.getByRole('button', { name: 'Agregar ciudad' }));
    expect(container.querySelector('input[name="pais"], input[name="pais_id"]')).toBeNull();   // no es un campo de texto
    await elegir('País', 'Bolivia');
    fireEvent.change(screen.getByPlaceholderText('Ej: Palmira'), { target: { value: 'La Paz' } });
    fireEvent.change(screen.getByPlaceholderText('Ej: Valle del Cauca'), { target: { value: 'La Paz' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear ciudad' }));
    await waitFor(() => expect(UbicacionService.crearCiudad).toHaveBeenCalledWith({ pais_id: 3, nombre: 'La Paz', departamento: 'La Paz' }));
  });

  it('crear ciudad sin elegir país no llama al servidor', async () => {
    render(<Ubicaciones />);
    await screen.findByText('Palmira');
    fireEvent.click(screen.getByRole('button', { name: 'Agregar ciudad' }));
    fireEvent.change(screen.getByPlaceholderText('Ej: Palmira'), { target: { value: 'La Paz' } });
    fireEvent.change(screen.getByPlaceholderText('Ej: Valle del Cauca'), { target: { value: 'La Paz' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear ciudad' }));
    expect(UbicacionService.crearCiudad).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith('Selecciona un país', 'danger');
  });

  it('editar ciudad precarga país, ciudad y departamento', async () => {
    UbicacionService.editarCiudad.mockResolvedValue({ data: {} });
    render(<Ubicaciones />);
    await screen.findByText('Palmira');
    fireEvent.click(screen.getAllByRole('button', { name: 'Editar' })[5]);   // 3 países + Palmira, Buga, Quito → Quito
    expect(screen.getByDisplayValue('Quito')).toBeTruthy();
    expect(screen.getByDisplayValue('Pichincha')).toBeTruthy();
    fireEvent.change(screen.getByDisplayValue('Quito'), { target: { value: 'Quito DM' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(UbicacionService.editarCiudad).toHaveBeenCalledWith(12, { pais_id: 2, nombre: 'Quito DM', departamento: 'Pichincha' }));
  });

  it('crear país valida el nombre y lo envía limpio', async () => {
    UbicacionService.crearPais.mockResolvedValue({ data: {} });
    render(<Ubicaciones />);
    await screen.findByText('Palmira');
    fireEvent.click(screen.getByRole('button', { name: 'Agregar país' }));
    fireEvent.change(screen.getByPlaceholderText('Ej: Colombia'), { target: { value: '123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear país' }));
    expect(UbicacionService.crearPais).not.toHaveBeenCalled();
    fireEvent.change(screen.getByPlaceholderText('Ej: Colombia'), { target: { value: '  Perú ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear país' }));
    await waitFor(() => expect(UbicacionService.crearPais).toHaveBeenCalledWith('Perú'));
  });

  it('eliminar pide confirmación y llama al servicio', async () => {
    UbicacionService.eliminarCiudad.mockResolvedValue({ data: {} });
    render(<Ubicaciones />);
    await screen.findByText('Palmira');
    fireEvent.click(screen.getAllByRole('button', { name: 'Eliminar' })[4]);   // Buga
    expect(UbicacionService.eliminarCiudad).not.toHaveBeenCalled();
    // El botón «Eliminar» del diálogo de confirmación es el último que aparece en el documento.
    const botones = screen.getAllByRole('button', { name: 'Eliminar' });
    fireEvent.click(botones[botones.length - 1]);
    await waitFor(() => expect(UbicacionService.eliminarCiudad).toHaveBeenCalledWith(11));
  });
});

describe('Nuevo administrador (panel del superadministrador): país y ciudad en listas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    AdminUsuarioService.listar.mockResolvedValue({ data: [] });
    UbicacionService.listarPaises.mockResolvedValue({ data: PAISES });
    UbicacionService.listarCiudades.mockResolvedValue({ data: CIUDADES });
  });

  const abrir = async () => {
    const r = render(<Administradores />);
    fireEvent.click(await screen.findByRole('button', { name: 'Crear nuevo administrador' }));
    return r;
  };
  const campo = (c, nombre) => c.querySelector(`input[name="${nombre}"]`);

  it('país y ciudad son desplegables (no texto libre); la ciudad depende del país', async () => {
    const { container } = await abrir();
    await screen.findByRole('combobox', { name: 'País' });
    for (const n of ['pais', 'ciudad', 'departamento']) expect(campo(container, n)).toBeNull();
    // Colombia viene preseleccionada y solo ofrece sus ciudades.
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'País' }).textContent).toContain('Colombia'));
    fireEvent.click(screen.getByRole('combobox', { name: 'Ciudad' }));
    expect(await screen.findByRole('option', { name: 'Palmira (Valle del Cauca)' })).toBeTruthy();
    expect(screen.queryByRole('option', { name: 'Quito (Pichincha)' })).toBeNull();
    fireEvent.click(screen.getByRole('option', { name: 'Palmira (Valle del Cauca)' }));
    // Al cambiar de país se limpia la ciudad y se ofrecen las del nuevo país.
    await elegir('País', 'Ecuador');
    expect(screen.getByRole('combobox', { name: 'Ciudad' }).textContent).toContain('Selecciona una ciudad');
    fireEvent.click(screen.getByRole('combobox', { name: 'Ciudad' }));
    expect(await screen.findByRole('option', { name: 'Quito (Pichincha)' })).toBeTruthy();
  });

  it('sin país elegido la ciudad está deshabilitada', async () => {
    UbicacionService.listarPaises.mockResolvedValue({ data: PAISES.filter(p => p.nombre !== 'Colombia') });
    await abrir();
    const ciudad = await screen.findByRole('combobox', { name: 'Ciudad' });
    expect(ciudad.disabled).toBe(true);
  });

  it('un país sin ciudades lo explica', async () => {
    await abrir();
    await elegir('País', 'Bolivia');
    expect(await screen.findByText(/no tiene ciudades/i)).toBeTruthy();
  });

  it('exige elegir la ciudad y envía ciudad_id al crear', async () => {
    AdminUsuarioService.crear.mockResolvedValue({ data: {} });
    const { container } = await abrir();
    await screen.findByRole('combobox', { name: 'País' });
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'País' }).textContent).toContain('Colombia'));
    const llenar = (n, v) => fireEvent.change(campo(container, n), { target: { value: v } });
    llenar('sede_nombre', 'Sede Prueba'); llenar('direccion', 'Calle 1 # 2-3'); llenar('telefono', '6021234567'); llenar('sede_email', 'sede@x.co');
    llenar('nombre_completo', 'Ana Perez'); llenar('nombre_usuario', 'ana.perez'); llenar('email', 'ana@x.co'); llenar('contrasena', 'ClaveSegura1');
    fireEvent.click(screen.getByRole('button', { name: 'Crear administrador y sede' }));
    expect(AdminUsuarioService.crear).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith('Selecciona el país y la ciudad de la sede', 'danger');
    await elegir('Ciudad', 'Buga (Valle del Cauca)');
    fireEvent.click(screen.getByRole('button', { name: 'Crear administrador y sede' }));
    await waitFor(() => expect(AdminUsuarioService.crear).toHaveBeenCalledTimes(1));
    expect(AdminUsuarioService.crear.mock.calls[0][0].sede).toEqual({
      ciudad_id: 11, nombre: 'Sede Prueba', direccion: 'Calle 1 # 2-3', telefono: '6021234567', email: 'sede@x.co',
    });
  });
});
