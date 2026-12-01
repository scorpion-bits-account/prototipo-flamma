import type { GameState, Training } from '../../types';
import { getVisibility, maskedLabel } from '../../engine/game';
import { describeMasked, letterCount } from '../../engine/mask';
import type { GraphLinkView, GraphNodeView } from './types';

/** Converte treinamento + estado da partida na visão do grafo (somente palavras visíveis). */
export function buildGameGraph(training: Training, state: GameState): { nodes: GraphNodeView[]; links: GraphLinkView[] } {
  const vis = getVisibility(training, state);
  const nodes: GraphNodeView[] = [];
  for (const node of training.nodes) {
    const v = vis.get(node.id);
    if (!v || v === 'hidden') continue;
    if (v === 'available') {
      nodes.push({
        id: node.id,
        kind: 'available',
        text: maskedLabel(training, state, node),
        masked: true,
        letters: letterCount(node.label),
        ariaLabel: describeMasked(node.label),
      });
    } else {
      nodes.push({
        id: node.id,
        kind: v === 'central' ? 'central' : 'discovered',
        text: node.label,
        masked: false,
        ariaLabel: v === 'central' ? `Palavra central: ${node.label}` : `Descoberta: ${node.label}`,
      });
    }
  }
  const links: GraphLinkView[] = [];
  for (const c of training.connections) {
    const a = vis.get(c.source);
    const b = vis.get(c.target);
    if (!a || !b || a === 'hidden' || b === 'hidden') continue;
    const revealedA = a !== 'available';
    const revealedB = b !== 'available';
    links.push({
      id: c.id,
      source: c.source,
      target: c.target,
      kind: revealedA && revealedB ? 'solid' : revealedA || revealedB ? 'partial' : 'faint',
    });
  }
  return { nodes, links };
}

/** Visão completa (todas as palavras reveladas) — editor, resultados e prévias. */
export function buildFullGraph(training: Training): { nodes: GraphNodeView[]; links: GraphLinkView[] } {
  const ids = new Set(training.nodes.map((n) => n.id));
  const seen = new Set<string>();
  const nodeSeen = new Set<string>();
  return {
    nodes: training.nodes.filter((n) => !nodeSeen.has(n.id) && !!nodeSeen.add(n.id)).map((n) => ({
      id: n.id,
      kind: n.id === training.centralNodeId ? 'central' : 'discovered',
      text: n.label || '(sem texto)',
      masked: false,
      ariaLabel: n.id === training.centralNodeId ? `Palavra central: ${n.label}` : n.label,
    })),
    links: training.connections
      .filter((c) => ids.has(c.source) && ids.has(c.target) && c.source !== c.target && !seen.has(c.id) && !!seen.add(c.id))
      .map((c) => ({ id: c.id, source: c.source, target: c.target, kind: 'solid' as const })),
  };
}
