/**
 * Motor de regras do Flamma Conecta.
 *
 * Funções puras: recebem o treinamento e o estado atual e devolvem um novo estado.
 * Não dependem de React, D3 nem do navegador — podem rodar em testes, em um servidor
 * ou em um futuro modo multiplayer.
 */
import type {
  AttemptRecord,
  GameMode,
  GameState,
  NodeVisibility,
  Training,
  WordNode,
} from '../types';
import { normalizeAnswer } from '../utils/normalize';
import { randomId } from '../utils/id';
import { getGraphIndex } from './graph';
import { maskWord } from './mask';
import { applyScoreDelta, scoreDeltaFor } from './scoring';

export interface CreateGameOptions {
  now?: Date;
  id?: string;
}

export function createGameState(
  training: Training,
  mode: GameMode,
  options: CreateGameOptions = {},
): GameState {
  const now = options.now ?? new Date();
  const limit = training.settings.evaluationTimeLimitSeconds;
  return {
    id: options.id ?? randomId('game'),
    trainingId: training.id,
    trainingVersion: training.updatedAt,
    mode,
    status: 'playing',
    discoveredIds: [training.centralNodeId],
    discoveries: [],
    hintLevels: {},
    hintsUsed: 0,
    hintsEnabled: mode === 'review' ? true : training.settings.allowHintsInEvaluation,
    wrongAttempts: 0,
    attempts: [],
    score: 0,
    elapsedMs: 0,
    timeLimitMs: mode === 'evaluation' && limit && limit > 0 ? limit * 1000 : null,
    startedAt: now.toISOString(),
  };
}

/* ------------------------------------------------------------------ */
/* Consultas                                                           */
/* ------------------------------------------------------------------ */

export function isDiscovered(state: GameState, nodeId: string): boolean {
  return state.discoveredIds.includes(nodeId);
}

/** Uma palavra está acessível se ainda não foi descoberta e tem vizinho descoberto. */
export function isAvailable(training: Training, state: GameState, nodeId: string): boolean {
  if (isDiscovered(state, nodeId)) return false;
  const neighbors = getGraphIndex(training).adjacency.get(nodeId);
  if (!neighbors) return false;
  for (const n of neighbors) if (state.discoveredIds.includes(n)) return true;
  return false;
}

export function getAvailableIds(training: Training, state: GameState): string[] {
  return training.nodes.filter((n) => isAvailable(training, state, n.id)).map((n) => n.id);
}

export function getVisibility(training: Training, state: GameState): Map<string, NodeVisibility> {
  const map = new Map<string, NodeVisibility>();
  const discovered = new Set(state.discoveredIds);
  for (const node of training.nodes) {
    if (node.id === training.centralNodeId) map.set(node.id, 'central');
    else if (discovered.has(node.id)) map.set(node.id, 'discovered');
    else map.set(node.id, 'hidden');
  }
  for (const id of getAvailableIds(training, state)) map.set(id, 'available');
  return map;
}

/** Palavras descobríveis (todas, exceto a central). */
export function discoverableCount(training: Training): number {
  return training.nodes.filter((n) => n.id !== training.centralNodeId).length;
}

export function discoveredCount(training: Training, state: GameState): number {
  return state.discoveredIds.filter((id) => id !== training.centralNodeId).length;
}

export function remainingTimeMs(state: GameState): number | null {
  return state.timeLimitMs === null ? null : Math.max(0, state.timeLimitMs - state.elapsedMs);
}

/** Texto exibido para uma palavra disponível (com letras abertas por dicas). */
export function maskedLabel(training: Training, state: GameState, node: WordNode): string {
  return maskWord(node.label, revealedLetters(training, state, node.id));
}

/* ------------------------------------------------------------------ */
/* Respostas                                                           */
/* ------------------------------------------------------------------ */

export type AnswerEvaluation =
  | { kind: 'empty' }
  | { kind: 'wrong' }
  | { kind: 'correct'; nodeId: string }
  | { kind: 'repeated'; nodeId: string }
  | { kind: 'locked'; nodeId: string };

