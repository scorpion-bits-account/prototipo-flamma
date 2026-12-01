/**
 * ForceGraph — rede de palavras viva.
 *
 * Divisão de responsabilidades:
 *  - React cria/remove os elementos SVG (nós, conexões, efeitos) quando os dados mudam.
 *  - d3-force calcula as posições; a cada tick apenas atributos SVG são atualizados
 *    diretamente (sem re-render React por quadro).
 *  - d3-zoom controla câmera (zoom/pan); o arrasto de nós usa Pointer Events (mouse e toque).
 *
 * Os objetos da simulação são preservados entre atualizações: as palavras mantêm posição
 * e velocidade, novas palavras nascem ao lado do vizinho já descoberto e a simulação é
 * reaquecida para reorganizar toda a rede de forma orgânica.
 */
import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type CSSProperties,
} from 'react';
import { select } from 'd3-selection';
import { zoom as d3zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom';
import { easeCubicInOut } from 'd3-ease';
import 'd3-transition';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useFontsReady } from '../../hooks/useFontsReady';
import { measureText } from './measure';
import {
  applyTuning,
  createGraphSimulation,
  nodeBounds,
  radialSeed,
  updateSimulationData,
  type GraphSimulation,
  type SimLink,
  type SimNode,
} from './simulation';
import type { ForceGraphHandle, GraphBurst, GraphLinkView, GraphNodeView } from './types';

export interface ForceGraphProps {
  nodes: GraphNodeView[];
  links: GraphLinkView[];
  selectedId?: string | null;
  /** Nó de origem de uma conexão em criação (editor). */
  pendingId?: string | null;
  onSelectNode?: (id: string | null) => void;
  bursts?: GraphBurst[];
  /** Nós recém-descobertos (brilho persistente por alguns segundos). */
  recentIds?: string[];
  interactive?: boolean;
  /** Câmera acompanha o crescimento da rede até o usuário mover a visualização. */
  autoFit?: boolean;
  /** Escala visual (prévias compactas usam < 1). */
  scale?: number;
  /** Limite máximo de zoom ao enquadrar automaticamente. */
  maxFitScale?: number;
  /**
   * Escala mínima ao enquadrar automaticamente. Em telas pequenas evita que a rede
   * inteira fique ilegível: a câmera acompanha `focusId` em vez de mostrar tudo.
   */
  minFitScale?: number;
  /** Palavra que a câmera acompanha quando a rede não cabe na escala mínima. */
  focusId?: string | null;
  /** Margem (px) reservada nas bordas ao enquadrar (ex.: barra de resposta). */
  fitPadding?: { top: number; right: number; bottom: number; left: number };
  ariaLabel: string;
  className?: string;
}

const LABEL_FONT = '600 15px "Inter Variable", Inter, system-ui, sans-serif';
const CENTRAL_FONT = '700 17px "Inter Variable", Inter, system-ui, sans-serif';
const MASK_FONT = '500 15px "JetBrains Mono Variable", ui-monospace, monospace';
const MASK_SPACING = 1.2;
const SPARKS = 12;

interface NodeGeometry {
  w: number;
  h: number;
}

function geometryFor(node: GraphNodeView, fontsReady: boolean): NodeGeometry {
  void fontsReady; // a medição é refeita quando as fontes carregam
  if (node.kind === 'central') {
    return { w: Math.max(120, measureText(node.text.toUpperCase(), CENTRAL_FONT, 0.6) + 56), h: 54 };
  }
  if (node.masked) {
    return { w: Math.max(78, measureText(node.text, MASK_FONT, MASK_SPACING) + 40), h: 44 };
  }
  return { w: Math.max(78, measureText(node.text, LABEL_FONT) + 38), h: 44 };
}

