import api from './api';

const RespaldoService = {
  estado:    ()                  => api.get('/respaldos').then(r => r.data),
  solicitar: ()                  => api.post('/respaldos').then(r => r.data),
  // POST con la contraseña en el cuerpo (nunca en la URL). Sin límite de tiempo: el archivo puede ser grande.
  descargar: (id, contrasena)    => api.post(`/respaldos/${id}/descargar`, { contrasena }, { responseType: 'blob', timeout: 0 }),
};

export default RespaldoService;