export function evaluateAnswer(training: Training, state: GameState, input: string): AnswerEvaluation {
  const key = normalizeAnswer(input);
  if (!key) return { kind: 'empty' };
  const nodeId = getGraphIndex(training).answerIndex.get(key);
  if (!nodeId) return { kind: 'wrong' };
  if (isDiscovered(state, nodeId)) return { kind: 'repeated', nodeId };
  if (!isAvailable(training, state, nodeId)) return { kind: 'locked', nodeId };
  return { kind: 'correct', nodeId };
}

/**
 * Indica se o texto é o início de outra resposta aceita mais longa
 * (ex.: "Prioridade" e "Prioridades"). A interface aguarda um instante antes de
 * aceitar automaticamente, para não interromper quem ainda está digitando.
 */
export function isPrefixOfLongerAnswer(training: Training, input: string): boolean {
  const key = normalizeAnswer(input);
  if (!key) return false;
  for (const answer of getGraphIndex(training).answerIndex.keys()) {
    if (answer.length > key.length && answer.startsWith(key)) return true;
  }
  return false;
}

export interface SubmitOptions {
  /** `auto`: verificação durante a digitação. `manual`: Enter ou botão. */
  source: 'auto' | 'manual';
}

export interface SubmitResult {
  state: GameState;
  evaluation: AnswerEvaluation;
  /** Ids que passaram a ficar disponíveis com esta descoberta. */
  unlockedIds: string[];
  /** Pontos efetivamente aplicados (após o piso zero). */
  scoreDelta: number;
  completed: boolean;
}

export function submitAnswer(
  training: Training,
  state: GameState,
  input: string,
  options: SubmitOptions,
): SubmitResult {
  const evaluation = evaluateAnswer(training, state, input);
  const unchanged: SubmitResult = { state, evaluation, unlockedIds: [], scoreDelta: 0, completed: false };
  // Partida encerrada: nenhuma resposta é avaliada.
  if (state.status !== 'playing') return { ...unchanged, evaluation: { kind: 'empty' } };
  if (evaluation.kind === 'empty') return unchanged;

  const auto = options.source === 'auto';
  const attempt = (outcome: AttemptRecord['outcome'], nodeId?: string): AttemptRecord => ({
    text: input.trim(),
    outcome,
    nodeId,
    elapsedMs: state.elapsedMs,
    auto,
  });

  if (evaluation.kind === 'correct') {
    return discover(training, state, evaluation.nodeId, input, attempt('correct', evaluation.nodeId));
  }

  // Digitação automática nunca penaliza nem registra tentativas sem confirmação.
  if (auto) return unchanged;

  if (evaluation.kind === 'wrong') {
    const scoring = training.settings.scoring;
    const score = applyScoreDelta(state.score, scoreDeltaFor('wrong', scoring));
    return {
      ...unchanged,
      scoreDelta: score - state.score,
      state: {
        ...state,
        score,
        wrongAttempts: state.wrongAttempts + 1,
        attempts: [...state.attempts, attempt('wrong')],
      },
    };
  }

  // Bloqueada ou repetida: informativa, sem penalidade.
  return {
    ...unchanged,
    state: {
      ...state,
      attempts: [...state.attempts, attempt(evaluation.kind, evaluation.nodeId)],
    },
  };
}

function discover(
  training: Training,
  state: GameState,
  nodeId: string,
  answer: string,
  record: AttemptRecord,
): SubmitResult {
  const scoring = training.settings.scoring;
  const before = new Set(getAvailableIds(training, state));
  let score = applyScoreDelta(state.score, scoreDeltaFor('discover', scoring));
  let next: GameState = {
    ...state,
    discoveredIds: [...state.discoveredIds, nodeId],
    discoveries: [...state.discoveries, { nodeId, elapsedMs: state.elapsedMs, answer: answer.trim() }],
    attempts: [...state.attempts, record],
    score,
  };
  const unlockedIds = getAvailableIds(training, next).filter((id) => !before.has(id));
  const completed = discoveredCount(training, next) >= discoverableCount(training);
  if (completed) {
    score = applyScoreDelta(score, scoreDeltaFor('complete', scoring));
    next = { ...next, score, status: 'completed', finishedAt: new Date().toISOString() };
  }
  return {
    state: next,
    evaluation: { kind: 'correct', nodeId },
    unlockedIds,
    scoreDelta: score - state.score,
    completed,
  };
}

