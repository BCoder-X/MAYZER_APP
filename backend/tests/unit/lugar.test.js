const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizarNombreLugar, validarLugar } = require('../../src/utils/lugar.utils');

test('normaliza tildes, mayúsculas y espacios', () => {
  assert.equal(normalizarNombreLugar('  ÁULA   Magna '), 'aula magna');
  assert.equal(normalizarNombreLugar('Aula Magna'), normalizarNombreLugar('aula  magna'));
});

test('no fusiona lugares realmente distintos', () => {
  assert.notEqual(normalizarNombreLugar('Aula 1'), normalizarNombreLugar('Aula 10'));
  assert.notEqual(normalizarNombreLugar('Aula 1'), normalizarNombreLugar('Aula 2'));
  assert.notEqual(normalizarNombreLugar('Sala A'), normalizarNombreLugar('Sala B'));
});

test('valida el nombre', () => {
  assert.ok(validarLugar({}).error);
  assert.ok(validarLugar({ nombre: '   ' }).error);
  assert.ok(validarLugar({ nombre: 'A' }).error);
  assert.ok(validarLugar({ nombre: '---' }).error);
  assert.ok(validarLugar({ nombre: '<b>' }).error);
  assert.ok(validarLugar({ nombre: 'x'.repeat(201) }).error);
  assert.deepEqual(validarLugar({ nombre: '  Aula   5 ' }).datos, { nombre: 'Aula 5', direccion: null, capacidad: null });
});

test('valida dirección y capacidad', () => {
  assert.ok(validarLugar({ nombre: 'Aula 5', capacidad: 0 }).error);
  assert.ok(validarLugar({ nombre: 'Aula 5', capacidad: 2.5 }).error);
  assert.ok(validarLugar({ nombre: 'Aula 5', capacidad: 'abc' }).error);
  assert.ok(validarLugar({ nombre: 'Aula 5', capacidad: 10001 }).error);
  assert.ok(validarLugar({ nombre: 'Aula 5', direccion: 'x'.repeat(201) }).error);
  assert.equal(validarLugar({ nombre: 'Aula 5', capacidad: '30', direccion: ' Calle 1 ' }).datos.capacidad, 30);
  assert.equal(validarLugar({ nombre: 'Aula 5', capacidad: '' }).datos.capacidad, null);
});