export const ForceGraph = memo(
  forwardRef<ForceGraphHandle, ForceGraphProps>(function ForceGraph(
    {
      nodes,
      links,
      selectedId = null,
      pendingId = null,
      onSelectNode,
      bursts = [],
      recentIds = [],
      interactive = true,
      autoFit = true,
      scale = 1,
      maxFitScale = 1.3,
      minFitScale = 0.2,
      focusId = null,
      fitPadding,
      ariaLabel,
      className,
    },
    ref,
  ) {
    const containerRef = useRef<HTMLDivElement>(null);
    const svgRef = useRef<SVGSVGElement>(null);
    const viewportRef = useRef<SVGGElement>(null);
    const reducedMotion = useReducedMotion();
    const fontsReady = useFontsReady();

    const simRef = useRef<GraphSimulation | null>(null);
    const simNodesRef = useRef(new Map<string, SimNode>());
    const simLinksRef = useRef<SimLink[]>([]);
    const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
    const transformRef = useRef<ZoomTransform>(zoomIdentity);
    const userControlledRef = useRef(false);
    const lastFollowRef = useRef(0);
    const sizeRef = useRef({ width: 0, height: 0 });
    const [size, setSize] = useState({ width: 0, height: 0 });
    const nodeElsRef = useRef<SVGGElement[]>([]);
    const linkElsRef = useRef<SVGLineElement[]>([]);
    const dragRef = useRef<{
      id: string;
      pointerId: number;
      startX: number;
      startY: number;
      moved: boolean;
    } | null>(null);

    const optsRef = useRef({ autoFit, reducedMotion, maxFitScale, minFitScale, focusId, fitPadding, onSelectNode, selectedId });
    optsRef.current = { autoFit, reducedMotion, maxFitScale, minFitScale, focusId, fitPadding, onSelectNode, selectedId };

    const geometry = useMemo(() => {
      const map = new Map<string, NodeGeometry>();
      for (const n of nodes) {
        const g = geometryFor(n, fontsReady);
        map.set(n.id, { w: g.w * scale, h: g.h * scale });
      }
      return map;
    }, [nodes, scale, fontsReady]);

    /* ------------------------------------------------------------ */
    /* Desenho (chamado a cada tick)                                 */
    /* ------------------------------------------------------------ */

    const draw = useCallback(() => {
      const map = simNodesRef.current;
      for (const el of nodeElsRef.current) {
        const n = map.get(el.dataset.node ?? '');
        if (n) el.setAttribute('transform', `translate(${(n.x ?? 0).toFixed(2)},${(n.y ?? 0).toFixed(2)})`);
      }
      for (const el of linkElsRef.current) {
        const s = map.get(el.dataset.s ?? '');
        const t = map.get(el.dataset.t ?? '');
        if (!s || !t) continue;
        el.setAttribute('x1', (s.x ?? 0).toFixed(2));
        el.setAttribute('y1', (s.y ?? 0).toFixed(2));
        el.setAttribute('x2', (t.x ?? 0).toFixed(2));
        el.setAttribute('y2', (t.y ?? 0).toFixed(2));
      }
    }, []);

    /* ------------------------------------------------------------ */
    /* Câmera                                                        */
    /* ------------------------------------------------------------ */

    const fitTransform = useCallback((): ZoomTransform | null => {
      const { width, height } = sizeRef.current;
      const b = nodeBounds([...simNodesRef.current.values()]);
      if (!b || !width || !height) return null;
      const pad = optsRef.current.fitPadding ?? { top: 24, right: 24, bottom: 24, left: 24 };
      const availW = Math.max(80, width - pad.left - pad.right);
      const availH = Math.max(80, height - pad.top - pad.bottom);
      const bw = Math.max(1, b.x1 - b.x0);
      const bh = Math.max(1, b.y1 - b.y0);
      const { maxFitScale: maxK, minFitScale: minK, focusId: focus } = optsRef.current;
      const ideal = Math.min(maxK, availW / bw, availH / bh);
      const k = Math.max(0.2, minK, ideal);
      let cx = (b.x0 + b.x1) / 2;
      let cy = (b.y0 + b.y1) / 2;
      if (ideal < k) {
        // A rede não cabe legível: centraliza na palavra em foco (ou na central),
        // sem deixar a câmera passar das bordas da rede.
        const nodesList = [...simNodesRef.current.values()];
        const target =
          (focus ? simNodesRef.current.get(focus) : undefined) ?? nodesList.find((n) => n.kind === 'central');
        const halfW = availW / 2 / k;
        const halfH = availH / 2 / k;
        const clamp = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));
        cx = clamp(target?.x ?? cx, b.x0 + halfW, b.x1 - halfW);
        cy = clamp(target?.y ?? cy, b.y0 + halfH, b.y1 - halfH);
      }
      const tx = pad.left + availW / 2 - cx * k;
      const ty = pad.top + availH / 2 - cy * k;
      return zoomIdentity.translate(tx, ty).scale(k);
    }, []);

    const applyTransform = useCallback((t: ZoomTransform, duration: number) => {
      const svg = svgRef.current;
      const z = zoomRef.current;
      if (!svg || !z) return;
      const sel = select(svg);
      if (duration <= 0 || optsRef.current.reducedMotion) {
        sel.interrupt();
        sel.call(z.transform, t);
      } else {
        sel.transition().duration(duration).ease(easeCubicInOut).call(z.transform, t);
      }
    }, []);

    const fit = useCallback(
      (duration = 750) => {
        const t = fitTransform();
        if (t) applyTransform(t, duration);
      },
      [applyTransform, fitTransform],
    );

    /** Se algum nó saiu da área visível, reenquadra suavemente (câmera "viva"). */
    const follow = useCallback(() => {
      if (!optsRef.current.autoFit || userControlledRef.current) return;
      const now = performance.now();
      if (now - lastFollowRef.current < 700) return;
      const { width, height } = sizeRef.current;
      const b = nodeBounds([...simNodesRef.current.values()]);
      if (!b || !width) return;
      const t = transformRef.current;
      const margin = 12;
      const pad = optsRef.current.fitPadding ?? { top: 0, right: 0, bottom: 0, left: 0 };
      const [sx0, sy0] = t.apply([b.x0, b.y0]);
      const [sx1, sy1] = t.apply([b.x1, b.y1]);
      const overflow =
        sx0 < pad.left + margin ||
        sy0 < pad.top + margin ||
        sx1 > width - pad.right - margin ||
        sy1 > height - pad.bottom - margin;
      if (overflow) {
        lastFollowRef.current = now;
        fit(900);
      }
    }, [fit]);

    /* ------------------------------------------------------------ */
    /* Inicialização: simulação + zoom                               */
    /* ------------------------------------------------------------ */

    useEffect(() => {
      const sim = createGraphSimulation({ spacing: scale, aspect: 1 });
      simRef.current = sim;
      sim.on('tick', () => {
        draw();
        follow();
      });
      sim.on('end', () => {
        if (optsRef.current.autoFit && !userControlledRef.current) fit(900);
      });
      return () => {
        sim.stop();
        sim.on('tick', null).on('end', null);
        simRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
      const svg = svgRef.current;
      if (!svg) return;
      const z = d3zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.2, 3])
        .filter((event: Event) => {
          if (!interactive) return false;
          const target = event.target as Element | null;
          // Arrastar sobre uma palavra move a palavra; a roda do mouse sempre dá zoom.
          if (event.type !== 'wheel' && target?.closest?.('.graph-node')) return false;
          const e = event as MouseEvent;
          return (!e.ctrlKey || event.type === 'wheel') && !e.button;
        })
        .on('zoom', (event) => {
          transformRef.current = event.transform;
          viewportRef.current?.setAttribute('transform', event.transform.toString());
          if (event.sourceEvent) userControlledRef.current = true;
        });
      zoomRef.current = z;
      const sel = select(svg);
      sel.call(z).on('dblclick.zoom', null);
      return () => {
        sel.on('.zoom', null);
      };
    }, [interactive]);

    /* Tamanho do contêiner */
    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;
      const ro = new ResizeObserver((entries) => {
        const rect = entries[0]?.contentRect;
        if (!rect) return;
        const next = { width: Math.round(rect.width), height: Math.round(rect.height) };
        const prev = sizeRef.current;
        if (next.width === prev.width && next.height === prev.height) return;
        const first = prev.width === 0;
        sizeRef.current = next;
        setSize(next);
        if (first) {
          // Começa centralizado na origem (palavra central).
          applyTransform(zoomIdentity.translate(next.width / 2, next.height / 2).scale(0.9 * scale + 0.1), 0);
        } else if (!userControlledRef.current) {
          fit(400);
        }
      });
      ro.observe(el);
      return () => ro.disconnect();
    }, [applyTransform, fit, scale]);

    useEffect(() => {
      const sim = simRef.current;
      if (!sim || !size.width || !size.height) return;
      applyTuning(sim, { spacing: scale, aspect: size.width / size.height });
      updateSimulationData(sim, sim.nodes(), simLinksRef.current);
      if (sim.nodes().length) sim.alpha(Math.max(sim.alpha(), 0.25)).restart();
    }, [size.width, size.height, scale]);

    /* ------------------------------------------------------------ */
    /* Sincronização dos dados com a simulação                       */
    /* ------------------------------------------------------------ */

    const structureKey = useMemo(
      () => `${nodes.map((n) => `${n.id}:${n.kind}`).join('|')}#${links.map((l) => l.id).join('|')}`,
      [nodes, links],
    );
    const geometryKey = useMemo(
      () => [...geometry.entries()].map(([id, g]) => `${id}:${g.w.toFixed(0)}`).join('|'),
      [geometry],
    );
    const prevStructureRef = useRef('');

    useEffect(() => {
      const sim = simRef.current;
      if (!sim) return;
      const prevMap = simNodesRef.current;
      const nextMap = new Map<string, SimNode>();
      const linkPairs = links.map((l) => [l.source, l.target] as const);
      const existingIds = new Set(prevMap.keys());
      let added = 0;
      // Primeira renderização com várias palavras: semente radial organizada.
      const seed =
        prevMap.size === 0 && nodes.length > 2
          ? radialSeed(
              nodes.map((n) => n.id),
              nodes.find((n) => n.kind === 'central')?.id,
              links,
              130 * scale,
            )
          : null;

      for (const view of nodes) {
        const g = geometry.get(view.id) ?? { w: 100, h: 44 };
        const existing = prevMap.get(view.id);
        if (existing) {
          existing.w = g.w;
          existing.h = g.h;
          existing.kind = view.kind;
          nextMap.set(view.id, existing);
          continue;
        }
        added += 1;
        // Novo nó nasce junto de um vizinho já posicionado, apontando para fora da rede.
        const anchorId = linkPairs
          .filter(([a, b]) => a === view.id || b === view.id)
          .map(([a, b]) => (a === view.id ? b : a))
          .find((id) => existingIds.has(id));
        const anchor = anchorId ? prevMap.get(anchorId) : undefined;
        let x = 0;
        let y = 0;
        if (anchor) {
          const ax = anchor.x ?? 0;
          const ay = anchor.y ?? 0;
          const base = Math.atan2(ay, ax) || Math.random() * Math.PI * 2;
          const angle = base + (Math.random() - 0.5) * 1.6;
          const dist = 18 + Math.random() * 14;
          x = ax + Math.cos(angle) * dist;
          y = ay + Math.sin(angle) * dist;
        } else if (seed?.has(view.id)) {
          const p = seed.get(view.id) as { x: number; y: number };
          // Começa levemente "contraída" para a rede se expandir ao abrir.
          x = p.x * 0.85;
          y = p.y * 0.85;
        } else if (view.kind !== 'central') {
          x = (Math.random() - 0.5) * 80;
          y = (Math.random() - 0.5) * 80;
        }
        nextMap.set(view.id, { id: view.id, kind: view.kind, w: g.w, h: g.h, x, y, vx: 0, vy: 0 });
      }

      simNodesRef.current = nextMap;
      const simNodes = [...nextMap.values()];
      const simLinks: SimLink[] = links
        .filter((l) => nextMap.has(l.source) && nextMap.has(l.target))
        .map((l) => ({ id: l.id, source: l.source, target: l.target }));
      simLinksRef.current = simLinks;
      updateSimulationData(sim, simNodes, simLinks);

      const structural = prevStructureRef.current !== structureKey;
      prevStructureRef.current = structureKey;
      const heat = structural ? (added > 0 ? 0.85 : 0.5) : 0.3;

      if (optsRef.current.reducedMotion) {
        sim.stop();
        sim.alpha(1);
        for (let i = 0; i < 260; i += 1) sim.tick();
        draw();
        if (optsRef.current.autoFit && !userControlledRef.current) fit(0);
      } else {
        sim.alpha(Math.max(sim.alpha(), heat)).restart();
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [structureKey, geometryKey]);

    /* Captura os elementos SVG depois de cada render e reposiciona imediatamente. */
    useLayoutEffect(() => {
      const root = viewportRef.current;
      if (!root) return;
      nodeElsRef.current = Array.from(root.querySelectorAll<SVGGElement>('[data-node]'));
      linkElsRef.current = Array.from(root.querySelectorAll<SVGLineElement>('line[data-s]'));
      draw();
    });

    /* ------------------------------------------------------------ */
    /* API imperativa                                                */
    /* ------------------------------------------------------------ */

    useImperativeHandle(
      ref,
      () => ({
        zoomIn() {
          const svg = svgRef.current;
          if (svg && zoomRef.current) {
            userControlledRef.current = true;
            select(svg).transition().duration(optsRef.current.reducedMotion ? 0 : 280).call(zoomRef.current.scaleBy, 1.3);
          }
        },
        zoomOut() {
          const svg = svgRef.current;
          if (svg && zoomRef.current) {
            userControlledRef.current = true;
            select(svg).transition().duration(optsRef.current.reducedMotion ? 0 : 280).call(zoomRef.current.scaleBy, 1 / 1.3);
          }
        },
        center() {
          const central = [...simNodesRef.current.values()].find((n) => n.kind === 'central');
          const { width, height } = sizeRef.current;
          if (!central) return;
          userControlledRef.current = true;
          const k = transformRef.current.k;
          applyTransform(
            zoomIdentity.translate(width / 2 - (central.x ?? 0) * k, height / 2 - (central.y ?? 0) * k).scale(k),
            650,
          );
        },
        fit() {
          userControlledRef.current = false;
          fit(750);
        },
        focusNode(id: string) {
          const n = simNodesRef.current.get(id);
          const { width, height } = sizeRef.current;
          if (!n) return;
          const t = transformRef.current;
          const [sx, sy] = t.apply([n.x ?? 0, n.y ?? 0]);
          const pad = optsRef.current.fitPadding ?? { top: 0, right: 0, bottom: 0, left: 0 };
          // Só move a câmera se o nó estiver fora da área confortável.
          if (sx > pad.left + 60 && sx < width - pad.right - 60 && sy > pad.top + 40 && sy < height - pad.bottom - 40) return;
          userControlledRef.current = true;
          applyTransform(zoomIdentity.translate(width / 2 - (n.x ?? 0) * t.k, height / 2 - (n.y ?? 0) * t.k).scale(t.k), 600);
        },
      }),
      [applyTransform, fit],
    );

    /* ------------------------------------------------------------ */
    /* Arrasto e seleção de nós (Pointer Events)                     */
    /* ------------------------------------------------------------ */

    const toGraphCoords = (clientX: number, clientY: number): [number, number] => {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return [0, 0];
      return transformRef.current.invert([clientX - rect.left, clientY - rect.top]);
    };

    const onNodePointerDown = (e: ReactPointerEvent<SVGGElement>, id: string) => {
      if (!interactive || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.stopPropagation();
      // Evita que o campo de resposta perca o foco ao clicar no grafo (mouse).
      if (e.pointerType === 'mouse') e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = { id, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, moved: false };
    };

    const onNodePointerMove = (e: ReactPointerEvent<SVGGElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      const node = simNodesRef.current.get(drag.id);
      const sim = simRef.current;
      if (!node || !sim) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 4) {
        drag.moved = true;
        userControlledRef.current = true;
        sim.alphaTarget(0.25).restart();
      }
      if (drag.moved) {
        const [gx, gy] = toGraphCoords(e.clientX, e.clientY);
        node.fx = gx;
        node.fy = gy;
        if (optsRef.current.reducedMotion) {
          node.x = gx;
          node.y = gy;
          draw();
        }
      }
    };

    const endDrag = (e: ReactPointerEvent<SVGGElement>, cancelled: boolean) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      dragRef.current = null;
      const node = simNodesRef.current.get(drag.id);
      const sim = simRef.current;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
      if (drag.moved && node && sim) {
        node.fx = null;
        node.fy = null;
        sim.alphaTarget(0);
        if (!optsRef.current.reducedMotion) sim.alpha(Math.max(sim.alpha(), 0.3)).restart();
      } else if (!cancelled) {
        const { onSelectNode: cb, selectedId: current } = optsRef.current;
        cb?.(current === drag.id ? null : drag.id);
      }
    };

    const onNodeKeyDown = (e: ReactKeyboardEvent<SVGGElement>, id: string) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onSelectNode?.(selectedId === id ? null : id);
      }
    };

    /* ------------------------------------------------------------ */
    /* Renderização                                                  */
    /* ------------------------------------------------------------ */

    const neighborIds = useMemo(() => {
      if (!selectedId) return null;
      const set = new Set<string>([selectedId]);
      for (const l of links) {
        if (l.source === selectedId) set.add(l.target);
        if (l.target === selectedId) set.add(l.source);
      }
      return set;
    }, [selectedId, links]);

    const burstsByNode = useMemo(() => {
      const map = new Map<string, GraphBurst[]>();
      for (const b of bursts) map.set(b.nodeId, [...(map.get(b.nodeId) ?? []), b]);
      return map;
    }, [bursts]);
    const recentSet = useMemo(() => new Set(recentIds), [recentIds]);

    const glowLinks = useMemo(
      () =>
        links.flatMap((l) => {
          const b = burstsByNode.get(l.source)?.at(-1) ?? burstsByNode.get(l.target)?.at(-1);
          return b ? [{ link: l, key: `${l.id}-${b.key}` }] : [];
        }),
      [links, burstsByNode],
    );

    return (
      <div ref={containerRef} className={`graph-backdrop relative h-full w-full overflow-hidden ${className ?? ''}`}>
        <svg
          ref={svgRef}
          className="graph-root absolute inset-0 h-full w-full"
          role="group"
          aria-label={ariaLabel}
          onClick={(e) => {
            if (e.target === svgRef.current && interactive) onSelectNode?.(null);
          }}
        >
          <defs>
            <filter id="fc-glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="4" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <g ref={viewportRef}>
            <g aria-hidden="true">
              {links.map((l) => {
                const dimmed = neighborIds && !(neighborIds.has(l.source) && neighborIds.has(l.target));
                const active = neighborIds && !dimmed;
                const stroke =
                  l.kind === 'solid' ? 'var(--g-link)' : l.kind === 'partial' ? 'var(--g-link-partial)' : 'var(--g-link-dim)';
                return (
                  <line
                    key={l.id}
                    data-s={l.source}
                    data-t={l.target}
                    className={`graph-link ${dimmed ? 'is-dimmed' : ''} ${active ? 'link-flow' : ''}`}
                    stroke={active ? 'var(--g-link-active)' : stroke}
                    strokeWidth={(l.kind === 'solid' ? 2.2 : 1.6) * Math.max(0.7, scale)}
                    strokeOpacity={1}
                    strokeDasharray={!active && l.kind !== 'solid' ? '5 6' : undefined}
                    strokeLinecap="round"
                  />
                );
              })}
            </g>
            <g aria-hidden="true">
              {glowLinks.map(({ link, key }) => (
                <line
                  key={key}
                  data-s={link.source}
                  data-t={link.target}
                  className="link-glow"
                  stroke="rgb(var(--accent-soft))"
                  strokeLinecap="round"
                  filter="url(#fc-glow)"
                />
              ))}
            </g>
            <g>
              {nodes.map((n) => {
                const g = geometry.get(n.id) ?? { w: 100, h: 44 };
                const nodeBursts = burstsByNode.get(n.id) ?? [];
                const lastBurst = nodeBursts.at(-1);
                const selected = selectedId === n.id;
                const pending = pendingId === n.id;
                const dimmed = neighborIds ? !neighborIds.has(n.id) : false;
                const recent = recentSet.has(n.id);
                const rx = Math.min(14, g.h / 2.6);
                const fill =
                  n.kind === 'central' ? 'var(--g-central-fill)' : n.kind === 'discovered' ? 'var(--g-disc-fill)' : 'var(--g-avail-fill)';
                const stroke =
                  n.kind === 'central' ? 'var(--g-central-stroke)' : n.kind === 'discovered' ? 'var(--g-disc-stroke)' : 'var(--g-avail-stroke)';
                const textFill =
                  n.kind === 'central' ? 'var(--g-central-text)' : n.kind === 'discovered' ? 'var(--g-disc-text)' : 'var(--g-avail-text)';
                const fontSize = (n.kind === 'central' ? 17 : 15) * scale;
                return (
                  <g
                    key={n.id}
                    data-node={n.id}
                    className={`graph-node ${dimmed ? 'is-dimmed' : ''}`}
                    role={interactive ? 'button' : 'img'}
                    tabIndex={interactive ? 0 : -1}
                    aria-label={n.ariaLabel}
                    aria-pressed={interactive ? selected : undefined}
                    onPointerDown={(e) => onNodePointerDown(e, n.id)}
                    onPointerMove={onNodePointerMove}
                    onPointerUp={(e) => endDrag(e, false)}
                    onPointerCancel={(e) => endDrag(e, true)}
                    onKeyDown={(e) => onNodeKeyDown(e, n.id)}
                  >
                    <title>{n.ariaLabel}</title>
                    <g className="node-body node-enter">
                      {nodeBursts.map((b) => (
                        <g key={b.key} aria-hidden="true">
                          <rect
                            className="node-ripple"
                            x={-g.w / 2}
                            y={-g.h / 2}
                            width={g.w}
                            height={g.h}
                            rx={rx}
                            fill="none"
                            stroke="var(--g-disc-stroke)"
                            strokeWidth={2}
                          />
                          <rect
                            className="node-ripple delay"
                            x={-g.w / 2}
                            y={-g.h / 2}
                            width={g.w}
                            height={g.h}
                            rx={rx}
                            fill="none"
                            stroke="rgb(var(--accent-soft))"
                            strokeWidth={1.5}
                          />
                          {Array.from({ length: SPARKS }, (_, i) => (
                            <circle
                              key={i}
                              className="node-spark"
                              r={i % 2 ? 2.2 : 3}
                              fill={i % 3 === 0 ? 'rgb(var(--accent-soft))' : 'var(--g-disc-stroke)'}
                              style={
                                {
                                  '--a': `${(360 / SPARKS) * i + (b.key % 30)}deg`,
                                  '--d': `${g.w / 2 + 26 + (i % 3) * 10}px`,
                                  animationDelay: `${(i % 4) * 30}ms`,
                                } as CSSProperties
                              }
                            />
                          ))}
                        </g>
                      ))}
                      {recent && (
                        <rect
                          className="node-recent-glow"
                          x={-g.w / 2 - 5}
                          y={-g.h / 2 - 5}
                          width={g.w + 10}
                          height={g.h + 10}
                          rx={rx + 5}
                          fill="none"
                          stroke="var(--g-disc-stroke)"
                          strokeWidth={2}
                          filter="url(#fc-glow)"
                          aria-hidden="true"
                        />
                      )}
                      {(selected || pending) && (
                        <rect
                          x={-g.w / 2 - 6}
                          y={-g.h / 2 - 6}
                          width={g.w + 12}
                          height={g.h + 12}
                          rx={rx + 6}
                          fill="none"
                          stroke="rgb(var(--accent-soft))"
                          strokeWidth={2}
                          strokeDasharray={pending && !selected ? '5 4' : undefined}
                          aria-hidden="true"
                        />
                      )}
                      <g key={lastBurst ? `pop-${lastBurst.key}` : 'static'} className={lastBurst ? 'node-pop' : undefined}>
                        <rect
                          className="node-rect"
                          x={-g.w / 2}
                          y={-g.h / 2}
                          width={g.w}
                          height={g.h}
                          rx={rx}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={n.kind === 'central' ? 2 : 1.6}
                          filter={n.kind === 'central' ? 'url(#fc-glow)' : undefined}
                        />
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill={textFill}
                          fontSize={fontSize}
                          fontWeight={n.kind === 'central' ? 700 : n.masked ? 500 : 600}
                          fontFamily={n.masked ? 'JetBrains Mono Variable, ui-monospace, monospace' : 'Inter Variable, Inter, system-ui, sans-serif'}
                          letterSpacing={n.masked ? MASK_SPACING * scale : n.kind === 'central' ? 0.6 * scale : undefined}
                          y={1}
                          style={{ pointerEvents: 'none' }}
                        >
                          {n.kind === 'central' ? n.text.toUpperCase() : n.text}
                        </text>
                        {n.masked && n.letters !== undefined && (
                          <g transform={`translate(${g.w / 2 - 2},${-g.h / 2 + 2})`} aria-hidden="true">
                            <circle r={10 * scale} fill="var(--g-badge-fill)" stroke="var(--g-avail-stroke)" strokeWidth={1} />
                            <text
                              textAnchor="middle"
                              dominantBaseline="central"
                              fontSize={10 * scale}
                              fontWeight={700}
                              fill="var(--g-badge-text)"
                              style={{ pointerEvents: 'none' }}
                            >
                              {n.letters}
                            </text>
                          </g>
                        )}
                      </g>
                    </g>
                  </g>
                );
              })}
            </g>
          </g>
        </svg>
      </div>
    );
  }),
);
