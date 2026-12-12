/**
 * tests/comercial.test.jsx — Relanzamiento comercial 2.x: insignia de perfil, planes, footer, contacto,
 * supervisión del gerente y permisos de las rutas nuevas.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

vi.mock('../src/services', () => ({
  ContactoPublicoService: { planes: vi.fn(), comercial: vi.fn(), soporte: vi.fn() },
  CompaniaService: { miCompania: vi.fn(), detalleCuenta: vi.fn(), listar: vi.fn() },
  PerfilService: { obtener: vi.fn() },
}));
import { ContactoPublicoService, CompaniaService } from '../src/services';
import PerfilBadge from '../src/components/common/PerfilBadge.jsx';
import { rolEtiqueta, contextoCuenta } from '../src/utils/perfilCuenta.js';
import Planes from '../src/components/public/Planes.jsx';
import PublicFooter, { COLUMNAS_FOOTER, CONTACTO_FOOTER } from '../src/components/public/PublicFooter.jsx';
import Contacto from '../src/pages/public/Contacto.jsx';
import InicioGerente from '../src/pages/admin/InicioGerente.jsx';

const PLANES = [
  { codigo: 'PROFESIONAL', nombre: 'Profesional', segmento: 'B2C', precioMensual: 79900, cuentas: 1, precioPorCuenta: 79900, maxInstructores: 2, maxCursos: 3 },
  { codigo: 'INSTITUCIONAL', nombre: 'Institucional', segmento: 'B2B', precioMensual: 179900, cuentas: 1, precioPorCuenta: 179900, maxInstructores: null, maxCursos: null },
  { codigo: 'EMPRESARIAL', nombre: 'Empresarial', segmento: 'B2B', precioMensual: 799500, cuentas: 5, precioPorCuenta: 159900, maxInstructores: null, maxCursos: null },
  { codigo: 'EMPRESARIAL_PLUS', nombre: 'Empresarial Plus', segmento: 'B2B', precioMensual: 1499000, cuentas: 10, precioPorCuenta: 149900, maxInstructores: null, maxCursos: null },
  { codigo: 'CORPORATIVO', nombre: 'Corporativo', segmento: 'B2B', precioMensual: 2798000, cuentas: 20, precioPorCuenta: 139900, maxInstructores: null, maxCursos: null },
];
const norm = (t) => t.replace(/[\u00a0\u202f]/g, ' ');

beforeEach(() => { vi.clearAllMocks(); ContactoPublicoService.planes.mockResolvedValue({ data: { planes: PLANES } }); });

describe('Perfil Profesional / Empresarial', () => {
  it('la insignia muestra el tipo recibido del backend y nada si no hay tipo', () => {
    const a = render(<PerfilBadge tipo="PROFESIONAL" />);
    expect(screen.getByText('Profesional')).toBeInTheDocument();
    a.unmount();
    const b = render(<PerfilBadge tipo="EMPRESARIAL" />);
    expect(screen.getByText('Empresarial')).toBeInTheDocument();
    b.unmount();
    const c = render(<PerfilBadge tipo={null} />);
    expect(c.container).toBeEmptyDOMElement();
  });
  it('distingue gerente, administrador institucional, profesional independiente, instructor y supervisor', () => {
    expect(rolEtiqueta({ rol_id: 4 })).toBe('Gerente empresarial');
    expect(rolEtiqueta({ rol_id: 1, tipo_cuenta: 'EMPRESARIAL' })).toBe('Administrador institucional');
    expect(rolEtiqueta({ rol_id: 1, tipo_cuenta: 'PROFESIONAL' })).toBe('Profesional independiente');
    expect(rolEtiqueta({ rol_id: 2 })).toBe('Instructor');
    expect(rolEtiqueta({ rol_id: 3 })).toBe('Supervisor de plataforma');
  });
  it('contexto: compañía, cuenta institucional y plan', () => {
    expect(contextoCuenta({ compania_nombre: 'ACME', sede_nombre: 'Sede Norte', plan_nombre: 'Empresarial' }).map(f => f.clave))
      .toEqual(['Compañía', 'Cuenta institucional', 'Plan']);
  });
});

describe('Planes y precios', () => {
  it('muestra B2C y B2B con los precios y el precio por cuenta del backend', async () => {
    render(<MemoryRouter><Planes /></MemoryRouter>);
    await screen.findByRole('heading', { name: /profesional independiente/i });
    expect(norm(document.getElementById('b2c').textContent)).toContain('$ 79.900');
    const filas = screen.getAllByRole('row').filter(r => r.dataset.plan);
    expect(filas.map(r => r.dataset.plan)).toEqual(['INSTITUCIONAL', 'EMPRESARIAL', 'EMPRESARIAL_PLUS', 'CORPORATIVO']);
    const emp = norm(filas[1].textContent);
    expect(emp).toContain('799.500'); expect(emp).toContain('159.900'); expect(emp).toContain('5');
    expect(norm(filas[3].textContent)).toContain('2.798.000');
    expect(screen.getByText(/hasta 2 instructores/i)).toBeInTheDocument();
    expect(screen.getByText(/hasta 3 cursos activos/i)).toBeInTheDocument();
    expect(screen.getByText(/valores de referencia/i)).toBeInTheDocument();
    expect(screen.getByText(/no realiza cobros en línea/i)).toBeInTheDocument();
  });
  it('los botones comerciales llevan al contacto comercial con el plan y el motivo (no hay cobro)', async () => {
    render(<MemoryRouter><Planes /></MemoryRouter>);
    await screen.findByRole('heading', { name: /profesional independiente/i });
    const fila = screen.getAllByRole('row').find(r => r.dataset.plan === 'EMPRESARIAL');
    expect(within(fila).getByRole('link', { name: 'Contratar' })).toHaveAttribute('href', '/contacto?tipo=comercial&motivo=CONTRATACION&plan=EMPRESARIAL#formulario');
    expect(within(fila).getByRole('link', { name: 'Solicitar información' })).toHaveAttribute('href', '/contacto?tipo=comercial&motivo=INFORMACION&plan=EMPRESARIAL#formulario');
    expect(screen.getByRole('link', { name: 'Contactar con ventas' })).toHaveAttribute('href', '/contacto?tipo=comercial&motivo=COTIZACION#formulario');
    for (const a of screen.getAllByRole('link')) expect(a.getAttribute('href')).toMatch(/^\/contacto/);
  });
  it('si el backend falla muestra el error y permite reintentar', async () => {
    ContactoPublicoService.planes.mockRejectedValueOnce(new Error('red'));
    render(<MemoryRouter><Planes /></MemoryRouter>);
    expect(await screen.findByRole('alert')).toHaveTextContent(/no pudimos cargar los planes/i);
    await userEvent.click(screen.getByRole('button', { name: /reintentar/i }));
    expect(await screen.findByRole('heading', { name: /profesional independiente/i })).toBeInTheDocument();
  });
});

describe('Footer', () => {
  it('tiene todas las secciones y separa «Comprar MAYZER» de «Reportar un problema»', () => {
    render(<MemoryRouter><PublicFooter /></MemoryRouter>);
    for (const t of ['Plataforma', 'Empresa', 'Ayuda y soporte', 'Contacto comercial', 'Comprar MAYZER', 'Reportar un problema']) {
      expect(screen.getAllByRole('heading', { name: t }).length).toBeGreaterThan(0);
    }
    expect(screen.getAllByText(/gestión integral de cursos/i).length).toBeGreaterThan(0);
    for (const t of ['Solicitud de información', 'Cotizaciones empresariales', 'Contratación de cuentas', 'Solicitud de demostración']) {
      expect(screen.getByRole('link', { name: t }).getAttribute('href')).toMatch(/tipo=comercial/);
    }
    for (const t of ['Problemas de acceso', 'Errores de funcionamiento', 'Incidentes técnicos', 'Consultas de soporte']) {
      expect(screen.getByRole('link', { name: t }).getAttribute('href')).toMatch(/tipo=soporte/);
    }
    expect(screen.getByRole('link', { name: /política de privacidad/i })).toHaveAttribute('href', '/ayuda#privacidad');
    expect(screen.getByRole('link', { name: /términos y condiciones/i })).toHaveAttribute('href', '/ayuda#condiciones');
    expect(screen.getByText(/pendientes de validación jurídica/i)).toBeInTheDocument();
  });
  it('todo enlace interno apunta a una ruta pública que existe', () => {
    const existentes = ['/', '/planes', '/acerca', '/contacto', '/ayuda', '/solicitud'];
    const todos = [...COLUMNAS_FOOTER, ...CONTACTO_FOOTER].flatMap(g => g.enlaces.map(e => e.to));
    for (const to of todos) expect(existentes).toContain(to.split('#')[0].split('?')[0] || '/');
  });
});

describe('Contacto', () => {
  const montar = (ruta = '/contacto') => render(
    <MemoryRouter initialEntries={[ruta]}><Routes><Route path="/contacto" element={<Contacto />} /></Routes></MemoryRouter>);

  it('valida sin llamar al servidor y enfoca el primer error', async () => {
    montar();
    await userEvent.click(screen.getByRole('button', { name: /enviar solicitud/i }));
    expect(await screen.findByText(/ingresa tu nombre/i)).toBeInTheDocument();
    expect(screen.getByText(/el correo es obligatorio/i)).toBeInTheDocument();
    expect(screen.getByText(/selecciona el motivo/i)).toBeInTheDocument();
    expect(ContactoPublicoService.comercial).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Nombre')).toHaveFocus();
  });
  it('envía la solicitud comercial y solo confirma el registro que devuelve el servidor', async () => {
    ContactoPublicoService.comercial.mockResolvedValue({ data: { id: 1, mensaje: 'Tu solicitud quedó registrada. Nuestro equipo te responderá.' } });
    montar('/contacto?tipo=comercial&motivo=COTIZACION&plan=EMPRESARIAL');
    const u = userEvent.setup();
    expect(screen.getByLabelText(/cantidad de cuentas que necesita/i)).toHaveValue(5);
    await u.type(screen.getByLabelText('Nombre'), 'Laura Gómez');
    await u.type(screen.getByLabelText('Correo electrónico'), 'laura@empresa.co');
    await u.type(screen.getByLabelText('Teléfono'), '3001234567');
    await u.type(screen.getByLabelText('Empresa o institución'), 'Instituto Demo');
    await u.type(screen.getByLabelText('Mensaje'), 'Queremos cotizar cinco cuentas.');
    await u.click(screen.getByRole('button', { name: /enviar solicitud/i }));
    await waitFor(() => expect(ContactoPublicoService.comercial).toHaveBeenCalledTimes(1));
    expect(ContactoPublicoService.comercial.mock.calls[0][0]).toMatchObject({ tipo_cliente: 'EMPRESARIAL', cuentas: 5, motivo: 'COTIZACION', nombre: 'Laura Gómez', telefono: '3001234567' });
    expect(await screen.findByText('Solicitud registrada')).toBeInTheDocument();
    expect(screen.getByText(/te responderá/i)).toBeInTheDocument();
  });
  it('no simula el éxito: ante un fallo de red muestra el error y conserva el formulario', async () => {
    ContactoPublicoService.soporte.mockRejectedValue(Object.assign(new Error('red'), {}));
    montar('/contacto?tipo=soporte&categoria=ACCESO');
    const u = userEvent.setup();
    expect(screen.getByLabelText('Categoría del problema')).toHaveValue('ACCESO');
    await u.type(screen.getByLabelText('Nombre'), 'Carlos Ruiz');
    await u.type(screen.getByLabelText('Correo'), 'carlos@correo.co');
    await u.selectOptions(screen.getByLabelText('Tipo de cuenta'), 'PROFESIONAL');
    await u.type(screen.getByLabelText('Descripción del problema'), 'No puedo iniciar sesión.');
    await u.click(screen.getByRole('button', { name: /reportar problema/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/no pudimos registrar tu solicitud/i);
    expect(screen.queryByText('Solicitud registrada')).toBeNull();
    expect(screen.getByLabelText('Nombre')).toHaveValue('Carlos Ruiz');
  });
  it('muestra bajo cada campo los errores que devuelve el servidor', async () => {
    ContactoPublicoService.soporte.mockRejectedValue({ response: { status: 400, data: { error: 'Revisa los campos marcados', errores: { email: 'Ingresa un correo electrónico válido' } } } });
    montar('/contacto?tipo=soporte');
    const u = userEvent.setup();
    await u.type(screen.getByLabelText('Nombre'), 'Carlos Ruiz');
    await u.type(screen.getByLabelText('Correo'), 'a@b.co');
    await u.selectOptions(screen.getByLabelText('Tipo de cuenta'), 'EMPRESARIAL');
    await u.selectOptions(screen.getByLabelText('Categoría del problema'), 'ERROR');
    await u.type(screen.getByLabelText('Descripción del problema'), 'La pantalla de cursos falla.');
    await u.click(screen.getByRole('button', { name: /reportar problema/i }));
    expect(await screen.findByText('Ingresa un correo electrónico válido')).toBeInTheDocument();
  });
  it('mantiene separados los dos canales y cambia de uno a otro', async () => {
    montar();
    expect(screen.getByRole('form', { name: /contacto comercial/i })).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: /soporte técnico/i })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /reportar un problema/i }));
    expect(screen.getByRole('form', { name: /soporte técnico/i })).toBeInTheDocument();
    expect(screen.queryByLabelText(/cantidad de cuentas/i)).toBeNull();
  });
});

describe('Supervisión del gerente (solo lectura)', () => {
  it('lista las cuentas de la compañía con su consolidado y no ofrece acciones de edición', async () => {
    CompaniaService.miCompania.mockResolvedValue({ data: {
      compania: { id: 1, nombre: 'Compañía Demo', tipo: 'EMPRESARIAL', plan: 'EMPRESARIAL', plan_nombre: 'Empresarial', cuentas_contratadas: 5, activo: 1 },
      consolidado: { cuentas_usadas: 2, cuentas_activas: 2, instructores: 4, cursos_activos: 9, grupos_vigentes: 3, solicitudes_pendientes: 1 },
      cuentas: [
        { id: 1, nombre: 'Sede Centro', ciudad_nombre: 'Palmira', activo: 1, administrador_nombre: 'Ana Admin', administrador_activo: 1, instructores: 2, cursos_activos: 5, grupos_vigentes: 2, solicitudes_pendientes: 1 },
        { id: 2, nombre: 'Sede Norte', ciudad_nombre: 'Palmira', activo: 1, administrador_nombre: 'Luis Admin', administrador_activo: 1, instructores: 2, cursos_activos: 4, grupos_vigentes: 1, solicitudes_pendientes: 0 },
      ] } });
    render(<InicioGerente />);
    expect(await screen.findByRole('heading', { name: 'Compañía Demo' })).toBeInTheDocument();
    expect(screen.getByText('2/5')).toBeInTheDocument();
    expect(screen.getByText('Sede Centro')).toBeInTheDocument();
    expect(screen.getByText('Luis Admin')).toBeInTheDocument();
    expect(screen.getByText('Empresarial', { selector: 'span span' })).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent(/solo lectura/i);
    expect(screen.queryByRole('button', { name: /crear|editar|eliminar|desactivar/i })).toBeNull();
  });
  it('muestra el error del servidor y permite reintentar', async () => {
    CompaniaService.miCompania.mockRejectedValueOnce({ response: { data: { error: 'Error al cargar la supervisión empresarial' } } });
    render(<InicioGerente />);
    expect(await screen.findByText(/error al cargar la supervisión/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
  });
});
