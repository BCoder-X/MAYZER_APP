/**
 * tests/lanzamiento.test.jsx
 * Verifica los requisitos de publicación: versión de lanzamiento única (1.0.0.0), créditos,
 * página pública de ayuda/privacidad y ausencia de fuentes externas.
 */
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pkg from '../package.json';
import { VERSION_APP, AUTORIA } from '../src/config/acercaDe.js';
import Ayuda from '../src/pages/public/Ayuda.jsx';

const raiz = resolve(__dirname, '..', '..');
const leer = (...r) => readFileSync(resolve(raiz, ...r), 'utf-8');

describe('Versión de lanzamiento', () => {
  it('es la misma en VERSION, frontend, backend, notas de versión y licencias', () => {
    const v = leer('VERSION').trim();
    const back = JSON.parse(leer('backend', 'package.json'));
    expect(v).toMatch(/^\d+\.\d+\.\d+\.\d+$/);             // cuatro números
    expect(VERSION_APP).toBe(v);
    expect(pkg.mayzerVersion).toBe(v);
    expect(back.mayzerVersion).toBe(v);
    expect(pkg.version).toBe(v.split('.').slice(0, 3).join('.'));   // semver de tres números que exige npm
    expect(back.version).toBe(pkg.version);
    expect(leer('NOTAS_DE_VERSION.md')).toContain(`Versión ${v}`);
    expect(leer('THIRD_PARTY_LICENSES.md')).toContain(v);
    expect(leer('SECURITY.md')).toContain(v);
  });
  it('la primera versión de lanzamiento es 1.0.0.0', () => {
    expect(leer('NOTAS_DE_VERSION.md')).toContain('Versión 1.0.0.0');
  });
});

describe('Créditos', () => {
  it('declara autor y alias correctos en la interfaz y en los package.json', () => {
    expect(AUTORIA.desarrollador).toBe('Bryan David López Campos');
    expect(AUTORIA.alias).toBe('BCoder-X');
    for (const f of [pkg, JSON.parse(leer('backend', 'package.json'))]) {
      expect(f.author).toContain('Bryan David López Campos');
      expect(f.author).toContain('BCoder-X');
    }
  });
});

describe('Página pública /ayuda', () => {
  it('se muestra sin sesión con ayuda, versión, privacidad, condiciones y contacto', () => {
    render(<MemoryRouter initialEntries={['/ayuda']}><Ayuda /></MemoryRouter>);
    expect(screen.getAllByText(/1\.0\.0\.0/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Política de privacidad y tratamiento/i)).toBeTruthy();
    expect(screen.getAllByText(/Condiciones de uso/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Contacto: consultas/i)).toBeTruthy();
    expect(screen.getAllByText(/BCoder-X/).length).toBeGreaterThan(0);
  });
});

describe('Sin recursos de terceros', () => {
  it('index.html y la CSP no usan Google Fonts', () => {
    expect(leer('frontend', 'index.html')).not.toMatch(/googleapis|gstatic/);
    expect(leer('frontend', 'security-headers.conf')).not.toMatch(/googleapis|gstatic/);
  });
});
