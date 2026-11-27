import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const { svc, actualizarUsuario, toast } = vi.hoisted(() => ({
  svc: { obtener: vi.fn(), actualizar: vi.fn(), cambiarPassword: vi.fn() },
  actualizarUsuario: vi.fn(),
  toast: vi.fn(),
}));
vi.mock('../src/services/index.js', () => ({ PerfilService: svc }));
vi.mock('../src/hooks/useAuth.jsx', () => ({
  useAuth: () => ({ actualizarUsuario, usuario: { nombre: 'María Gómez', sede_nombre: 'Sede Centro', rol_id: 1 } }),
}));
vi.mock('../src/hooks/useToast.jsx', () => ({ useToast: () => toast }));
vi.mock('../src/components/layout/navConfig.js', () => ({ PAGE_TITLES: {} }));

import ModalPerfil from '../src/components/layout/ModalPerfil.jsx';
import Topbar from '../src/components/layout/Topbar.jsx';

const perfilAdmin = { id: 1, nombre_completo: 'María Gómez', nombre_usuario: 'admin_centro1', email: 'maria@mayzer.test',
  telefono: null, telefono_editable: false, rol: 'ADMIN', rol_id: 1, sede_nombre: 'Sede Centro' };
const perfilIns = { ...perfilAdmin, rol: 'INSTRUCTOR', rol_id: 2, telefono: '3001112233', telefono_editable: true };
const errApi = (status, data) => Object.assign(new Error('x'), { response: { status, data } });

beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });

describe('Icono de perfil en la barra superior', () => {
  it('abre el panel de ajustes al pulsarlo', async () => {
    svc.obtener.mockResolvedValue({ data: perfilAdmin });
    render(<MemoryRouter><Topbar onMenuClick={() => {}} /></MemoryRouter>);
    const boton = screen.getByRole('button', { name: /abrir mi perfil y ajustes/i });
    expect(boton).toHaveTextContent('M');
    await userEvent.click(boton);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(await screen.findByDisplayValue('María Gómez')).toBeInTheDocument();
  });
});

