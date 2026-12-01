/**
 * Simulação física da rede de palavras (d3-force).
 *
 * Forças:
 *  - charge   : repulsão entre todas as palavras (mais forte na central)
 *  - link     : atração entre palavras conectadas, distância adaptada ao tamanho dos rótulos
 *  - x / y    : centralização suave (mais forte na palavra central), adaptada à proporção da tela
 *  - collide  : colisão retangular — impede sobreposição de rótulos
 */
import {
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type Force,
  type Simulation,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from 'd3-force';
import type { GraphNodeKind } from './types';

export interface SimNode extends SimulationNodeDatum {
  id: string;
  kind: GraphNodeKind;
  w: number;
  h: number;
}

export interface SimLink extends SimulationLinkDatum<SimNode> {
  id: string;
}

export type GraphSimulation = Simulation<SimNode, SimLink>;

export interface SimulationTuning {
  /** Escala geral de distâncias (menor em prévias compactas). */
  spacing: number;
  /** Proporção largura/altura da área visível. */
  aspect: number;
}

function radius(n: SimNode): number {
  return Math.hypot(n.w / 2, n.h / 2) * 0.72;
}

/** Colisão entre retângulos (rótulos) com folga `padding`. */
export function forceRectCollide(padding = 12, strength = 0.75): Force<SimNode, SimLink> {
  let nodes: SimNode[] = [];
  const force = () => {
    for (let i = 0; i < nodes.length; i += 1) {
      const a = nodes[i] as SimNode;
      for (let j = i + 1; j < nodes.length; j += 1) {
        const b = nodes[j] as SimNode;
        const ax = (a.x ?? 0) + (a.vx ?? 0);
        const ay = (a.y ?? 0) + (a.vy ?? 0);
        const bx = (b.x ?? 0) + (b.vx ?? 0);
        const by = (b.y ?? 0) + (b.vy ?? 0);
        let dx = bx - ax;
        let dy = by - ay;
        if (dx === 0 && dy === 0) {
          dx = (Math.random() - 0.5) * 1e-3;
          dy = (Math.random() - 0.5) * 1e-3;
        }
        const ox = (a.w + b.w) / 2 + padding - Math.abs(dx);
        const oy = (a.h + b.h) / 2 + padding - Math.abs(dy);
        if (ox <= 0 || oy <= 0) continue;
        // Massa: a palavra central se move menos.
        const wa = a.kind === 'central' ? 0.2 : 1;
        const wb = b.kind === 'central' ? 0.2 : 1;
        const total = wa + wb;
        // Separa pelo eixo de menor sobreposição (relativa), favorecendo a vertical
        // porque os rótulos são mais largos do que altos.
        if (ox / (a.w + b.w) < oy / (a.h + b.h)) {
          const shift = ox * strength * Math.sign(dx);
          a.vx = (a.vx ?? 0) - (shift * wa) / total;
          b.vx = (b.vx ?? 0) + (shift * wb) / total;
        } else {
          const shift = oy * strength * Math.sign(dy);
          a.vy = (a.vy ?? 0) - (shift * wa) / total;
          b.vy = (b.vy ?? 0) + (shift * wb) / total;
        }
      }
    }
  };
  force.initialize = (n: SimNode[]) => {
    nodes = n;
  };
  return force as Force<SimNode, SimLink>;
}

export function createGraphSimulation(tuning: SimulationTuning): GraphSimulation {
  const sim = forceSimulation<SimNode, SimLink>([])
    .alphaDecay(0.021)
    .alphaMin(0.002)
    .velocityDecay(0.42);
  applyTuning(sim, tuning);
  sim.stop();
  return sim;
}

export function applyTuning(sim: GraphSimulation, { spacing, aspect }: SimulationTuning): void {
  // Em telas largas a rede se espalha na horizontal; em telas altas, na vertical.
  const ax = Math.min(1.8, Math.max(0.6, 1 / aspect));
  const ay = Math.min(1.8, Math.max(0.6, aspect));
  const base = 0.045;

  sim
    .force(
      'charge',
      forceManyBody<SimNode>()
        .strength((n) => (n.kind === 'central' ? -1100 : -520) * spacing)
        .distanceMax(900 * spacing)
        .theta(0.85),
    )
    .force(
      'link',
      forceLink<SimNode, SimLink>([])
        .id((n) => n.id)
        .distance((l) => {
          const s = l.source as SimNode;
          const t = l.target as SimNode;
          return (36 + radius(s) + radius(t)) * spacing;
        })
        .strength((l) => {
          const s = l.source as SimNode;
          const t = l.target as SimNode;
          const deg = Math.min(degree(sim, s), degree(sim, t));
          return 0.7 / Math.max(1, deg);
        }),
    )
    .force('x', forceX<SimNode>(0).strength((n) => (n.kind === 'central' ? 0.22 : base * ax)))
    .force('y', forceY<SimNode>(0).strength((n) => (n.kind === 'central' ? 0.22 : base * ay)))
    .force('collide', forceRectCollide(12 * spacing + 4));
}

const degreeCache = new WeakMap<GraphSimulation, Map<string, number>>();

function degree(sim: GraphSimulation, n: SimNode): number {
  return degreeCache.get(sim)?.get(n.id) ?? 1;
}

/** Atualiza nós e conexões preservando posições e reinicializando as forças. */
export function updateSimulationData(sim: GraphSimulation, nodes: SimNode[], links: SimLink[]): void {
  const deg = new Map<string, number>();
  for (const l of links) {
    const s = typeof l.source === 'object' ? (l.source as SimNode).id : String(l.source);
    const t = typeof l.target === 'object' ? (l.target as SimNode).id : String(l.target);
    deg.set(s, (deg.get(s) ?? 0) + 1);
    deg.set(t, (deg.get(t) ?? 0) + 1);
  }
  degreeCache.set(sim, deg);
  const link = sim.force('link') as ReturnType<typeof forceLink<SimNode, SimLink>> | undefined;
  // Esvazia as conexões antes de trocar os nós (evita referências a nós removidos);
  // `sim.nodes` reinicializa as demais forças com os novos tamanhos.
  link?.links([]);
  sim.nodes(nodes);
  link?.links(links);
}

export interface Bounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export function nodeBounds(nodes: SimNode[]): Bounds | null {
  if (!nodes.length) return null;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const n of nodes) {
    const x = n.x ?? 0;
    const y = n.y ?? 0;
    x0 = Math.min(x0, x - n.w / 2);
    x1 = Math.max(x1, x + n.w / 2);
    y0 = Math.min(y0, y - n.h / 2);
    y1 = Math.max(y1, y + n.h / 2);
  }
  return { x0, y0, x1, y1 };
}

