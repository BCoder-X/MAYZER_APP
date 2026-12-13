import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useState } from 'react';

vi.mock('../src/services/index.js', () => ({
  PublicoService: {
    listarCiudades: vi.fn(() => Promise.resolve({ data: [{ id: 10, nombre: 'Palmira', departamento: 'Valle' }] })),
    listarCiudadesConSedes: vi.fn(() => Promise.resolve({ data: [{ id: 1, nombre: 'Palmira' }, { id: 2, nombre: 'Cali' }] })),
    listarSedes: vi.fn(() => Promise.resolve({ data: [{ id: 5, nombre: 'Sede Industrial' }] })),
    listarCursos: vi.fn(() => Promise.resolve({ data: [{ id: 1, nombre: 'Alturas', intensidad_horaria: 8 }] })),
    enviarSolicitud: vi.fn(() => Promise.resolve({ data: {} })),
  },
}));
import { PublicoService } from '../src/services/index.js';
import FormPublico from '../src/pages/public/FormPublico.jsx';
import SeccionTipo from '../src/components/public/SeccionTipo.jsx';
import AspCard from '../src/components/public/AspCard.jsx';
import Select from '../src/components/common/Select.jsx';
import { ASP_VACIO } from '../src/constants/index.js';

beforeEach(() => vi.clearAllMocks());

describe('Selector de perfil (radiogroup)', () => {
  function montar() {
    const onChange = vi.fn(); const onConfirm = vi.fn();
    const { rerender } = render(<SeccionTipo tipoEntidad="empresa" onChange={onChange} onConfirm={onConfirm} />);
    return { onChange, onConfirm, rerender };
  }
  it('expone radiogroup/radio con una sola opción tabulable', () => {
    montar();
    expect(screen.getByRole('radiogroup', { name: /tipo de perfil/i })).toBeInTheDocument();
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(3);   // empresa, institución e independiente
    expect(radios.filter(r => r.tabIndex === 0)).toHaveLength(1);
    expect(radios[0]).toHaveAttribute('aria-checked', 'true');
  });
  it('flechas ↓ → mueven hacia delante y ↑ ← hacia atrás, con vuelta', async () => {
    const { onChange } = montar();
    const [empresa] = screen.getAllByRole('radio');
    empresa.focus();
    await userEvent.keyboard('{ArrowDown}');  expect(onChange).toHaveBeenLastCalledWith('institucion');
    await userEvent.keyboard('{ArrowRight}'); expect(onChange).toHaveBeenLastCalledWith('persona');
    await userEvent.keyboard('{ArrowRight}'); expect(onChange).toHaveBeenLastCalledWith('empresa');   // da la vuelta
    await userEvent.keyboard('{ArrowUp}');    expect(onChange).toHaveBeenLastCalledWith('persona');
  });
  it('ofrece Empresa, Institución e Independiente; «Grupo SENA» ya no aparece', () => {
    montar();
    expect(screen.queryByText(/grupo sena/i)).toBeNull();
    expect(screen.getByRole('radio', { name: /institución/i })).toBeInTheDocument();
    expect(screen.getByText('Institución')).toBeInTheDocument();
    expect(screen.getByText('Persona independiente')).toBeInTheDocument();
  });
  it('desde la primera opción, ← da la vuelta a la última; Inicio/Fin saltan a los extremos', async () => {
    const { onChange } = montar();
    screen.getAllByRole('radio')[0].focus();
    await userEvent.keyboard('{ArrowLeft}'); expect(onChange).toHaveBeenLastCalledWith('persona');
    await userEvent.keyboard('{End}');       expect(onChange).toHaveBeenLastCalledWith('persona');
    await userEvent.keyboard('{Home}');      expect(onChange).toHaveBeenLastCalledWith('empresa');
  });
  it('Enter confirma la elección y avanza (onConfirm)', async () => {
    const { onConfirm } = montar();
    screen.getAllByRole('radio')[0].focus();
    await userEvent.keyboard('{Enter}');
    expect(onConfirm).toHaveBeenCalledWith('empresa');
  });
});

