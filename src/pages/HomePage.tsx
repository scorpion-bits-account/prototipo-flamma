import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpenCheck,
  ClipboardCheck,
  Gamepad2,
  Network,
  PencilRuler,
  Sparkles,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { leadershipTraining } from '../data/leadershipTraining';
import { DEMO_TRAINING_ID } from '../data/builtinTrainings';
import { createGameState, getAvailableIds, submitAnswer } from '../engine/game';
import { getGraphIndex } from '../engine/graph';
import { ForceGraph } from '../components/graph/ForceGraph';
import { buildGameGraph } from '../components/graph/adapters';
import type { GraphBurst } from '../components/graph/types';
import { Footer, PrototypeBadge, Wordmark } from '../components/layout/Brand';
import { useReducedMotion } from '../hooks/useReducedMotion';

/** Prévia animada: a rede se descobre sozinha, em loop. */
function useAutoplayPreview() {
  const T = leadershipTraining;
  const reduced = useReducedMotion();
  const [state, setState] = useState(() => createGameState(T, 'review', { id: 'home-preview' }));
  const [bursts, setBursts] = useState<GraphBurst[]>([]);
  const [lastWord, setLastWord] = useState<string | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    let timer: number;
    const step = () => {
      const s = stateRef.current;
      if (s.status === 'completed') {
        timer = window.setTimeout(() => {
          setState(createGameState(T, 'review', { id: 'home-preview' }));
          setBursts([]);
          setLastWord(null);
          timer = window.setTimeout(step, 1600);
        }, 3500);
        return;
      }
      const avail = getAvailableIds(T, s);
      // Prefere palavras próximas da central nas primeiras jogadas, como um jogador faria.
      const pick = avail[Math.floor(Math.random() * avail.length)];
      const node = pick ? getGraphIndex(T).nodeById.get(pick) : undefined;
      if (node) {
        const res = submitAnswer(T, s, node.label, { source: 'auto' });
        setState(res.state);
        setLastWord(node.label);
        const key = Date.now();
        setBursts([{ nodeId: node.id, key }]);
      }
      timer = window.setTimeout(step, reduced ? 2600 : 1900);
    };
    timer = window.setTimeout(step, 1400);
    return () => window.clearTimeout(timer);
  }, [T, reduced]);

  const graph = useMemo(() => buildGameGraph(T, state), [T, state]);
  return { graph, bursts, lastWord, state };
}

