/**
 * tests/v21.test.jsx — Versión 2.1: planes y paquetes editables, módulo de instituciones, tipo de solicitante
 * «Institución», bandeja de contactos y reporte de problemas desde el panel.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('../src/services', () => ({
  PlanService: { listar: vi.fn(), crear: vi.fn(), actualizar: vi.fn(), eliminar: vi.fn() },
  ReporteProblemaService: { crear: vi.fn(), mios: vi.fn(), listar: vi.fn(), cambiarEstado: vi.fn() },
  ContactoService: { listar: vi.fn(), cambiarEstado: vi.fn() },
  EmpresaService: { listar: vi.fn(), listarCiudades: vi.fn(), listarLugares: vi.fn() },
  PerfilService: { obtener: vi.fn() },
}));
import { PlanService, ReporteProblemaService, ContactoService, EmpresaService, PerfilService } from '../src/services';
import GestionPlanes from '../src/pages/admin/GestionPlanes.jsx';
import ReportarProblema from '../src/pages/admin/ReportarProblema.jsx';
import Contactos from '../src/pages/admin/Contactos.jsx';
import Empresas from '../src/pages/admin/Empresas.jsx';
import Instituciones from '../src/pages/admin/Instituciones.jsx';
import TipoEntidadBadge from '../src/components/common/TipoEntidadBadge.jsx';
import { precioSugerido } from '../src/utils/planes.js';
import { TIPO_ENTIDAD_PUBLICO } from '../src/constants/index.js';

vi.mock('../src/hooks/useToast.jsx', () => ({ useToast: () => vi.fn() }));
const norm = (t) => t.replace(/[\u00a0\u202f]/g, ' ');
// El proyecto usa su propio menú desplegable (no un <select> nativo): se abre y se elige la opción por su nombre.
async function elegir(u, etiqueta, opcion) {
  await u.click(screen.getByRole('combobox', { name: etiqueta }));
  await u.click(await screen.findByRole('option', { name: opcion }));
}

const plan = (o) => ({ codigo: 'X', nombre: 'X', segmento: 'B2B', tipoCompania: 'EMPRESARIAL', precioMensual: 100000, cuentas: 2, precioPorCuenta: 50000,
  maxInstructores: null, maxCursos: null, descripcion: '', destacado: false, caracteristicas: [], caracteristicasBase: [], activo: true,
  predeterminado: false, protegido: false, companiasUsando: 0, ...o });
const PLANES = [
  plan({ codigo: 'PROFESIONAL', nombre: 'Profesional', segmento: 'B2C', precioMensual: 79900, cuentas: 1, precioPorCuenta: 79900, predeterminado: true, protegido: true, maxInstructores: 2, maxCursos: 3 }),
  plan({ codigo: 'EMPRESARIAL', nombre: 'Empresarial', precioMensual: 799500, cuentas: 5, precioPorCuenta: 159900, predeterminado: true, companiasUsando: 2, caracteristicasBase: ['Reportes y estadísticas'] }),
  plan({ codigo: 'PAQUETE_7', nombre: 'Paquete 7 cuentas', precioMensual: 1050000, cuentas: 7, precioPorCuenta: 150000, caracteristicasBase: ['Soporte prioritario'] }),
  plan({ codigo: 'PAQUETE_9', nombre: 'Paquete 9 cuentas', precioMensual: 1350000, cuentas: 9, precioPorCuenta: 150000, activo: false, companiasUsando: 1 }),
];

beforeEach(() => {
  vi.clearAllMocks();
  PlanService.listar.mockResolvedValue({ data: { planes: PLANES, caracteristicasB2BSugeridas: ['Gestión institucional completa por cuenta', 'Reportes y estadísticas'] } });
});

describe('Administración de planes y paquetes', () => {
  it('lista predeterminados y personalizados con su estado, uso y precio por cuenta', async () => {
    render(<GestionPlanes />);
    const fila = (await screen.findByText('Paquete 7 cuentas')).closest('tr');
    expect(within(fila).getByText('Personalizado')).toBeInTheDocument();
    expect(norm(fila.textContent)).toContain('1.050.000'); expect(norm(fila.textContent)).toContain('150.000');
    expect(within(fila).getByText('Visible')).toBeInTheDocument();
    const oculto = screen.getByText('Paquete 9 cuentas').closest('tr');
    expect(within(oculto).getByText('Oculto')).toBeInTheDocument();
    expect(within(screen.getByText('Profesional').closest('tr')).getByText('Predeterminado')).toBeInTheDocument();
  });
  it('solo se ofrece eliminar en paquetes personalizados sin compañías; los protegidos no se ocultan', async () => {
    render(<GestionPlanes />);
    await screen.findByText('Paquete 7 cuentas');
    const f = (n) => screen.getByText(n).closest('tr');
    expect(within(f('Paquete 7 cuentas')).getByRole('button', { name: 'Eliminar' })).toBeInTheDocument();
    expect(within(f('Paquete 9 cuentas')).queryByRole('button', { name: 'Eliminar' })).toBeNull();    // lo usa una compañía
    expect(within(f('Empresarial')).queryByRole('button', { name: 'Eliminar' })).toBeNull();           // predeterminado
    expect(within(f('Profesional')).queryByRole('button', { name: /ocultar/i })).toBeNull();           // protegido
    expect(within(f('Empresarial')).getByRole('button', { name: 'Ocultar' })).toBeInTheDocument();
  });
  it('crea un paquete con la cantidad de cuentas elegida y sugiere un precio editable', async () => {
    PlanService.crear.mockResolvedValue({ data: { codigo: 'PAQUETE_12' } });
    render(<GestionPlanes />);
    await userEvent.click(await screen.findByRole('button', { name: /nuevo paquete/i }));
    const u = userEvent.setup();
    await u.type(screen.getByLabelText('Nombre'), 'Paquete 12 cuentas');
    await u.type(screen.getByLabelText(/cuentas institucionales incluidas/i), '12');
    const sug = screen.getByRole('button', { name: /usar sugerido/i });
    expect(norm(sug.textContent)).toContain('1.798.800');           // 12 × 149.900
    await u.click(sug);
    expect(screen.getByLabelText(/precio mensual de referencia/i)).toHaveValue(1798800);
    expect(screen.getByLabelText(/características/i).value).toContain('Gestión institucional completa por cuenta');   // parte de las características B2B habituales
    await u.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(PlanService.crear).toHaveBeenCalledTimes(1));
    expect(PlanService.crear.mock.calls[0][0]).toMatchObject({ nombre: 'Paquete 12 cuentas', cuentas: '12', precioMensual: '1798800', activo: true });
  });
  it('edita nombre, precio y características; no permite cambiar las cuentas de un plan en uso', async () => {
    PlanService.actualizar.mockResolvedValue({ data: {} });
    render(<GestionPlanes />);
    const fila = (await screen.findByText('Empresarial')).closest('tr');
    await userEvent.click(within(fila).getByRole('button', { name: 'Editar' }));
    expect(screen.getByLabelText(/cuentas institucionales incluidas/i)).toBeDisabled();
    const u = userEvent.setup();
    const nombre = screen.getByLabelText('Nombre'); await u.clear(nombre); await u.type(nombre, 'Empresarial Pro');
    const precio = screen.getByLabelText(/precio mensual de referencia/i); await u.clear(precio); await u.type(precio, '850000');
    const car = screen.getByLabelText(/características/i); await u.clear(car); await u.type(car, 'Soporte prioritario');
    await u.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(PlanService.actualizar).toHaveBeenCalledTimes(1));
    const [codigo, cuerpo] = PlanService.actualizar.mock.calls[0];
    expect(codigo).toBe('EMPRESARIAL');
    expect(cuerpo).toMatchObject({ nombre: 'Empresarial Pro', precioMensual: '850000', caracteristicas: 'Soporte prioritario' });
    expect('cuentas' in cuerpo).toBe(false);          // no se envía lo que no se puede cambiar
  });
  it('muestra los errores del servidor bajo cada campo', async () => {
    PlanService.crear.mockRejectedValue({ response: { status: 400, data: { error: 'Revisa los campos marcados', errores: { cuentas: 'La cantidad de cuentas debe estar entre 1 y 1000' } } } });
    render(<GestionPlanes />);
    await userEvent.click(await screen.findByRole('button', { name: /nuevo paquete/i }));
    const u = userEvent.setup();
    await u.type(screen.getByLabelText('Nombre'), 'Paquete raro');
    await u.type(screen.getByLabelText(/cuentas institucionales incluidas/i), '5000');
    await u.type(screen.getByLabelText(/precio mensual de referencia/i), '100');
    await u.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('La cantidad de cuentas debe estar entre 1 y 1000')).toBeInTheDocument();
  });
  it('ocultar un plan pide confirmación y lo envía como activo:false', async () => {
    PlanService.actualizar.mockResolvedValue({ data: {} });
    render(<GestionPlanes />);
    const fila = (await screen.findByText('Paquete 7 cuentas')).closest('tr');
    await userEvent.click(within(fila).getByRole('button', { name: 'Ocultar' }));
    const botones = await screen.findAllByRole('button', { name: 'Ocultar' });
    await userEvent.click(botones[botones.length - 1]);   // el último es el del cuadro de confirmación
    await waitFor(() => expect(PlanService.actualizar).toHaveBeenCalledWith('PAQUETE_7', { activo: false }));
  });
  it('precio sugerido según el descuento por volumen', () => {
    expect(precioSugerido(3)).toBe(3 * 179900); expect(precioSugerido(7)).toBe(7 * 159900);
    expect(precioSugerido(12)).toBe(12 * 149900); expect(precioSugerido(25)).toBe(25 * 139900);
    expect(precioSugerido(0)).toBeNull(); expect(precioSugerido('abc')).toBeNull();
  });
});

describe('Reportar un problema (administradores e instructores)', () => {
  const PERFIL = { nombre_completo: 'Marta Lucía Ortiz', email: 'marta@sede.co', rol_id: 1, tipo_cuenta: 'EMPRESARIAL', compania_nombre: 'Compañía Demo Valle', sede_nombre: 'Sede Centro', plan_nombre: 'Empresarial' };
  beforeEach(() => {
    PerfilService.obtener.mockResolvedValue({ data: PERFIL });
    ReporteProblemaService.mios.mockResolvedValue({ data: [{ id: 3, tipo: 'ACCESO', nota: 'No podía entrar a reportes.', estado: 'EN_GESTION', created_at: '2026-12-10T10:00:00Z' }] });
  });
  it('solo pide el tipo y la nota; los demás datos se muestran como informativos', async () => {
    render(<ReportarProblema />);
    expect(await screen.findByText('Marta Lucía Ortiz')).toBeInTheDocument();
    expect(screen.getByText('marta@sede.co')).toBeInTheDocument();
    expect(screen.getByText('Administrador institucional')).toBeInTheDocument();
    expect(screen.getByText('Compañía Demo Valle')).toBeInTheDocument();
    const form = screen.getByRole('form', { name: /reportar un problema/i });
    expect(within(form).getAllByRole('combobox')).toHaveLength(1);                 // solo el tipo
    expect(within(form).getAllByRole('textbox')).toHaveLength(1);                  // solo la nota
    expect(within(form).queryByLabelText(/nombre|correo|email/i)).toBeNull();
  });
  it('valida antes de enviar y luego envía solo { tipo, nota }', async () => {
    ReporteProblemaService.crear.mockResolvedValue({ data: { id: 9, mensaje: 'Tu reporte quedó registrado.' } });
    render(<ReportarProblema />);
    await screen.findByText('Marta Lucía Ortiz');
    await userEvent.click(screen.getByRole('button', { name: /enviar reporte/i }));
    expect(await screen.findByText(/selecciona el tipo de reporte/i)).toBeInTheDocument();
    expect(screen.getByText(/mínimo 10 caracteres/i)).toBeInTheDocument();
    expect(ReporteProblemaService.crear).not.toHaveBeenCalled();
    const u = userEvent.setup();
    await elegir(u, 'Tipo de reporte', 'Error de funcionamiento');
    await u.type(screen.getByLabelText('Nota'), '  La lista de cursos no carga.  ');
    await u.click(screen.getByRole('button', { name: /enviar reporte/i }));
    await waitFor(() => expect(ReporteProblemaService.crear).toHaveBeenCalledWith('ERROR', 'La lista de cursos no carga.'));
    await waitFor(() => expect(screen.getByLabelText('Nota')).toHaveValue(''));    // formulario limpio
    expect(ReporteProblemaService.mios).toHaveBeenCalledTimes(2);                   // se recarga «Mis reportes»
  });
  it('lista «Mis reportes» con su estado', async () => {
    render(<ReportarProblema />);
    expect(await screen.findByText('No podía entrar a reportes.')).toBeInTheDocument();
    expect(screen.getByText('Problema de acceso')).toBeInTheDocument();
    expect(screen.getByText('En gestión')).toBeInTheDocument();
  });
  it('si el servidor rechaza el envío conserva lo escrito', async () => {
    ReporteProblemaService.crear.mockRejectedValue({ response: { status: 429, data: { error: 'Has enviado muchos reportes en la última hora.' } } });
    render(<ReportarProblema />);
    await screen.findByText('Marta Lucía Ortiz');
    const u = userEvent.setup();
    await elegir(u, 'Tipo de reporte', 'Consulta de soporte');
    await u.type(screen.getByLabelText('Nota'), 'Necesito ayuda con un grupo.');
    await u.click(screen.getByRole('button', { name: /enviar reporte/i }));
    await waitFor(() => expect(ReporteProblemaService.crear).toHaveBeenCalled());
    expect(screen.getByLabelText('Nota')).toHaveValue('Necesito ayuda con un grupo.');
  });
});

describe('Bandeja de contactos del supervisor', () => {
  const REPORTE = { id: 5, usuario_id: 2, nombre: 'Marta Lucía Ortiz', email: 'marta@sede.co', rol: 'ADMIN', tipo_cuenta: 'EMPRESARIAL', sede_nombre: 'Sede Centro',
    compania_nombre: 'Compañía Demo Valle', plan: 'EMPRESARIAL', tipo: 'ERROR', nota: 'La lista de cursos no carga.', version_app: '2.1.0.0', navegador: 'Firefox', estado: 'NUEVA', created_at: '2026-12-12T10:00:00Z' };
  const COMERCIAL = { id: 1, tipo: 'COMERCIAL', nombre: 'Laura Gómez', organizacion: 'Instituto Demo', email: 'l@x.co', telefono: '300', tipo_cliente: 'EMPRESARIAL', cuentas_requeridas: 9, plan_interes: 'PAQUETE_9', categoria: 'COTIZACION', mensaje: 'Cotizar nueve cuentas', estado: 'NUEVA', created_at: '2026-12-12T09:00:00Z' };
  it('separa lo comercial de los reportes de problemas y muestra los datos completados por el sistema', async () => {
    ContactoService.listar.mockImplementation(({ tipo }) => Promise.resolve({ data: tipo === 'COMERCIAL' ? [COMERCIAL] : [] }));
    ReporteProblemaService.listar.mockResolvedValue({ data: [REPORTE] });
    render(<Contactos />);
    expect(await screen.findByText('Laura Gómez')).toBeInTheDocument();
    expect(screen.getByText(/plan de interés: paquete 9 cuentas/i)).toBeInTheDocument();    // nombre del plan, no el código
    expect(screen.queryByRole('tab', { name: /soporte público/i })).toBeNull();               // sin soporte anterior, no hay pestaña
    await userEvent.click(screen.getByRole('tab', { name: /reportes de problemas/i }));
    expect(await screen.findByText('La lista de cursos no carga.')).toBeInTheDocument();
    expect(screen.getByText('Marta Lucía Ortiz')).toBeInTheDocument();
    expect(screen.getByText(/compañía: compañía demo valle/i)).toBeInTheDocument();
    expect(screen.getByText(/cuenta: sede centro/i)).toBeInTheDocument();
    expect(screen.getByText(/versión 2\.1\.0\.0/i)).toBeInTheDocument();
    expect(screen.queryByText('Laura Gómez')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Tomar' }));
    await waitFor(() => expect(ReporteProblemaService.cambiarEstado).toHaveBeenCalledWith(5, 'EN_GESTION'));
  });
  it('conserva visible el soporte público anterior solo si existen solicitudes', async () => {
    ContactoService.listar.mockImplementation(({ tipo }) => Promise.resolve({ data: tipo === 'SOPORTE' ? [{ ...COMERCIAL, id: 8, tipo: 'SOPORTE', nombre: 'Carlos Ruiz', categoria: 'ACCESO', plan_interes: null }] : [] }));
    ReporteProblemaService.listar.mockResolvedValue({ data: [] });
    render(<Contactos />);
    const tab = await screen.findByRole('tab', { name: /soporte público \(anterior\)/i });
    await userEvent.click(tab);
    expect(await screen.findByText('Carlos Ruiz')).toBeInTheDocument();
  });
});

describe('Tipo de solicitante «Institución» y módulo de instituciones', () => {
  const INST = { id: 1, nombre: 'Institución Educativa Demo', nit: '9001110001', tipo_entidad: 'institucion', email: 'i@x.co', telefono: '300', ciudad: 'Palmira', nombre_contacto: 'Carlos', total_solicitudes: 2, total_aspirantes: 3 };
  beforeEach(() => {
    EmpresaService.listarCiudades.mockResolvedValue({ data: [] });
    EmpresaService.listar.mockResolvedValue({ data: { empresas: [INST], total: 1 } });
  });
  it('el formulario público ofrece Empresa, Institución e Independiente (y ya no «Grupo SENA»)', () => {
    expect(Object.values(TIPO_ENTIDAD_PUBLICO).map(t => t.label)).toEqual(['Empresa', 'Institución', 'Persona independiente']);
    expect(JSON.stringify(TIPO_ENTIDAD_PUBLICO)).not.toMatch(/sena/i);
  });
  it('la insignia dice «Institución» (también para el valor antiguo «grupo SENA»)', () => {
    const a = render(<TipoEntidadBadge tipo="institucion" />); expect(screen.getByText('Institución')).toBeInTheDocument(); a.unmount();
    render(<TipoEntidadBadge tipo="grupo SENA" />); expect(screen.getByText('Institución')).toBeInTheDocument();
  });
  it('«Instituciones» pide solo instituciones y muestra la columna de tipo', async () => {
    render(<Instituciones />);
    expect(await screen.findByText('Institución Educativa Demo')).toBeInTheDocument();
    expect(EmpresaService.listar.mock.calls[0][0]).toMatchObject({ tipo_entidad: 'institucion' });
    expect(screen.getByRole('columnheader', { name: 'Tipo' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Institución' })).toBeInTheDocument();
    expect(screen.getByText(/directorio de instituciones/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/nombre o nit de la institución/i)).toBeInTheDocument();
  });
  it('«Empresas» deja de mezclar instituciones: pide empresas e independientes', async () => {
    EmpresaService.listar.mockResolvedValue({ data: { empresas: [{ ...INST, id: 2, nombre: 'Empresa Demo SAS', tipo_entidad: 'empresa' }, { ...INST, id: 3, nombre: 'Eva Gomez', tipo_entidad: 'persona' }], total: 2 } });
    render(<Empresas />);
    expect(await screen.findByText('Empresa Demo SAS')).toBeInTheDocument();
    expect(EmpresaService.listar.mock.calls[0][0]).toMatchObject({ tipo_entidad: 'empresa,persona' });
    expect(screen.getByText('Independiente')).toBeInTheDocument();
    expect(screen.getByText(/directorio de empresas/i)).toBeInTheDocument();
  });
});