describe('Tarjeta de aspirante', () => {
  function montar(extra = {}) {
    const onChange = vi.fn();
    render(<AspCard asp={{ ...ASP_VACIO }} idx={1} onChange={onChange} onRemove={vi.fn()} canRemove onPdf={vi.fn()} {...extra} />);
    return { onChange };
  }
  it('la cabecera es un botón con aria-expanded que Enter y Espacio alternan una sola vez', async () => {
    montar();
    const toggle = screen.getByRole('button', { name: /^aspirante 2/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');       // idx 1 empieza plegada
    toggle.focus();
    await userEvent.keyboard('{Enter}'); expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard(' ');       expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });
  it('cada etiqueta está asociada a su campo (clic/lector de pantalla) y los obligatorios lo indican', async () => {
    montar();
    await userEvent.click(screen.getByRole('button', { name: /^aspirante 2/i }));
    for (const nombre of ['Número de documento', 'Primer nombre', 'Primer apellido', 'Fecha de nacimiento', 'Correo electrónico', 'Teléfono del contacto']) {
      expect(screen.getByLabelText(new RegExp(nombre, 'i'))).toBeInTheDocument();
    }
    expect(screen.getByLabelText(/primer nombre/i)).toHaveAttribute('aria-required', 'true');
    expect(screen.getByLabelText(/segundo nombre/i)).not.toHaveAttribute('aria-required');
    expect(screen.getByRole('combobox', { name: /nivel educativo/i })).toHaveAttribute('aria-required', 'true');
  });
  it('los botones solo-icono tienen nombre accesible', async () => {
    montar({ pdfFile: new File(['x'], 'c.pdf', { type: 'application/pdf' }) });
    await userEvent.click(screen.getByRole('button', { name: /^aspirante 2/i }));
    expect(screen.getByRole('button', { name: /quitar aspirante 2/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /quitar el pdf del aspirante 2/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /cambiar documento de identidad/i })).toBeInTheDocument();
  });
});

describe('Desplegable (Select) con teclado', () => {
  function Caja() {
    const [v, setV] = useState('');
    return (
      <>
        <Select aria-label="Ciudad" value={v} onChange={e => setV(e.target.value)}>
          <option value="">Elija…</option><option value="a">Armenia</option><option value="b">Bogotá</option>
        </Select>
        <button>siguiente</button>
      </>
    );
  }
  it('Escape cierra sin cambiar el valor y devuelve el foco', async () => {
    render(<Caja />);
    const c = screen.getByRole('combobox', { name: 'Ciudad' });
    c.focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Escape}');
    expect(c).toHaveAttribute('aria-expanded', 'false');
    expect(c).toHaveTextContent('Elija');
    expect(c).toHaveFocus();
  });
  it('Tab confirma la opción resaltada y sigue al siguiente control', async () => {
    render(<Caja />);
    screen.getByRole('combobox', { name: 'Ciudad' }).focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Tab}');
    expect(screen.getByRole('combobox')).toHaveTextContent('Armenia');
    expect(screen.getByRole('button', { name: 'siguiente' })).toHaveFocus();
  });
  it('← y → no cambian el valor (evita cambios sin querer)', async () => {
    render(<Caja />);
    const c = screen.getByRole('combobox', { name: 'Ciudad' });
    c.focus();
    await userEvent.keyboard('{ArrowRight}{ArrowLeft}');
    expect(c).toHaveTextContent('Elija');
    expect(c).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('Formulario público completo solo con teclado (jsdom)', () => {
  it('ciudad → sede → perfil → curso → aspirante → envío, con Enter/flechas/Tab, y errores enfocados', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><FormPublico /></MemoryRouter>);
    const k = (t) => user.keyboard(t);

    // Ciudad: ↓ abre, ↓ recorre, Enter elige; Tab → Continuar; Enter
    const ciudad = await screen.findByRole('combobox', { name: /ciudad/i });
    await waitFor(() => expect(PublicoService.listarCiudadesConSedes).toHaveBeenCalled());
    ciudad.focus(); await k('{ArrowDown}{ArrowDown}{ArrowDown}{Enter}');
    expect(ciudad).toHaveTextContent('Cali');
    await k('{Tab}{Enter}');
    // el foco pasa al título de la nueva pantalla (no se pierde en <body>)
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus());

    // Sede
    await k('{Tab}');
    const sede = screen.getByRole('combobox', { name: /sede/i });
    expect(sede).toHaveFocus();
    await waitFor(() => expect(PublicoService.listarSedes).toHaveBeenCalled());
    await k('{ArrowDown}{ArrowDown}{Enter}');
    expect(sede).toHaveTextContent('Sede Industrial');
    await k('{Tab}{Enter}');
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus());

    // Perfil: independiente con flechas, Enter confirma y avanza
    await waitFor(() => expect(screen.getByRole('radiogroup')).toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus());
    await k('{Tab}{ArrowUp}');                                     // Empresa → vuelta → Independiente
    expect(screen.getByRole('radio', { name: /independiente/i })).toHaveAttribute('aria-checked', 'true');
    await k('{Enter}');
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus());

    // Paso 2 (persona: solo ciudad y curso). Enter con el curso vacío → error enfocado en el campo
    await screen.findByRole('combobox', { name: /ciudad/i });
    const ciudadEmp = screen.getByRole('combobox', { name: /ciudad/i });
    ciudadEmp.focus(); await k('{ArrowDown}{ArrowDown}{Enter}');
    expect(ciudadEmp).toHaveTextContent('Palmira');
    await k('{Enter}');                                           // Enter sobre el desplegable abre; Escape no se necesita
    await k('{Escape}');
    const curso = screen.getByRole('combobox', { name: /curso/i });
    await waitFor(() => expect(PublicoService.listarCursos).toHaveBeenCalled());
    await k('{Tab}{Tab}');                                        // curso → Siguiente
    expect(screen.getByRole('button', { name: 'Siguiente' })).toHaveFocus();
    await k('{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent(/debe seleccionar un curso/i);
    await waitFor(() => expect(curso).toHaveFocus());
    expect(curso).toHaveAttribute('aria-invalid', 'true');
    await k('{ArrowDown}{ArrowDown}{Enter}');
    expect(curso).toHaveTextContent('Alturas');
    await k('{Tab}{Enter}');                                      // Siguiente

    // Paso 3: Enter con el formulario vacío → error en el primer campo (aspirante 1)
    const doc = await screen.findByLabelText(/número de documento/i);
    doc.focus(); await k('{Enter}');
    const nombre1 = screen.getByLabelText(/primer nombre/i);
    await waitFor(() => expect(nombre1).toHaveFocus());
    expect(screen.getByRole('alert')).toHaveTextContent(/primer nombre es obligatorio/i);

    // Llenar con el teclado: escribir y Tab entre campos
    doc.focus();
    await k('1234567{Tab}');                 // documento → nombre1
    await k('Juan{Tab}{Tab}');               // nombre1 → nombre2 → apellido1
    await k('Perez');
    const nivel = screen.getByRole('combobox', { name: /nivel educativo/i });
    nivel.focus(); await k('{ArrowDown}{ArrowDown}{ArrowDown}{Enter}');
    fireEvent.change(screen.getByLabelText(/fecha de nacimiento/i), { target: { value: '1995-03-15' } });
    screen.getByLabelText(/número de teléfono/i).focus(); await k('3001234567');
    screen.getByLabelText(/correo electrónico/i).focus(); await k('juan@correo.com');
    screen.getByLabelText(/nombre y apellidos del contacto/i).focus(); await k('Maria Lopez');
    screen.getByLabelText(/teléfono del contacto/i).focus(); await k('3109876543');
    // PDF: el botón se activa con Enter (abre el selector nativo; en jsdom se simula el archivo elegido)
    const subir = screen.getByRole('button', { name: /subir documento de identidad/i });
    subir.focus();
    const inputPdf = document.querySelector('input[type=file]');
    fireEvent.change(inputPdf, { target: { files: [new File(['%PDF'], 'cedula.pdf', { type: 'application/pdf' })] } });
    await screen.findByText(/cedula\.pdf/);

    // Enviar con Enter desde el botón
    const enviar = screen.getByRole('button', { name: /enviar solicitud/i });
    enviar.focus(); await k('{Enter}');
    await waitFor(() => expect(PublicoService.enviarSolicitud).toHaveBeenCalledTimes(1));
    const exito = await screen.findByRole('status');
    expect(exito).toHaveTextContent(/solicitud enviada/i);
    await waitFor(() => expect(exito).toHaveFocus());
    const fd = PublicoService.enviarSolicitud.mock.calls[0][0];
    const datos = JSON.parse(fd.get('data'));
    expect(datos).toMatchObject({ tipo_entidad: 'persona', sede_id: 5, ciudad_sede_id: 2, curso_id: '1' });
    expect(datos.aspirantes).toHaveLength(1);
    expect(fd.get('pdf_0')).toBeInstanceOf(File);
  });
});
