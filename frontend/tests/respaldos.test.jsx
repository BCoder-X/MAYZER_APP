import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { formatearBytes, haceCuanto } from '../src/utils/respaldo.js';

vi.mock('../src/services', () => ({
  RespaldoService: { estado: vi.fn(), solicitar: vi.fn(), descargar: vi.fn() },
}));
const toast = vi.fn();
vi.mock('../src/hooks/useToast.jsx', () => ({ useToast: () => toast }));

import Respaldos from '../src/pages/admin/Respaldos.jsx';
import { RespaldoService } from '../src/services';

const ahora = new Date().toISOString();
const base = (over = {}) => ({
  servicio: { activo: true, ocupado: false, tarea: null, latido: ahora },
  configuracion: { hora: '02:00', retencion_dias: 14, minimo_conservar: 3, cifrado: true },
  en_cola: false,
  salud: { nivel: 'ok', mensajes: [], ultimo_verificado: { id: '20261015_020000', creado: ahora } },
  disco: { libre_bytes: 50 * 1024 ** 3, total_bytes: 100 * 1024 ** 3 },
  respaldos: [
    { id: '20261015_020000', creado: ahora, origen: 'automatico', estado: 'ok', verificado: true,
      verificacion: 'ok', tam_bytes: 5 * 1024 ** 2, tablas: 25, filas: 900, documentos: 12, cifrado: true, descargable: true },
    { id: '20261014_020000', creado: ahora, origen: 'manual', estado: 'error', verificado: false,
      error: 'mysqldump falló', tam_bytes: 0, tablas: 0, filas: 0, documentos: 0, cifrado: true, descargable: false },
  ],
  ...over,
});

describe('utils/respaldo', () => {
  it('formatearBytes', () => {
    expect(formatearBytes(0)).toBe('—');
    expect(formatearBytes(512)).toBe('512 B');
    expect(formatearBytes(5 * 1024 ** 2)).toBe('5.0 MB');
    expect(formatearBytes(250 * 1024 ** 2)).toBe('250 MB');
  });
  it('haceCuanto', () => {
    const t = Date.parse('2026-10-15T12:00:00Z');
    expect(haceCuanto('2026-10-15T11:30:00Z', t)).toBe('hace 30 min');
    expect(haceCuanto('2026-10-15T07:00:00Z', t)).toBe('hace 5 h');
    expect(haceCuanto('2026-10-10T12:00:00Z', t)).toBe('hace 5 días');
    expect(haceCuanto('basura', t)).toBe('—');
  });
});

describe('Respaldos (pantalla)', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('semáforo verde, historial y descarga solo del respaldo bueno', async () => {
    RespaldoService.estado.mockResolvedValue(base());
    render(<Respaldos />);
    expect(await screen.findByText('Tus datos están respaldados')).toBeTruthy();
    expect(screen.getByText('Verificado')).toBeTruthy();
    expect(screen.getByText('Falló')).toBeTruthy();
    expect(screen.getAllByText('Descargar')).toHaveLength(1);
  });

  it('semáforo rojo: muestra los motivos y no impide pedir un respaldo si el servicio vive', async () => {
    RespaldoService.estado.mockResolvedValue(base({
      salud: { nivel: 'critico', mensajes: ['Todavía no existe ningún respaldo verificado.'], ultimo_verificado: null },
      respaldos: [],
    }));
    render(<Respaldos />);
    expect(await screen.findByText(/Acción requerida/)).toBeTruthy();
    expect(screen.getByText('Todavía no existe ningún respaldo verificado.')).toBeTruthy();
    expect(screen.getByText('Respaldar ahora').closest('button').disabled).toBe(false);
  });

  it('servicio detenido: «Respaldar ahora» deshabilitado', async () => {
    RespaldoService.estado.mockResolvedValue(base({ servicio: { activo: false, ocupado: false, tarea: null, latido: null } }));
    render(<Respaldos />);
    await screen.findByText('Detenido');
    expect(screen.getByText('Respaldar ahora').closest('button').disabled).toBe(true);
  });

  it('Respaldar ahora solicita y recarga', async () => {
    RespaldoService.estado.mockResolvedValue(base());
    RespaldoService.solicitar.mockResolvedValue({ mensaje: 'ok' });
    render(<Respaldos />);
    fireEvent.click(await screen.findByText('Respaldar ahora'));
    await waitFor(() => expect(RespaldoService.solicitar).toHaveBeenCalled());
    await waitFor(() => expect(RespaldoService.estado).toHaveBeenCalledTimes(2));
  });

  it('descargar exige contraseña y muestra el error del servidor', async () => {
    RespaldoService.estado.mockResolvedValue(base());
    const blobError = new Blob([JSON.stringify({ error: 'La contraseña es incorrecta' })]);
    RespaldoService.descargar.mockRejectedValue({ response: { data: blobError } });
    render(<Respaldos />);
    fireEvent.click(await screen.findByText('Descargar'));
    fireEvent.click(screen.getAllByText('Descargar').pop());          // enviar vacío
    expect(await screen.findByText('Escribe tu contraseña')).toBeTruthy();
    expect(RespaldoService.descargar).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Tu contraseña'), { target: { value: 'mala' } });
    fireEvent.click(screen.getAllByText('Descargar').pop());
    expect(await screen.findByText('La contraseña es incorrecta')).toBeTruthy();
    expect(RespaldoService.descargar).toHaveBeenCalledWith('20261015_020000', 'mala');
  });

  it('si falla la consulta inicial ofrece Reintentar', async () => {
    RespaldoService.estado.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce(base());
    render(<Respaldos />);
    fireEvent.click(await screen.findByText('Reintentar'));
    expect(await screen.findByText('Tus datos están respaldados')).toBeTruthy();
  });
});
