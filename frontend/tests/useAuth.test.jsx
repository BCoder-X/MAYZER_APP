import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { AuthProvider, useAuth } from '../src/hooks/useAuth.jsx';

let ctx;
function Sonda() { ctx = useAuth(); return <span data-testid="n">{ctx.usuario?.nombre}</span>; }

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('accessToken', 'tok');
  localStorage.setItem('usuario', JSON.stringify({ id: 1, nombre: 'María', rol_id: 1, sede_id: 5, sede_nombre: 'Sede Centro' }));
});

describe('useAuth.actualizarUsuario', () => {
  it('actualiza el nombre visible y lo persiste sin tocar rol ni sede', async () => {
    render(<AuthProvider><Sonda /></AuthProvider>);
    expect(await screen.findByTestId('n')).toHaveTextContent('María');
    act(() => ctx.actualizarUsuario({ nombre: 'Ana Pérez' }));
    expect(screen.getByTestId('n')).toHaveTextContent('Ana Pérez');
    const guardado = JSON.parse(localStorage.getItem('usuario'));
    expect(guardado).toMatchObject({ nombre: 'Ana Pérez', rol_id: 1, sede_id: 5, sede_nombre: 'Sede Centro' });
    expect(localStorage.getItem('accessToken')).toBe('tok');
  });
});
