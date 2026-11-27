import { describe, it, expect, vi } from 'vitest';
import { render, screen, within, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import Select from '../src/components/common/Select.jsx';
import ResponsiveTable from '../src/components/common/ResponsiveTable.jsx';

function Demo({ onCambio = () => {}, inicial = '', disabled = false }) {
  const [v, setV] = useState(inicial);
  return (
    <div className="form-group">
      <label>Curso</label>
      <Select name="curso" value={v} onChange={e => { setV(e.target.value); onCambio(e); }} disabled={disabled}>
        <option value="">-- Selecciona --</option>
        <optgroup label="Seguridad">
          <option value="1">Alturas ({40}h)</option>
          <option value="2" disabled>Espacios confinados</option>
        </optgroup>
        <option value={3}>Primeros auxilios</option>
      </Select>
    </div>
  );
}

describe('Select', () => {
  it('muestra el texto de la opción vacía como marcador y se nombra con su <label>', () => {
    render(<Demo />);
    const t = screen.getByRole('combobox', { name: 'Curso' });
    expect(t).toHaveTextContent('-- Selecciona --');
    expect(t).toHaveAttribute('aria-expanded', 'false');
  });

  it('abre, lista opciones y grupos, y elige con el mismo contrato de evento que <select>', async () => {
    const onCambio = vi.fn();
    render(<Demo onCambio={onCambio} />);
    await userEvent.click(screen.getByRole('combobox'));
    const lista = screen.getByRole('listbox');
    expect(within(lista).getByText('Seguridad')).toBeInTheDocument();
    expect(within(lista).getAllByRole('option')).toHaveLength(4);
    await userEvent.click(within(lista).getByRole('option', { name: /Alturas/ }));
    expect(onCambio).toHaveBeenCalledWith(expect.objectContaining({ target: { name: 'curso', id: undefined, value: '1' } }));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('combobox')).toHaveTextContent('Alturas (40h)');
  });

  it('las opciones deshabilitadas no se pueden elegir', async () => {
    const onCambio = vi.fn();
    render(<Demo onCambio={onCambio} />);
    await userEvent.click(screen.getByRole('combobox'));
    const op = screen.getByRole('option', { name: /Espacios confinados/ });
    expect(op).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(op);
    expect(onCambio).not.toHaveBeenCalled();
  });

  it('marca la opción seleccionada y los valores numéricos se entregan como texto', async () => {
    const onCambio = vi.fn();
    render(<Demo onCambio={onCambio} inicial="3" />);
    await userEvent.click(screen.getByRole('combobox'));
    expect(screen.getByRole('option', { name: 'Primeros auxilios' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(screen.getByRole('option', { name: /Alturas/ }));
    expect(onCambio.mock.calls[0][0].target.value).toBe('1');
  });

  it('teclado: flechas saltan opciones deshabilitadas, Enter elige y Escape cierra', async () => {
    const onCambio = vi.fn();
    render(<Demo onCambio={onCambio} />);
    screen.getByRole('combobox').focus();
    await userEvent.keyboard('{ArrowDown}');            // abre
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}'); // vacía → Alturas → (salta la deshabilitada) → Primeros auxilios
    await userEvent.keyboard('{Enter}');
    expect(onCambio.mock.calls[0][0].target.value).toBe('3');
    await userEvent.keyboard('{ArrowDown}{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('se cierra al pulsar fuera y no se abre si está deshabilitado', async () => {
    const { rerender } = render(<div><span>fuera</span><Demo /></div>);
    await userEvent.click(screen.getByRole('combobox'));
    await userEvent.click(screen.getByText('fuera'));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    rerender(<div><span>fuera</span><Demo disabled /></div>);
    expect(screen.getByRole('combobox')).toBeDisabled();
  });

  it('en pantallas móviles usa la hoja inferior con título y botón de cerrar', async () => {
    const original = window.matchMedia;
    window.matchMedia = (q) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} });
    try {
      render(<Demo />);
      await userEvent.click(screen.getByRole('combobox'));
      const hoja = document.querySelector('.ui-select-hoja');
      expect(hoja).toBeInTheDocument();
      expect(within(hoja).getByText('Curso')).toBeInTheDocument();
      await userEvent.click(within(hoja).getByRole('button', { name: 'Cerrar' }));
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    } finally { window.matchMedia = original; }
  });

  it('con nativoMovil, en móvil usa el <select> del sistema y entrega el mismo evento', async () => {
    const original = window.matchMedia;
    window.matchMedia = (q) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} });
    const cambios = [];
    function Nativo() {
      const [v, setV] = useState('');
      return (
        <div className="form-group">
          <label>Ciudad</label>
          <Select nativoMovil name="ciudad" value={v} onChange={e => { cambios.push(e.target.value); setV(e.target.value); }}>
            <option value="">Seleccione la ciudad...</option>
            <option value="7">Palmira</option>
            <option value="8">Cali</option>
          </Select>
        </div>
      );
    }
    try {
      render(<Nativo />);
      const campo = document.querySelector('select.ui-select-nativo-campo');
      expect(campo).toBeInTheDocument();
      expect(document.querySelector('.ui-select-hoja')).not.toBeInTheDocument();
      await userEvent.selectOptions(campo, '8');
      expect(cambios).toEqual(['8']);
      expect(document.querySelector('.ui-select-valor')).toHaveTextContent('Cali');
    } finally { window.matchMedia = original; }
  });

  it('no falla al recibir resize/scroll con el menú abierto (el target de resize es window)', async () => {
    const errores = [];
    const capturar = (ev) => { errores.push(ev.message); ev.preventDefault(); };
    window.addEventListener('error', capturar);
    render(<Demo />);
    await userEvent.click(screen.getByRole('combobox', { name: 'Curso' }));
    act(() => { window.dispatchEvent(new Event('resize')); window.dispatchEvent(new Event('scroll')); document.dispatchEvent(new Event('scroll')); });
    window.removeEventListener('error', capturar);
    expect(errores).toEqual([]);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });

  it('el filtro compacto conserva la clase de tamaño propia', () => {
    render(<Select className="filter-input miClase" value="" onChange={() => {}}><option value="">Todos</option></Select>);
    const raiz = screen.getByRole('combobox').parentElement;
    expect(raiz).toHaveClass('ui-select', 'ui-select-sm', 'miClase');
    expect(raiz).not.toHaveClass('filter-input');
  });
});

