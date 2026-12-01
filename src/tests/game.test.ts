import { beforeEach, describe, expect, it } from 'vitest';
import { leadershipTraining as T } from '../data/leadershipTraining';
import {
  createGameState,
  discoverableCount,
  evaluateAnswer,
  getAvailableIds,
  getVisibility,
  maskedLabel,
  requestHint,
  submitAnswer,
  tick,
  unlockedHintText,
} from '../engine/game';
import { buildGameResult } from '../engine/result';
import { applyScoreDelta } from '../engine/scoring';
import { buildTrainingFromSpec } from '../engine/trainingFactory';
import type { GameState, Training } from '../types';

const id = (label: string) => {
  const node = T.nodes.find((n) => n.label === label);
  if (!node) throw new Error(label);
  return node.id;
};

function play(state: GameState, ...answers: string[]): GameState {
  return answers.reduce((s, a) => submitAnswer(T, s, a, { source: 'manual' }).state, state);
}

describe('estado inicial', () => {
  it('começa com a palavra central revelada e as vizinhas disponíveis', () => {
    const s = createGameState(T, 'review');
    expect(s.discoveredIds).toEqual([T.centralNodeId]);
    expect(new Set(getAvailableIds(T, s))).toEqual(
      new Set(['Comunicação', 'Empatia', 'Delegação', 'Feedback', 'Estratégia'].map(id)),
    );
    const vis = getVisibility(T, s);
    expect(vis.get(T.centralNodeId)).toBe('central');
    expect(vis.get(id('Clareza'))).toBe('hidden');
  });
});

describe('descoberta de palavras', () => {
  let s: GameState;
  beforeEach(() => {
    s = createGameState(T, 'review');
  });

  it('aceita resposta sem acento e com caixa diferente', () => {
    const r = submitAnswer(T, s, 'COMUNICACAO', { source: 'auto' });
    expect(r.evaluation).toEqual({ kind: 'correct', nodeId: id('Comunicação') });
    expect(r.state.discoveredIds).toContain(id('Comunicação'));
    expect(r.state.score).toBe(100);
  });

  it('aceita respostas alternativas configuradas', () => {
    const r = submitAnswer(T, s, 'delegar', { source: 'manual' });
    expect(r.evaluation.kind).toBe('correct');
    expect(r.state.discoveredIds).toContain(id('Delegação'));
  });

  it('desbloqueia as palavras adjacentes', () => {
    const r = submitAnswer(T, s, 'Comunicação', { source: 'manual' });
    expect(new Set(r.unlockedIds)).toEqual(new Set(['Clareza', 'Escuta ativa', 'Assertividade'].map(id)));
  });

  it('bloqueia palavras ainda não conectadas a uma descoberta, sem revelar nem penalizar', () => {
    const r = submitAnswer(T, s, 'Autonomia', { source: 'manual' });
    expect(r.evaluation).toEqual({ kind: 'locked', nodeId: id('Autonomia') });
    expect(r.state.discoveredIds).not.toContain(id('Autonomia'));
    expect(r.state.score).toBe(0);
    expect(r.state.wrongAttempts).toBe(0);
    expect(r.state.attempts.at(-1)?.outcome).toBe('locked');
  });

  it('não contabiliza duas vezes uma palavra já descoberta', () => {
    const once = play(s, 'Empatia');
    const twice = submitAnswer(T, once, 'empatia', { source: 'manual' });
    expect(twice.evaluation.kind).toBe('repeated');
    expect(twice.state.score).toBe(once.score);
    expect(twice.state.discoveredIds.filter((x) => x === id('Empatia'))).toHaveLength(1);
  });

  it('a palavra central não pontua', () => {
    const r = submitAnswer(T, s, 'Liderança', { source: 'manual' });
    expect(r.evaluation.kind).toBe('repeated');
    expect(r.state.score).toBe(0);
  });

  it('digitação automática não penaliza respostas erradas', () => {
    const r = submitAnswer(T, s, 'banana', { source: 'auto' });
    expect(r.state).toBe(s);
  });
});

describe('conexões múltiplas e transversais', () => {
  it('Escuta ativa pode ser descoberta via Empatia (conexão transversal)', () => {
    const s = play(createGameState(T, 'review'), 'Empatia');
    expect(evaluateAnswer(T, s, 'escuta ativa')).toEqual({ kind: 'correct', nodeId: id('Escuta ativa') });
  });

  it('Autonomia pode ser descoberta via Confiança, sem passar por Delegação', () => {
    const s = play(createGameState(T, 'review'), 'Empatia', 'Confiança');
    expect(s.discoveredIds).not.toContain(id('Delegação'));
    expect(evaluateAnswer(T, s, 'autonomia').kind).toBe('correct');
  });

  it('Indicadores fica disponível via Responsabilidade', () => {
    const s = play(createGameState(T, 'review'), 'Delegação', 'Responsabilidade');
    expect(getAvailableIds(T, s)).toContain(id('Indicadores'));
  });

  it('uma palavra já disponível não é "desbloqueada" de novo por outro vizinho', () => {
    const s = play(createGameState(T, 'review'), 'Comunicação');
    const r = submitAnswer(T, s, 'Empatia', { source: 'manual' });
    expect(r.unlockedIds).not.toContain(id('Escuta ativa'));
  });
});