describe('Cerrar sesión en la barra superior', () => {
  it('muestra el botón junto al perfil y delega en onLogout', async () => {
    const onLogout = vi.fn();
    render(<MemoryRouter><Topbar onOpenMobileMenu={() => {}} onLogout={onLogout} /></MemoryRouter>);
    await userEvent.click(screen.getByRole('button', { name: /cerrar sesión/i }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });
});

describe('Datos personales', () => {
  it('muestra estado de carga y luego los valores actuales', async () => {
    let resolver; svc.obtener.mockReturnValue(new Promise(r => { resolver = r; }));
    render(<ModalPerfil onClose={() => {}} />);
    expect(screen.getByRole('status')).toHaveTextContent(/cargando/i);
    resolver({ data: perfilAdmin });
    expect(await screen.findByDisplayValue('maria@mayzer.test')).toBeInTheDocument();
    expect(screen.getByText('admin_centro1')).toBeInTheDocument();
    expect(screen.queryByLabelText(/teléfono/i)).not.toBeInTheDocument();       // ADMIN: sin teléfono
  });

  it('INSTRUCTOR ve el campo de teléfono', async () => {
    svc.obtener.mockResolvedValue({ data: perfilIns });
    render(<ModalPerfil onClose={() => {}} />);
    expect(await screen.findByDisplayValue('3001112233')).toBeInTheDocument();
  });

  it('el botón Guardar está deshabilitado sin cambios y valida antes de enviar', async () => {
    svc.obtener.mockResolvedValue({ data: perfilAdmin });
    render(<ModalPerfil onClose={() => {}} />);
    const guardar = await screen.findByRole('button', { name: /guardar cambios/i });
    expect(guardar).toBeDisabled();
    const nombre = screen.getByLabelText(/nombre completo/i);
    await userEvent.clear(nombre); await userEvent.type(nombre, 'Juan123');
    expect(guardar).toBeEnabled();
    await userEvent.click(guardar);
    expect(await screen.findByText(/solo debe contener letras/i)).toBeInTheDocument();
    expect(nombre).toHaveAttribute('aria-invalid', 'true');
    expect(svc.actualizar).not.toHaveBeenCalled();
    const correo = screen.getByLabelText(/correo/i);
    await userEvent.clear(correo); await userEvent.type(correo, 'sin-arroba');
    await userEvent.click(guardar);
    expect(await screen.findByText(/correo electrónico válido/i)).toBeInTheDocument();
  });

  it('guarda UNA sola vez aunque se pulse varias veces, normaliza y actualiza el nombre en pantalla', async () => {
    svc.obtener.mockResolvedValue({ data: perfilAdmin });
    let resolver; svc.actualizar.mockReturnValue(new Promise(r => { resolver = r; }));
    render(<ModalPerfil onClose={() => {}} />);
    const nombre = await screen.findByLabelText(/nombre completo/i);
    await userEvent.clear(nombre); await userEvent.type(nombre, '  Ana   María  Pérez ');
    const guardar = screen.getByRole('button', { name: /guardar cambios/i });
    fireEvent.click(guardar); fireEvent.click(guardar); fireEvent.click(guardar);
    expect(svc.actualizar).toHaveBeenCalledTimes(1);
    expect(svc.actualizar).toHaveBeenCalledWith({ nombre_completo: 'Ana María Pérez', email: 'maria@mayzer.test' });
    expect(await screen.findByRole('button', { name: /guardando/i })).toBeDisabled();
    resolver({ data: { mensaje: 'Perfil actualizado correctamente', perfil: { ...perfilAdmin, nombre_completo: 'Ana María Pérez' } } });
    expect(await screen.findByText(/perfil actualizado correctamente/i)).toBeInTheDocument();
    expect(actualizarUsuario).toHaveBeenCalledWith({ nombre: 'Ana María Pérez' });
    expect(toast).toHaveBeenCalledWith('Perfil actualizado', 'sena');
  });

  it('muestra el error del servidor (correo en uso) junto al campo', async () => {
    svc.obtener.mockResolvedValue({ data: perfilAdmin });
    svc.actualizar.mockRejectedValue(errApi(409, { error: 'Ese correo ya está registrado en otra cuenta', errores: { email: 'Ya está en uso' } }));
    render(<ModalPerfil onClose={() => {}} />);
    const correo = await screen.findByLabelText(/correo/i);
    await userEvent.clear(correo); await userEvent.type(correo, 'otro@mayzer.test');
    await userEvent.click(screen.getByRole('button', { name: /guardar cambios/i }));
    expect(await screen.findByText('Ya está en uso')).toBeInTheDocument();
    expect(screen.getByText(/ya está registrado en otra cuenta/i)).toBeInTheDocument();
  });

  it('error de red: mensaje claro y el formulario sigue editable', async () => {
    svc.obtener.mockResolvedValue({ data: perfilAdmin });
    svc.actualizar.mockRejectedValue(new Error('Network Error'));
    render(<ModalPerfil onClose={() => {}} />);
    const nombre = await screen.findByLabelText(/nombre completo/i);
    await userEvent.type(nombre, ' Extra');
    await userEvent.click(screen.getByRole('button', { name: /guardar cambios/i }));
    expect(await screen.findByText(/no se pudo conectar con el servidor/i)).toBeInTheDocument();
    expect(nombre).toBeEnabled();
  });

  it('falla la carga del perfil: mensaje y botón para cerrar', async () => {
    svc.obtener.mockRejectedValue(errApi(500, { error: 'Error al cargar el perfil' }));
    render(<ModalPerfil onClose={() => {}} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/error al cargar el perfil/i);
  });
});

describe('Cambio de contraseña', () => {
  async function irAPassword() {
    svc.obtener.mockResolvedValue({ data: perfilAdmin });
    render(<ModalPerfil onClose={() => {}} />);
    await userEvent.click(await screen.findByRole('tab', { name: /contraseña/i }));
    return {
      actual: screen.getByLabelText('Contraseña actual'), nueva: screen.getByLabelText('Contraseña nueva'),
      conf: screen.getByLabelText(/confirmar contraseña nueva/i), enviar: screen.getByRole('button', { name: /cambiar contraseña/i }),
    };
  }

  it('valida confirmación distinta, contraseña débil y repetida, sin llamar al servidor', async () => {
    const f = await irAPassword();
    await userEvent.type(f.actual, 'ClaveActual1'); await userEvent.type(f.nueva, 'ClaveNueva9x'); await userEvent.type(f.conf, 'otra');
    await userEvent.click(f.enviar);
    expect(await screen.findByText(/la confirmación no coincide/i)).toBeInTheDocument();
    await userEvent.clear(f.nueva); await userEvent.type(f.nueva, 'sololetrasaqui'); await userEvent.clear(f.conf); await userEvent.type(f.conf, 'sololetrasaqui');
    await userEvent.click(f.enviar);
    expect(await screen.findByText(/al menos un número/i)).toBeInTheDocument();
    await userEvent.clear(f.nueva); await userEvent.type(f.nueva, 'ClaveActual1'); await userEvent.clear(f.conf); await userEvent.type(f.conf, 'ClaveActual1');
    await userEvent.click(f.enviar);
    expect(await screen.findByText(/distinta de la actual/i)).toBeInTheDocument();
    expect(svc.cambiarPassword).not.toHaveBeenCalled();
  });

  it('contraseña actual incorrecta (servidor): muestra el error y no toca el token', async () => {
    localStorage.setItem('accessToken', 'token-viejo');
    svc.cambiarPassword.mockRejectedValue(errApi(400, { error: 'La contraseña actual es incorrecta', errores: { contrasena_actual: 'Incorrecta' } }));
    const f = await irAPassword();
    await userEvent.type(f.actual, 'mala'); await userEvent.type(f.nueva, 'ClaveNueva9x'); await userEvent.type(f.conf, 'ClaveNueva9x');
    await userEvent.click(f.enviar);
    expect(await screen.findByText('Incorrecta')).toBeInTheDocument();
    expect(screen.getAllByText(/contraseña actual es incorrecta/i).length).toBeGreaterThan(0);
    expect(localStorage.getItem('accessToken')).toBe('token-viejo');
  });

  it('éxito: envía una sola vez, guarda el nuevo token, limpia los campos y avisa de las sesiones', async () => {
    localStorage.setItem('accessToken', 'token-viejo');
    let resolver; svc.cambiarPassword.mockReturnValue(new Promise(r => { resolver = r; }));
    const f = await irAPassword();
    await userEvent.type(f.actual, 'ClaveActual1'); await userEvent.type(f.nueva, 'ClaveNueva9x'); await userEvent.type(f.conf, 'ClaveNueva9x');
    fireEvent.click(f.enviar); fireEvent.click(f.enviar);
    expect(svc.cambiarPassword).toHaveBeenCalledTimes(1);
    expect(svc.cambiarPassword).toHaveBeenCalledWith({ contrasena_actual: 'ClaveActual1', contrasena_nueva: 'ClaveNueva9x', confirmacion: 'ClaveNueva9x' });
    expect(await screen.findByRole('button', { name: /actualizando/i })).toBeDisabled();
    resolver({ data: { mensaje: 'Contraseña actualizada. Se cerraron tus otras sesiones; esta sesión continúa activa.', accessToken: 'token-nuevo' } });
    expect(await screen.findByText(/se cerraron tus otras sesiones/i)).toBeInTheDocument();
    expect(localStorage.getItem('accessToken')).toBe('token-nuevo');
    expect(f.actual).toHaveValue(''); expect(f.nueva).toHaveValue(''); expect(f.conf).toHaveValue('');
  });

  it('los campos son de tipo password, con autocompletado correcto, y se pueden mostrar', async () => {
    const f = await irAPassword();
    expect(f.actual).toHaveAttribute('type', 'password'); expect(f.actual).toHaveAttribute('autocomplete', 'current-password');
    expect(f.nueva).toHaveAttribute('autocomplete', 'new-password');
    await userEvent.click(screen.getByRole('button', { name: /mostrar contraseñas/i }));
    expect(f.actual).toHaveAttribute('type', 'text');
  });
});

describe('Teclado y accesibilidad', () => {
  it('Escape cierra el modal; el diálogo tiene rol y nombre accesibles', async () => {
    svc.obtener.mockResolvedValue({ data: perfilAdmin });
    const onClose = vi.fn();
    render(<ModalPerfil onClose={onClose} />);
    const dialogo = await screen.findByRole('dialog');
    expect(dialogo).toHaveAttribute('aria-modal', 'true');
    expect(within(dialogo).getByText('Mi perfil')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });
  it('el primer campo recibe el foco al abrir', async () => {
    svc.obtener.mockResolvedValue({ data: perfilAdmin });
    render(<ModalPerfil onClose={() => {}} />);
    await waitFor(() => expect(screen.getByLabelText(/nombre completo/i)).toHaveFocus());
  });
  it('Enter envía el formulario desde un campo', async () => {
    svc.obtener.mockResolvedValue({ data: perfilAdmin });
    svc.actualizar.mockResolvedValue({ data: { mensaje: 'ok', perfil: perfilAdmin } });
    render(<ModalPerfil onClose={() => {}} />);
    const nombre = await screen.findByLabelText(/nombre completo/i);
    await userEvent.type(nombre, ' Z{Enter}');
    await waitFor(() => expect(svc.actualizar).toHaveBeenCalledTimes(1));
  });
});
