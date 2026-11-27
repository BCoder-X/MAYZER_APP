import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';

const { svc, toast } = vi.hoisted(() => ({
  svc: { listar: vi.fn(), recientes: vi.fn(), crear: vi.fn(), activar: vi.fn(), desactivar: vi.fn(), eliminar: vi.fn() },
  toast: vi.fn(),
}));
vi.mock('../src/services/index.js', () => ({ LugarService: svc }));
vi.mock('../src/hooks/useToast.jsx', () => ({ useToast: () => toast }));

import SelectorLugar from '../src/components/grupos/SelectorLugar.jsx';

const L = (id, nombre, extra = {}) => ({ id, nombre, activo: 1, capacidad: null, total_eventos: 0, total_grupos: 0, ultimo_uso: null, ...extra });

// Simula el formulario de evento: el título debe sobrevivir a las acciones del selector.
function Form({ inicial = '', original = null }) {
  const [lugar, setLugar] = useState(inicial);
  const [titulo, setTitulo] = useState('Clase de alturas');
  return (
    <div>
      <input aria-label="titulo" value={titulo} onChange={e => setTitulo(e.target.value)} />
      <SelectorLugar value={lugar} onChange={setLugar} lugarOriginalId={original} />
      <span data-testid="lugar">{lugar}</span>
    </div>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  svc.listar.mockResolvedValue({ data: [L(1, 'Aula 1'), L(2, 'Aula 2', { capacidad: 30 }), L(3, 'Taller', { activo: 0, total_eventos: 2 })] });
  svc.recientes.mockResolvedValue({ data: [L(2, 'Aula 2', { ultimo_uso: '2026-10-01' })] });
});

describe('SelectorLugar', () => {
  it('muestra carga y luego recientes; elegir un reciente selecciona el lugar', async () => {
    render(<Form />);
    expect(screen.getByRole('status')).toHaveTextContent(/cargando/i);
    const chip = await screen.findByRole('button', { name: 'Aula 2' });
    await userEvent.click(chip);
    expect(screen.getByTestId('lugar')).toHaveTextContent('2');
    expect(chip).toHaveAttribute('aria-pressed', 'true');
  });

  it('no ofrece lugares desactivados en el selector', async () => {
    render(<Form />);
    await userEvent.click(await screen.findByRole('combobox', { name: 'Lugar' }));
    const lista = await screen.findByRole('listbox');
    expect(within(lista).queryByText(/Taller/)).not.toBeInTheDocument();
    expect(within(lista).getByText(/Aula 1/)).toBeInTheDocument();
  });

  it('muestra el lugar actual aunque esté desactivado (edición)', async () => {
    render(<Form inicial="3" original={3} />);
    const select = await screen.findByRole('combobox', { name: 'Lugar' });
    expect(select).toHaveTextContent('Taller (desactivado)');
  });

  it('crea un lugar nuevo, lo selecciona y conserva el resto del formulario', async () => {
    svc.crear.mockResolvedValue({ data: L(9, 'Sala Nueva', { capacidad: 12 }) });
    render(<Form />);
    await userEvent.click(await screen.findByRole('button', { name: /\+ nuevo lugar/i }));
    await userEvent.type(screen.getByLabelText('Nombre del lugar'), 'Sala Nueva');
    await userEvent.type(screen.getByLabelText('Capacidad'), '12');
    await userEvent.click(screen.getByRole('button', { name: /añadir al catálogo/i }));
    expect(svc.crear).toHaveBeenCalledWith({ nombre: 'Sala Nueva', direccion: null, capacidad: '12' });
    expect(await screen.findByRole('button', { name: /\+ nuevo lugar/i })).toBeInTheDocument();
    expect(screen.getByTestId('lugar')).toHaveTextContent('9');
    expect(screen.getByLabelText('titulo')).toHaveValue('Clase de alturas');
  });

  it('cancelar la creación no cambia la selección ni el formulario', async () => {
    render(<Form inicial="1" />);
    await userEvent.click(await screen.findByRole('button', { name: /\+ nuevo lugar/i }));
    await userEvent.type(screen.getByLabelText('Nombre del lugar'), 'Algo');
    await userEvent.click(screen.getByRole('button', { name: /^cancelar$/i }));
    expect(svc.crear).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Nombre del lugar')).not.toBeInTheDocument();
    expect(screen.getByTestId('lugar')).toHaveTextContent('1');
    expect(screen.getByLabelText('titulo')).toHaveValue('Clase de alturas');
  });

  it('valida nombre vacío sin llamar al servidor', async () => {
    render(<Form />);
    await userEvent.click(await screen.findByRole('button', { name: /\+ nuevo lugar/i }));
    await userEvent.click(screen.getByRole('button', { name: /añadir al catálogo/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/escribe el nombre/i);
    expect(svc.crear).not.toHaveBeenCalled();
  });

  it('duplicado: muestra el error y permite usar el lugar existente', async () => {
    svc.crear.mockRejectedValue({ response: { status: 409, data: { error: 'Ya existe un lugar llamado «Aula 1» en esta sede', existente: { id: 1, nombre: 'Aula 1', activo: true } } } });
    render(<Form />);
    await userEvent.click(await screen.findByRole('button', { name: /\+ nuevo lugar/i }));
    await userEvent.type(screen.getByLabelText('Nombre del lugar'), 'aula 1');
    await userEvent.click(screen.getByRole('button', { name: /añadir al catálogo/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/ya existe/i);
    await userEvent.click(screen.getByRole('button', { name: /usar «aula 1»/i }));
    expect(screen.getByTestId('lugar')).toHaveTextContent('1');
  });

  it('error de carga con opción de reintentar', async () => {
    svc.listar.mockRejectedValueOnce({ response: { data: { error: 'Error al cargar lugares' } } });
    render(<Form />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/error al cargar lugares/i);
    await userEvent.click(screen.getByRole('button', { name: /reintentar/i }));
    expect(await screen.findByRole('combobox', { name: 'Lugar' })).toBeInTheDocument();
  });

  it('catálogo completo: lista inactivos y bloquea eliminar lugares con historial', async () => {
    render(<Form />);
    await userEvent.click(await screen.findByRole('button', { name: /ver catálogo completo/i }));
    const dialogo = await screen.findByRole('dialog', { name: /catálogo de lugares/i });
    expect(within(dialogo).getByText('Taller')).toBeInTheDocument();
    const fila = within(dialogo).getByText('Taller').closest('tr');
    expect(within(fila).getByRole('button', { name: 'Eliminar' })).toBeDisabled();
    const filaLibre = within(dialogo).getByText('Aula 1').closest('tr');
    expect(within(filaLibre).getByRole('button', { name: 'Eliminar' })).toBeEnabled();
  });

  it('eliminar pide confirmación y respeta la respuesta del backend', async () => {
    svc.eliminar.mockResolvedValue({ data: {} });
    render(<Form />);
    await userEvent.click(await screen.findByRole('button', { name: /ver catálogo completo/i }));
    const dialogo = await screen.findByRole('dialog', { name: /catálogo de lugares/i });
    const fila = within(dialogo).getByText('Aula 1').closest('tr');
    await userEvent.click(within(fila).getByRole('button', { name: 'Eliminar' }));
    expect(svc.eliminar).not.toHaveBeenCalled();
    expect(screen.getByText(/eliminar definitivamente «aula 1»/i)).toBeInTheDocument();
    const botones = screen.getAllByRole('button', { name: 'Eliminar' });
    await userEvent.click(botones[botones.length - 1]);
    expect(svc.eliminar).toHaveBeenCalledWith(1);
  });
});
