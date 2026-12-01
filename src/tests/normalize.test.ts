import { describe, expect, it } from 'vitest';
import { normalizeAnswer, slugify, tidyLabel } from '../utils/normalize';

describe('normalizeAnswer', () => {
  it('ignora maiúsculas e minúsculas', () => {
    expect(normalizeAnswer('LIDERANÇA')).toBe(normalizeAnswer('liderança'));
  });
  it('ignora acentos e cedilha', () => {
    expect(normalizeAnswer('Comunicação')).toBe('comunicacao');
    expect(normalizeAnswer('Estratégia')).toBe(normalizeAnswer('estrategia'));
  });
  it('ignora espaços extras e hifens', () => {
    expect(normalizeAnswer('  Escuta   ativa ')).toBe('escutaativa');
    expect(normalizeAnswer('escuta-ativa')).toBe('escutaativa');
    expect(normalizeAnswer('Melhoria - Contínua')).toBe(normalizeAnswer('melhoria continua'));
  });
  it('retorna vazio para entradas sem letras', () => {
    expect(normalizeAnswer('  - ')).toBe('');
  });
});

describe('helpers de texto', () => {
  it('tidyLabel colapsa espaços', () => {
    expect(tidyLabel('  Escuta    ativa ')).toBe('Escuta ativa');
  });
  it('slugify gera ids legíveis', () => {
    expect(slugify('Melhoria contínua')).toBe('melhoria-continua');
    expect(slugify('***')).toBe('palavra');
  });
});
