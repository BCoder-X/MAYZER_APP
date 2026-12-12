import { createContext, useContext, useState, useEffect, useMemo } from 'react';
import api from '../services/api';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [usuario,        setUsuario]        = useState(null);
  const [cargando,       setCargando]       = useState(true);
  const [recienLogueado, setRecienLogueado] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    const raw   = localStorage.getItem('usuario');

    if (token && raw) {
      try {
        setUsuario(JSON.parse(raw));
      } catch {
        localStorage.clear();
      }
    }
    setCargando(false);
  }, []);

  async function login(nombre_usuario, contrasena) {
    const { data } = await api.post('/auth/login', { nombre_usuario, contrasena });
    localStorage.setItem('accessToken', data.accessToken);
    localStorage.setItem('usuario',     JSON.stringify(data.usuario));
    sessionStorage.removeItem('splash_shown');
    setRecienLogueado(true);
    setUsuario(data.usuario);
    return data.usuario;
  }

  async function logout() {
    try {
      await api.post('/auth/logout', {}, { withCredentials: true });
    } catch {}
    localStorage.clear();
    sessionStorage.removeItem('splash_shown');
    setRecienLogueado(false);
    setUsuario(null);
  }

  // Actualiza datos visibles del usuario (p. ej. nombre) sin volver a iniciar sesión.
  function actualizarUsuario(parcial) {
    setUsuario((prev) => {
      if (!prev) return prev;
      const nuevo = { ...prev, ...parcial };
      localStorage.setItem('usuario', JSON.stringify(nuevo));
      return nuevo;
    });
  }

  function marcarSplashMostrado() {
    sessionStorage.setItem('splash_shown', '1');
    setRecienLogueado(false);
  }

  const value = useMemo(() => ({
    usuario,
    login,
    logout,
    actualizarUsuario,
    cargando,
    recienLogueado,
    marcarSplashMostrado,
    esAdmin:        usuario?.rol_id === 1,
    esInstructor:   usuario?.rol_id === 2,
    esSupervisor: usuario?.rol_id === 3,
    esGerente:    usuario?.rol_id === 4,
  }), [usuario, cargando, recienLogueado]);   // (las funciones solo usan setters estables)

  return (
    <AuthCtx.Provider value={value}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
