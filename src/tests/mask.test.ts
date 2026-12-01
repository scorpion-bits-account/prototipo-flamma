import { describe, expect, it } from 'vitest';
import { describeMasked, letterCount, maskWord } from '../engine/mask';

describe('maskWord', () => {
  it('mostra primeira e última letra e mantém o tamanho', () => {
    expect(maskWord('Comunicação')).toBe('C·········O');
    expect(maskWord('Comunicação')).toHaveLength('Comunicação'.length);
  });
  it('preserva espaços de palavras compostas', () => {
    expect(maskWord('Escuta ativa')).toBe('E····· ····A');
  });
  it('revela letras adicionais a partir do início, sem revelar tudo', () => {
    expect(maskWord('Empatia', 2)).toBe('EMP···A');
    expect(maskWord('Empatia', 99)).toBe('EMPAT·A');
  });
  it('conta letras sem espaços', () => {
    expect(letterCount('Escuta ativa')).toBe(11);
    expect(describeMasked('Feedback')).toContain('8 letras');
  });
});