describe('pontuação', () => {
  it('penaliza tentativas incorretas submetidas sem ficar negativa', () => {
    const s = createGameState(T, 'review');
    const r = submitAnswer(T, s, 'banana', { source: 'manual' });
    expect(r.state.wrongAttempts).toBe(1);
    expect(r.state.score).toBe(0);
    const s2 = play(s, 'Empatia', 'banana');
    expect(s2.score).toBe(90);
  });

  it('applyScoreDelta nunca retorna valor negativo', () => {
    expect(applyScoreDelta(5, -25)).toBe(0);
    expect(applyScoreDelta(100, -25)).toBe(75);
  });

  it('usa os valores configurados no treinamento', () => {
    const custom: Training = {
      ...T,
      settings: { ...T.settings, scoring: { discoverPoints: 7, wrongAttemptPenalty: 2, hintPenalty: 3, completionBonus: 0 } },
    };
    const r = submitAnswer(custom, createGameState(custom, 'review'), 'Empatia', { source: 'manual' });
    expect(r.state.score).toBe(7);
  });
});

describe('dicas', () => {
  it('primeira dica mostra o texto do instrutor e custa pontos', () => {
    const s = play(createGameState(T, 'review'), 'Empatia');
    const h = requestHint(T, s, id('Comunicação'));
    expect(h.ok).toBe(true);
    if (!h.ok) return;
    expect(h.text).toContain('alinhar expectativas');
    expect(h.state.score).toBe(75);
    expect(h.state.hintsUsed).toBe(1);
    expect(unlockedHintText(T, h.state, id('Comunicação'))).toContain('alinhar');
    const node = T.nodes.find((n) => n.id === id('Comunicação'));
    if (!node) throw new Error();
    expect(maskedLabel(T, h.state, node)).toBe('C·········O');
  });

  it('dicas seguintes revelam letras', () => {
    let s = createGameState(T, 'review');
    for (let i = 0; i < 2; i += 1) {
      const h = requestHint(T, s, id('Empatia'));
      if (!h.ok) throw new Error('hint');
      s = h.state;
    }
    const node = T.nodes.find((n) => n.id === id('Empatia'));
    if (!node) throw new Error();
    expect(maskedLabel(T, s, node)).toBe('EM····A');
  });

  it('não permite dica para palavra bloqueada', () => {
    const h = requestHint(T, createGameState(T, 'review'), id('Autonomia'));
    expect(h).toMatchObject({ ok: false, reason: 'unavailable' });
  });

  it('dicas ficam desativadas por padrão no modo avaliação', () => {
    const s = createGameState(T, 'evaluation');
    expect(s.hintsEnabled).toBe(false);
    expect(requestHint(T, s)).toMatchObject({ ok: false, reason: 'disabled' });
  });

  it('escolhe automaticamente uma palavra disponível quando nenhuma é indicada', () => {
    const h = requestHint(T, createGameState(T, 'review'));
    expect(h.ok).toBe(true);
    if (h.ok) expect(getAvailableIds(T, createGameState(T, 'review'))).toContain(h.nodeId);
  });
});

describe('finalização da partida', () => {
  const allAnswers = T.nodes.filter((n) => n.id !== T.centralNodeId).map((n) => n.label);

  it('conclui ao descobrir todas as palavras e soma o bônus', () => {
    let s = createGameState(T, 'review');
    // Descobre em ondas até completar (ordem independente da adjacência).
    for (let round = 0; round < 5; round += 1) s = play(s, ...allAnswers);
    expect(s.status).toBe('completed');
    expect(s.score).toBe(discoverableCount(T) * 100 + 250);
    const result = buildGameResult(T, s);
    expect(result.discoveredCount).toBe(20);
    expect(result.totalCount).toBe(20);
    expect(result.status).toBe('completed');
  });

  it('não aceita respostas após o fim', () => {
    let s = createGameState(T, 'review');
    for (let round = 0; round < 5; round += 1) s = play(s, ...allAnswers);
    const r = submitAnswer(T, s, 'banana', { source: 'manual' });
    expect(r.state).toBe(s);
  });

  it('encerra por tempo no modo avaliação', () => {
    let s = createGameState(T, 'evaluation');
    expect(s.timeLimitMs).toBe(600_000);
    s = tick(s, 599_000);
    expect(s.status).toBe('playing');
    s = tick(s, 5_000);
    expect(s.status).toBe('timeout');
    expect(s.elapsedMs).toBe(600_000);
  });

  it('modo revisão não tem limite de tempo', () => {
    const s = tick(createGameState(T, 'review'), 10_000_000);
    expect(s.status).toBe('playing');
  });

  it('treinamento mínimo: uma palavra conclui a rede', () => {
    const tiny = buildTrainingFromSpec({ id: 't', title: 'T', description: '', central: 'A', words: [{ label: 'B' }], links: [['A', 'B']] });
    const r = submitAnswer(tiny, createGameState(tiny, 'review'), 'b', { source: 'auto' });
    expect(r.completed).toBe(true);
    expect(r.state.score).toBe(350);
  });
});

describe('aceitação automática com prefixos', () => {
  it('detecta respostas que são início de outra mais longa', async () => {
    const { isPrefixOfLongerAnswer } = await import('../engine/game');
    expect(isPrefixOfLongerAnswer(T, 'Prioridade')).toBe(true);
    expect(isPrefixOfLongerAnswer(T, 'Prioridades')).toBe(false);
    expect(isPrefixOfLongerAnswer(T, 'Empatia')).toBe(false);
  });
});

describe('partida encerrada', () => {
  it('não avalia respostas após o tempo esgotar', () => {
    const s = tick(createGameState(T, 'evaluation'), 700_000);
    const r = submitAnswer(T, s, 'Comunicação', { source: 'auto' });
    expect(r.evaluation.kind).toBe('empty');
    expect(r.state).toBe(s);
  });
});
