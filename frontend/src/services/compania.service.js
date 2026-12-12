import api from './api';

// Compañías (clientes de MAYZER) — solo SUPERVISOR. El backend valida plan, cupo y alcance.
const CompaniaService = {
  listar:          ()           => api.get('/companias'),
  crear:           (datos)      => api.post('/companias', datos),
  actualizar:      (id, datos)  => api.patch(`/companias/${id}`, datos),
  toggleEstado:    (id, accion) => api.patch(`/companias/${id}/${accion}`),            // activar | desactivar
  moverCuenta:     (sedeId, companiaId) => api.patch(`/companias/cuentas/${sedeId}`, { compania_id: companiaId }),
  crearGerente:    (id, datos)  => api.post(`/companias/${id}/gerente`, datos),
  toggleGerente:   (id, accion) => api.patch(`/companias/${id}/gerente/${accion}`),
  passwordGerente: (id, contrasena) => api.patch(`/companias/${id}/gerente/contrasena`, { contrasena }),

  // Supervisión empresarial (rol GERENTE, solo lectura). La compañía sale de la sesión.
  miCompania:      ()           => api.get('/mi-compania/resumen'),
  detalleCuenta:   (sedeId)     => api.get(`/mi-compania/cuentas/${sedeId}`),
};

export default CompaniaService;
