
import api from './api';

// El PDF ya no es público: se descarga con el token y se abre desde un blob.
// La pestaña se abre antes del await para que el navegador no la bloquee.
async function abrirDocumento(archivo) {
  const pestana = window.open('', '_blank');
  try {
    const { data } = await api.get(`/documentos/${encodeURIComponent(archivo)}`, { responseType: 'blob' });
    const url = URL.createObjectURL(new Blob([data], { type: 'application/pdf' }));
    if (pestana) pestana.location.href = url; else window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) {
    if (pestana) pestana.close();
    throw e;
  }
}

const AspiranteService = {
  abrirDocumento,

  listar: (params) => api.get('/aspirantes', { params }),

  preAprobar: (id) => api.patch(`/aspirantes/${id}/pre-aprobar`),

  rechazar: (id, motivo) => api.patch(`/aspirantes/${id}/rechazar`, { motivo }),

  asignar: (id, grupoId) => api.patch(`/aspirantes/${id}/asignar`, { grupo_id: grupoId }),

  desasignar: (id) => api.patch(`/aspirantes/${id}/desasignar`),

  restablecer: (id) => api.patch(`/aspirantes/${id}/restablecer`),

  verUno: (id) => api.get(`/aspirantes/${id}`),
};

export default AspiranteService;
