import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { variacion, textoVariacion, atajosPeriodo, mismoPeriodo, porcentajeOcupacion } from '../src/utils/reportes.js';

vi.mock('../src/services', () => ({
  ReporteService: { resumen: vi.fn(), descargarZipAnual: vi.fn() },
}));
vi.mock('../src/hooks/useToast.jsx', () => ({ useToast: () => vi.fn() }));
vi.mock('../src/utils/descarga.js', () => ({
  descargarArchivo: vi.fn().mockResolvedValue(),
  urlExportarReporte: (t, a, m, f) => `/x/${t}/${a}/${m}/${f}`,
  nombreArchivoReporte: (t, a, m, e) => `${t}.${e}`,
}));

import Reportes from '../src/pages/admin/Reportes.jsx';
import { ReporteService } from '../src/services';
import { descargarArchivo } from '../src/utils/descarga.js';

const RESUMEN = {
  aspirantes: { total: 20, pendientes: 5, pre_aprobados: 3, asignados: 10, rechazados: 2 },
  grupos: { total: 4, programados: 1, en_curso: 2, finalizados: 1 },
  solicitudes: { total: 12, pendientes: 4, en_revision: 2, aprobadas: 6, rechazadas: 0 },
  cursosPopulares: [{ curso_requerido: 'Soldadura', total: 9 }],
  empresasTop: [{ nombre: 'Aspirante SA', aspirantes: 7 }],
  empresasRankingSolicitudes: [{ nombre: 'Solicitante SAS', total_solicitudes: 5, total_aspirantes: 2 }],
  ocupacion: { cupos: 100, inscritos: 40 },
  anterior: { aspirantes: 10, grupos: 4, solicitudes: 12 },
};

describe('utils/reportes', () => {
  it('variacion: sube, baja, igual y sin base', () => {
    expect(variacion(12, 10)).toEqual({ dir: 'sube', pct: 20 });
    expect(variacion(5, 10)).toEqual({ dir: 'baja', pct: 50 });
    expect(variacion(7, 7)).toEqual({ dir: 'igual', pct: 0 });
    expect(variacion(3, 0)).toEqual({ dir: 'sube', pct: null });
    expect(variacion(0, 0)).toEqual({ dir: 'igual', pct: 0 });
    expect(variacion(3, undefined)).toBeNull();
  });
  it('textoVariacion', () => {
    expect(textoVariacion({ dir: 'sube', pct: 20 })).toBe('▲ 20 %');
    expect(textoVariacion({ dir: 'baja', pct: 5 })).toBe('▼ 5 %');
    expect(textoVariacion({ dir: 'sube', pct: null })).toBe('▲ Nuevo');
    expect(textoVariacion(null)).toBe('');
  });
  it('atajosPeriodo: enero → mes pasado es diciembre del año anterior', () => {
    const [mes, pasado, anio] = atajosPeriodo(new Date(2026, 0, 15));
    expect(mes).toMatchObject({ anio: 2026, mes: 1 });
    expect(pasado).toMatchObject({ anio: 2025, mes: 12 });
    expect(anio).toMatchObject({ anio: 2026, mes: '' });
    expect(mismoPeriodo({ anio: 2026, mes: '' }, anio)).toBe(true);
    expect(mismoPeriodo({ anio: 2026, mes: '3' }, { anio: 2026, mes: 3 })).toBe(true);
  });
  it('porcentajeOcupacion', () => {
    expect(porcentajeOcupacion({ cupos: 100, inscritos: 40 })).toBe(40);
    expect(porcentajeOcupacion({ cupos: 0, inscritos: 0 })).toBeNull();
  });
});

describe('Reportes (pantalla)', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('muestra indicadores con variación y ocupación', async () => {
    ReporteService.resumen.mockResolvedValue({ data: RESUMEN });
    render(<Reportes />);
    expect(await screen.findByText('Ocupación de cupos')).toBeTruthy();
    expect(screen.getByText('40%')).toBeTruthy();
    expect(screen.getByText(/▲ 100 %/)).toBeTruthy();       // aspirantes 20 vs 10
    expect(screen.getByText(/2 en revisión/)).toBeTruthy();
  });

  it('error de carga: ofrece Reintentar y recupera', async () => {
    ReporteService.resumen.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce({ data: RESUMEN });
    render(<Reportes />);
    fireEvent.click(await screen.findByText('Reintentar'));
    expect(await screen.findByText('Ocupación de cupos')).toBeTruthy();
    expect(ReporteService.resumen).toHaveBeenCalledTimes(2);
  });

  it('un solo menú Exportar: PDF/Excel por reporte y ZIP', async () => {
    ReporteService.resumen.mockResolvedValue({ data: RESUMEN });
    render(<Reportes />);
    await screen.findByText('Ocupación de cupos');
    expect(screen.queryByLabelText('Aspirantes en PDF')).toBeNull();     // cerrado por defecto
    fireEvent.click(screen.getByText('Exportar'));
    expect(screen.queryByLabelText('Empresas en PDF')).toBeNull();       // empresas: solo Excel
    fireEvent.click(screen.getByLabelText('Grupos en PDF'));
    await waitFor(() => expect(descargarArchivo).toHaveBeenCalledTimes(1));
    expect(descargarArchivo.mock.calls[0][0]).toContain('/grupos/');
    fireEvent.click(screen.getByText('Exportar'));
    fireEvent.click(screen.getByText('Todo en un ZIP'));
    await waitFor(() => expect(ReporteService.descargarZipAnual).toHaveBeenCalled());
  });

  it('pestaña Empresas: alterna entre solicitudes y aspirantes', async () => {
    ReporteService.resumen.mockResolvedValue({ data: RESUMEN });
    render(<Reportes />);
    await screen.findByText('Soldadura');
    fireEvent.click(screen.getByText('Empresas'));
    expect(screen.getByText('Solicitante SAS')).toBeTruthy();
    fireEvent.click(screen.getByText('Por aspirantes'));
    expect(screen.getByText('Aspirante SA')).toBeTruthy();
  });

  it('un atajo cambia el periodo y vuelve a consultar', async () => {
    ReporteService.resumen.mockResolvedValue({ data: RESUMEN });
    render(<Reportes />);
    await screen.findByText('Ocupación de cupos');
    fireEvent.click(screen.getByText('Este mes'));
    await waitFor(() => expect(ReporteService.resumen).toHaveBeenCalledTimes(2));
    expect(ReporteService.resumen.mock.calls[1][0].mes).toBe(new Date().getMonth() + 1);
  });
});
