import type { Training, WordNode } from '../types';
import { normalizeAnswer } from '../utils/normalize';

export interface GraphIndex {
  nodeById: Map<string, WordNode>;
  adjacency: Map<string, Set<string>>;
  /** Resposta normalizada → id da palavra. */
  answerIndex: Map<string, string>;
}

const cache = new WeakMap<Training, GraphIndex>();

/** Índice do grafo (memorizado por objeto de treinamento, que é tratado como imutável). */
export function getGraphIndex(training: Training): GraphIndex {
  const cached = cache.get(training);
  if (cached) return cached;

  const nodeById = new Map<string, WordNode>();
  const adjacency = new Map<string, Set<string>>();
  const answerIndex = new Map<string, string>();

  for (const node of training.nodes) {
    nodeById.set(node.id, node);
    adjacency.set(node.id, new Set());
    for (const answer of acceptedAnswers(node)) {
      const key = normalizeAnswer(answer);
      if (key && !answerIndex.has(key)) answerIndex.set(key, node.id);
    }
  }
  for (const c of training.connections) {
    adjacency.get(c.source)?.add(c.target);
    adjacency.get(c.target)?.add(c.source);
  }

  const index = { nodeById, adjacency, answerIndex };
  cache.set(training, index);
  return index;
}

export function acceptedAnswers(node: WordNode): string[] {
  return [node.label, ...node.alternatives].filter((a) => a.trim().length > 0);
}

export function neighborsOf(training: Training, nodeId: string): string[] {
  return [...(getGraphIndex(training).adjacency.get(nodeId) ?? [])];
}

/** Palavras alcançáveis a partir de `startId` (busca em largura). */
export function reachableFrom(training: Training, startId: string): Set<string> {
  const { adjacency } = getGraphIndex(training);
  const seen = new Set<string>();
  if (!adjacency.has(startId)) return seen;
  const queue = [startId];
  seen.add(startId);
  while (queue.length) {
    const current = queue.shift() as string;
    for (const next of adjacency.get(current) ?? []) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen;
}