describe('ResponsiveTable', () => {
  it('copia el encabezado de cada columna a data-label (respetando colSpan) para la vista de tarjetas', () => {
    render(
      <ResponsiveTable>
        <table>
          <thead><tr><th></th><th>Nombre</th><th>Estado</th></tr></thead>
          <tbody>
            <tr><td>x</td><td>Ana</td><td>Activo</td></tr>
            <tr><td colSpan={3}>Detalle expandido</td></tr>
          </tbody>
        </table>
      </ResponsiveTable>
    );
    expect(screen.getByText('Ana')).toHaveAttribute('data-label', 'Nombre');
    expect(screen.getByText('Activo')).toHaveAttribute('data-label', 'Estado');
    expect(screen.getByText('x')).toHaveAttribute('data-label', '');
    expect(screen.getByText('Detalle expandido')).toHaveAttribute('data-label', '');
    expect(document.querySelector('.ui-table-wrap')).toHaveClass('ui-table-stack');
  });

  it('actualiza las etiquetas cuando cambian las filas', () => {
    const T = ({ filas }) => (
      <ResponsiveTable mode="scroll" minWidth={400}>
        <table><thead><tr><th>Col</th></tr></thead><tbody>{filas.map(f => <tr key={f}><td>{f}</td></tr>)}</tbody></table>
      </ResponsiveTable>
    );
    const { rerender } = render(<T filas={['a']} />);
    rerender(<T filas={['a', 'b']} />);
    expect(screen.getByText('b')).toHaveAttribute('data-label', 'Col');
    expect(document.querySelector('.ui-table-wrap')).toHaveClass('ui-table-scroll');
    expect(document.querySelector('.ui-table-wrap').style.getPropertyValue('--ui-table-min')).toBe('400px');
  });
});