export function HomePage() {
  const preview = useAutoplayPreview();
  const found = preview.state.discoveredIds.length - 1;
  const total = leadershipTraining.nodes.length - 1;

  return (
    <div className="flex min-h-full flex-col">
      <header className="absolute inset-x-0 top-0 z-20">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Wordmark size="md" />
          <nav className="flex items-center gap-1 text-sm">
            <a href="#como-funciona" className="btn-ghost hidden sm:inline-flex">
              Como funciona
            </a>
            <Link to="/treinamentos" className="btn-ghost">
              Treinamentos
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden pt-16">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_70%_40%,rgb(var(--accent)/0.14),transparent_70%)]" />
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 pb-14 pt-10 sm:px-6 lg:grid-cols-[1fr_1.15fr] lg:gap-6 lg:pb-24 lg:pt-16">
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
              <PrototypeBadge />
              <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl xl:text-6xl">
                Transforme treinamentos em{' '}
                <span className="bg-gradient-to-r from-flame-soft via-flame to-flame bg-clip-text text-transparent">redes vivas de conhecimento</span>
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-300">
                Os participantes partem de um conceito central e descobrem, palavra por palavra, como as ideias do
                treinamento se conectam. A cada acerto, a rede cresce e se reorganiza.
              </p>
              <p className="mt-3 max-w-xl text-sm text-slate-400">
                Crie desafios personalizados para cada empresa ou turma — para revisão de conteúdos, avaliações ou
                dinâmicas de equipe — sem escrever código.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to={`/jogar/${DEMO_TRAINING_ID}`} className="btn-primary px-5 py-3 text-base">
                  <Gamepad2 size={20} /> Experimentar treinamento
                </Link>
                <Link to="/editor/novo" className="btn-secondary px-5 py-3 text-base">
                  <PencilRuler size={20} /> Criar meu próprio desafio
                </Link>
                <a href="#como-funciona" className="btn-ghost px-4 py-3 text-base">
                  Como funciona <ArrowRight size={18} />
                </a>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.8, delay: 0.15 }}
              className="card relative overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Demonstração ao vivo</p>
                  <p className="text-sm font-semibold text-white">{leadershipTraining.title}</p>
                </div>
                <div className="text-right font-mono text-sm">
                  <span className="text-white">{found}</span>
                  <span className="text-slate-500"> / {total}</span>
                </div>
              </div>
              <div className="h-[380px] sm:h-[440px]">
                <ForceGraph
                  nodes={preview.graph.nodes}
                  links={preview.graph.links}
                  bursts={preview.bursts}
                  recentIds={preview.bursts.map((b) => b.nodeId)}
                  interactive={false}
                  scale={0.82}
                  maxFitScale={1.05}
                  fitPadding={{ top: 18, right: 18, bottom: 56, left: 18 }}
                  ariaLabel="Prévia animada de uma rede de palavras sendo descoberta"
                />
              </div>
              <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center" aria-hidden="true">
                <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-ink-850/90 px-4 py-2 text-sm shadow-panel">
                  <span className="text-slate-500">Resposta:</span>
                  <motion.span key={preview.lastWord ?? 'none'} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="font-semibold text-emerald-300">
                    {preview.lastWord ?? '…'}
                  </motion.span>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Como funciona */}
        <section id="como-funciona" className="scroll-mt-8 border-t border-white/[0.06] bg-ink-950/40 py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-wider text-flame-soft">Como funciona</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">Da palavra central à rede completa</h2>
            </div>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {[
                {
                  icon: <Network size={22} />,
                  title: '1. Uma palavra central',
                  text: 'O desafio começa com o tema do treinamento revelado. As palavras ligadas a ele aparecem com a primeira e a última letra.',
                },
                {
                  icon: <Sparkles size={22} />,
                  title: '2. Cada acerto expande a rede',
                  text: 'Ao digitar uma palavra correta, ela se ilumina, novas conexões surgem e todo o diagrama se reorganiza organicamente.',
                },
                {
                  icon: <PencilRuler size={22} />,
                  title: '3. Você cria o conteúdo',
                  text: 'No editor, o instrutor cadastra palavras, sinônimos, dicas e conexões, vê o grafo em tempo real e testa na hora.',
                },
              ].map((s) => (
                <div key={s.title} className="card p-6">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-flame/15 text-flame-soft">{s.icon}</span>
                  <h3 className="mt-4 text-lg font-semibold text-white">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{s.text}</p>
                </div>
              ))}
            </div>

            <div className="mt-12 grid gap-4 md:grid-cols-3">
              <ModeTile icon={<BookOpenCheck size={20} />} title="Modo revisão" text="Tentativas ilimitadas, dicas e feedback imediato para reforçar conteúdos." />
              <ModeTile icon={<ClipboardCheck size={20} />} title="Modo avaliação" text="Cronômetro com limite configurável, registro de tentativas e resultados exportáveis em CSV." />
              <ModeTile icon={<Users size={20} />} title="Team Building" text="Equipes, ranking e sessões ao vivo — previsto para uma próxima etapa." soon />
            </div>

            <div className="mt-12 flex flex-wrap gap-3">
              <Link to={`/jogar/${DEMO_TRAINING_ID}`} className="btn-primary">
                <Gamepad2 size={18} /> Experimentar agora
              </Link>
              <Link to="/treinamentos" className="btn-secondary">
                Ver treinamentos
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

function ModeTile({ icon, title, text, soon }: { icon: ReactNode; title: string; text: string; soon?: boolean }) {
  return (
    <div className={`rounded-2xl border p-5 ${soon ? 'border-dashed border-white/10 opacity-75' : 'border-white/[0.07] bg-white/[0.02]'}`}>
      <div className="flex items-center gap-2 text-white">
        <span className="text-flame-soft">{icon}</span>
        <h3 className="font-semibold">{title}</h3>
        {soon && <span className="chip ml-auto text-[10px]">Em breve</span>}
      </div>
      <p className="mt-2 text-sm text-slate-400">{text}</p>
    </div>
  );
}
