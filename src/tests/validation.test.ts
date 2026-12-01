import { describe, expect, it } from 'vitest';
import { leadershipTraining } from '../data/leadershipTraining';
import { validateTraining } from '../engine/validation';
import {
  addConnection,
  addWord,
  buildTrainingFromSpec,
  createEmptyTraining,
  exportTraining,
  parseTrainingJson,
  quickInsert,
  removeWord,
  toggleConnection,
} from '../engine/trainingFactory';
import type { Training } from '../types';

const codes = (t: Training) => validateTraining(t).errors.map((e) => e.code);

const small = () =>
  buildTrainingFromSpec({
    id: 's',
    title: 'Pequeno',
    description: '',
    central: 'Centro',
    words: [{ label: 'Alfa' }, { label: 'Beta' }],
    links: [
      ['Centro', 'Alfa'],
      ['Alfa', 'Beta'],
    ],
  });

describe('validateTraining', () => {
  it('o treinamento demonstrativo é válido', () => {
    const r = validateTraining(leadershipTraining);
    expect(r.errors).toEqual([]);
    expect(r.valid).toBe(true);
  });

  it('exige palavra central existente', () => {
    expect(codes({ ...small(), centralNodeId: 'nao-existe' })).toContain('missing-central');
  });

  it('detecta identificadores duplicados', () => {
    const t = small();
    const dup = { ...t, nodes: [...t.nodes, { id: 'alfa', label: 'Gama', alternatives: [] }] };
    expect(codes(dup)).toContain('duplicate-node-id');
  });

  it('detecta respostas ambíguas após normalização', () => {
    const t = small();
    const amb = { ...t, nodes: t.nodes.map((n) => (n.label === 'Beta' ? { ...n, alternatives: ['ALFA'] } : n)) };
    expect(codes(amb)).toContain('ambiguous-answer');
  });

  it('detecta conexões com nós inexistentes', () => {
    const t = small();
    expect(codes({ ...t, connections: [...t.connections, { id: 'x', source: 'alfa', target: 'zzz' }] })).toContain(
      'dangling-connection',
    );
  });

  it('detecta conexões duplicadas (em qualquer ordem)', () => {
    const t = small();
    expect(codes({ ...t, connections: [...t.connections, { id: 'y', source: 'alfa', target: 'centro' }] })).toContain(
      'duplicate-connection',
    );
  });

  it('detecta conexão de uma palavra com ela mesma', () => {
    const t = small();
    expect(codes({ ...t, connections: [...t.connections, { id: 'z', source: 'beta', target: 'beta' }] })).toContain(
      'self-connection',
    );
  });

  it('detecta palavras sem caminho até a central', () => {
    const t = addWord(small(), 'Isolada').training;
    const r = validateTraining(t);
    expect(r.errors.map((e) => e.code)).toContain('unreachable-node');
    expect(r.errors[0]?.message).toContain('Isolada');
  });

  it('avisa quando uma resposta é prefixo de outra', () => {
    let t = small();
    t = addWord(t, 'Alfabeto').training;
    t = addConnection(t, 'centro', 'alfabeto');
    const r = validateTraining(t);
    expect(r.valid).toBe(true);
    expect(r.warnings.map((w) => w.code)).toContain('prefix-answer');
  });
});

describe('edição de treinamentos', () => {
  it('cria um desafio inteiramente novo jogável', () => {
    let t = createEmptyTraining();
    t = { ...t, title: 'Vendas', nodes: t.nodes.map((n) => ({ ...n, label: 'Vendas' })) };
    const q = quickInsert(t, 'Negociação | negociar | Chegar a um acordo\nProspecção\nFechamento', t.centralNodeId);
    expect(q.added).toHaveLength(3);
    expect(q.training.nodes.find((n) => n.label === 'Negociação')?.alternatives).toEqual(['negociar']);
    expect(validateTraining(q.training).valid).toBe(true);
  });

  it('inserção rápida reaproveita palavras existentes', () => {
    const q = quickInsert(small(), 'alfa\nGama', 'beta');
    expect(q.skipped).toEqual(['alfa']);
    expect(q.added.map((n) => n.label)).toEqual(['Gama']);
  });

  it('toggleConnection adiciona e remove sem duplicar', () => {
    const t = small();
    const added = toggleConnection(t, 'centro', 'beta');
    expect(added.connections).toHaveLength(3);
    expect(toggleConnection(added, 'beta', 'centro').connections).toHaveLength(2);
    expect(addConnection(t, 'alfa', 'alfa')).toBe(t);
  });

  it('remover palavra remove suas conexões', () => {
    const t = removeWord(small(), 'alfa');
    expect(t.connections).toHaveLength(0);
  });

  it('exporta e importa JSON preservando a rede', () => {
    const json = exportTraining(leadershipTraining);
    const back = parseTrainingJson(json);
    expect(back.nodes).toEqual(leadershipTraining.nodes);
    expect(back.connections).toEqual(leadershipTraining.connections);
    expect(back.builtIn).toBeUndefined();
    expect(validateTraining(back).valid).toBe(true);
  });

  it('importação rejeita arquivos inválidos com mensagem clara', () => {
    expect(() => parseTrainingJson('{')).toThrow('JSON válido');
    expect(() => parseTrainingJson('{"title":"x"}')).toThrow('lista de palavras');
  });
});