/* ------------------------------------------------------------------ */
/* Dicas                                                               */
/* ------------------------------------------------------------------ */

export type HintResult =
  | { ok: true; state: GameState; nodeId: string; level: number; text: string; masked: string }
  | { ok: false; state: GameState; reason: 'disabled' | 'finished' | 'unavailable' | 'exhausted' };

/** Quantidade máxima de dicas úteis para uma palavra. */
export function maxHintsFor(node: WordNode): number {
  const letters = [...node.label].filter((c) => /[\p{L}\p{N}]/u.test(c)).length;
  const letterHints = Math.max(0, letters - 3);
  return (node.hint?.trim() ? 1 : 0) + letterHints;
}

/**
 * Solicita uma dica. Se `nodeId` não for informado, escolhe a palavra disponível
 * com menos dicas. A primeira dica mostra o texto do instrutor (se houver); as
 * seguintes revelam uma letra adicional da máscara.
 */
export function requestHint(training: Training, state: GameState, nodeId?: string): HintResult {
  if (state.status !== 'playing') return { ok: false, state, reason: 'finished' };
  if (!state.hintsEnabled) return { ok: false, state, reason: 'disabled' };

  const available = getAvailableIds(training, state);
  const { nodeById } = getGraphIndex(training);
  let targetId = nodeId && available.includes(nodeId) ? nodeId : undefined;
  if (!targetId) {
    if (nodeId) return { ok: false, state, reason: 'unavailable' };
    const candidates = available
      .map((id) => nodeById.get(id))
      .filter((n): n is WordNode => !!n && (state.hintLevels[n.id] ?? 0) < maxHintsFor(n))
      .sort((a, b) => (state.hintLevels[a.id] ?? 0) - (state.hintLevels[b.id] ?? 0));
    targetId = candidates[0]?.id;
  }
  const node = targetId ? nodeById.get(targetId) : undefined;
  if (!node) return { ok: false, state, reason: available.length ? 'exhausted' : 'unavailable' };

  const level = (state.hintLevels[node.id] ?? 0) + 1;
  if (level > maxHintsFor(node)) return { ok: false, state, reason: 'exhausted' };

  const hasText = !!node.hint?.trim();
  const letterLevel = hasText ? level - 1 : level;
  const masked = maskWord(node.label, letterLevel);
  const text =
    hasText && level === 1 ? (node.hint as string).trim() : `Mais uma letra revelada: ${masked}`;

  const score = applyScoreDelta(state.score, scoreDeltaFor('hint', training.settings.scoring));
  return {
    ok: true,
    nodeId: node.id,
    level,
    text,
    masked,
    state: {
      ...state,
      score,
      hintsUsed: state.hintsUsed + 1,
      hintLevels: { ...state.hintLevels, [node.id]: level },
    },
  };
}

/** Letras extras abertas por dicas para uma palavra (desconta a dica textual). */
export function revealedLetters(training: Training, state: GameState, nodeId: string): number {
  const level = state.hintLevels[nodeId] ?? 0;
  const node = getGraphIndex(training).nodeById.get(nodeId);
  if (!node) return 0;
  return node.hint?.trim() ? Math.max(0, level - 1) : level;
}

/** Último texto de dica do instrutor desbloqueado para a palavra, se houver. */
export function unlockedHintText(training: Training, state: GameState, nodeId: string): string | null {
  const node = getGraphIndex(training).nodeById.get(nodeId);
  if (!node?.hint?.trim()) return null;
  return (state.hintLevels[nodeId] ?? 0) >= 1 ? node.hint.trim() : null;
}

/* ------------------------------------------------------------------ */
/* Tempo                                                               */
/* ------------------------------------------------------------------ */

/** Avança o cronômetro. No modo avaliação com limite, encerra ao esgotar o tempo. */
export function tick(state: GameState, deltaMs: number): GameState {
  if (state.status !== 'playing' || deltaMs <= 0) return state;
  const elapsedMs = state.elapsedMs + deltaMs;
  if (state.timeLimitMs !== null && elapsedMs >= state.timeLimitMs) {
    return {
      ...state,
      elapsedMs: state.timeLimitMs,
      status: 'timeout',
      finishedAt: new Date().toISOString(),
    };
  }
  return { ...state, elapsedMs };
}