/**
 * Posições iniciais radiais (busca em largura a partir da palavra central): cada camada
 * fica num anel e cada palavra próxima do ângulo do seu "pai". A simulação parte de uma
 * configuração organizada e só refina — evita redes emaranhadas quando muitas palavras
 * aparecem de uma vez (editor, resultados).
 */
export function radialSeed(
  ids: string[],
  centralId: string | undefined,
  links: { source: string; target: string }[],
  ringGap: number,
): Map<string, { x: number; y: number }> {
  const adj = new Map<string, string[]>();
  for (const id of ids) adj.set(id, []);
  for (const l of links) {
    adj.get(l.source)?.push(l.target);
    adj.get(l.target)?.push(l.source);
  }
  const out = new Map<string, { x: number; y: number }>();
  const root = centralId && adj.has(centralId) ? centralId : ids[0];
  if (!root) return out;
  const parent = new Map<string, string | null>([[root, null]]);
  const children = new Map<string, string[]>();
  const queue = [root];
  while (queue.length) {
    const cur = queue.shift() as string;
    for (const nx of adj.get(cur) ?? []) {
      if (!parent.has(nx)) {
        parent.set(nx, cur);
        children.set(cur, [...(children.get(cur) ?? []), nx]);
        queue.push(nx);
      }
    }
  }
  // Tamanho da subárvore define a fatia angular de cada ramo.
  const size = new Map<string, number>();
  const calc = (id: string): number => {
    const s = 1 + (children.get(id) ?? []).reduce((acc, c) => acc + calc(c), 0);
    size.set(id, s);
    return s;
  };
  calc(root);
  const place = (id: string, depth: number, a0: number, a1: number) => {
    const angle = (a0 + a1) / 2;
    const r = depth * ringGap;
    out.set(id, { x: Math.cos(angle) * r * 1.25, y: Math.sin(angle) * r });
    const kids = children.get(id) ?? [];
    const total = kids.reduce((acc, c) => acc + (size.get(c) ?? 1), 0);
    let start = a0;
    for (const c of kids) {
      const span = ((a1 - a0) * (size.get(c) ?? 1)) / Math.max(1, total);
      place(c, depth + 1, start, start + span);
      start += span;
    }
  };
  place(root, 0, -Math.PI / 2, (Math.PI * 3) / 2);
  // Palavras desconectadas: anel externo.
  const orphans = ids.filter((id) => !out.has(id));
  const maxDepth = Math.max(1, ...[...out.values()].map((p) => Math.hypot(p.x / 1.25, p.y) / ringGap));
  orphans.forEach((id, i) => {
    const angle = (i / orphans.length) * Math.PI * 2;
    out.set(id, { x: Math.cos(angle) * (maxDepth + 1) * ringGap * 1.25, y: Math.sin(angle) * (maxDepth + 1) * ringGap });
  });
  return out;
}
