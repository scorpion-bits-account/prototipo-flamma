import { motion } from 'framer-motion';
import { Clock, Download, Lightbulb, Printer, RotateCcw, Target, Trophy, XCircle } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { GameResult } from '../types';
import { repositories } from '../services/repositories';
import { resultToCsv } from '../services/resultExport';
import { useTraining } from '../hooks/useTraining';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { ForceGraph } from '../components/graph/ForceGraph';
import { buildFullGraph } from '../components/graph/adapters';
import { PageShell } from '../components/layout/PageShell';
import { ThemeScope } from '../components/layout/ThemeScope';
import { downloadText } from '../utils/csv';
import { formatDateTime, formatDuration } from '../utils/format';
import { slugify } from '../utils/normalize';
import { maxScore } from '../engine/scoring';

export function ResultPage() {
  const { resultId } = useParams();
  const [result, setResult] = useState<GameResult | null | undefined>(undefined);
  useEffect(() => {
    if (resultId) repositories.results.get(resultId).then(setResult);
  }, [resultId]);
  const { training } = useTraining(result?.trainingId);
  const graph = useMemo(() => (training ? buildFullGraph(training) : null), [training]);
  const discoveredSet = useMemo(() => new Set(result?.discoveries.map((d) => d.nodeId)), [result]);
  const graphView = useMemo(() => {
    if (!graph || !training || !result) return null;
    // Mostra a rede completa; palavras não descobertas aparecem como disponíveis.
    return {
      links: graph.links,
      nodes: graph.nodes.map((n) =>
        n.kind === 'central' || discoveredSet.has(n.id) ? n : { ...n, kind: 'available' as const, ariaLabel: `Não descoberta: ${n.text}` },
      ),
    };
  }, [graph, training, result, discoveredSet]);

  if (result === undefined) return <div className="p-10 text-center text-slate-400">Carregando…</div>;
  if (result === null) {
    return (
      <PageShell>
        <div className="mx-auto max-w-lg px-6 py-24 text-center">
          <h1 className="text-2xl font-bold text-white">Resultado não encontrado</h1>
          <Link to="/treinamentos" className="btn-primary mt-6">Ver treinamentos</Link>
        </div>
      </PageShell>
    );
  }

  const completed = result.status === 'completed';
  const pct = result.totalCount ? Math.round((result.discoveredCount / result.totalCount) * 100) : 0;
  const best = training ? maxScore(result.totalCount, training.settings.scoring) : null;
  const exportCsv = () =>
    downloadText(`resultado-${slugify(result.trainingTitle)}-${result.finishedAt.slice(0, 10)}.csv`, resultToCsv(result, training), 'text/csv');

  return (
    <ThemeScope theme={training?.theme}>
      <PageShell
        actions={
          <Link to="/treinamentos" className="btn-ghost no-print">
            Treinamentos
          </Link>
        }
      >
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
          <Celebration completed={completed} />
          <div className="text-center">
            <p className="text-sm font-medium text-flame-soft">{result.mode === 'evaluation' ? 'Modo avaliação' : 'Modo revisão'} · {formatDateTime(result.finishedAt)}</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              {completed ? 'Rede de conhecimento completa!' : 'Tempo esgotado'}
            </h1>
            <p className="mt-2 text-slate-400">
              {result.trainingTitle}
              {result.companyName ? ` · ${result.companyName}` : ''}
            </p>
          </div>

          <motion.dl
            className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
            initial="hidden"
            animate="show"
            variants={{ show: { transition: { staggerChildren: 0.07, delayChildren: 0.3 } } }}
          >
            <StatCard icon={<Trophy size={18} />} label="Pontuação final" value={`${result.score}`} sub={best ? `de ${best} possíveis` : 'pontos'} highlight />
            <StatCard icon={<Clock size={18} />} label="Tempo total" value={formatDuration(result.elapsedMs)} />
            <StatCard icon={<Target size={18} />} label="Palavras descobertas" value={`${result.discoveredCount}/${result.totalCount}`} sub={`${pct}% da rede`} />
            <StatCard icon={<XCircle size={18} />} label="Tentativas incorretas" value={`${result.wrongAttempts}`} />
            <StatCard icon={<Lightbulb size={18} />} label="Dicas utilizadas" value={`${result.hintsUsed}`} />
          </motion.dl>

          <div className="no-print mt-6 flex flex-wrap justify-center gap-2">
            <Link to={`/jogar/${result.trainingId}?modo=${result.mode === 'evaluation' ? 'avaliacao' : 'revisao'}`} className="btn-primary">
              <RotateCcw size={18} /> Jogar novamente
            </Link>
            <button type="button" className="btn-secondary" onClick={exportCsv}>
              <Download size={18} /> Exportar CSV
            </button>
            <button type="button" className="btn-secondary" onClick={() => window.print()}>
              <Printer size={18} /> Imprimir
            </button>
          </div>

          <section className="card print-light mt-8 overflow-hidden" aria-labelledby="final-graph">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-5 py-3">
              <h2 id="final-graph" className="font-semibold text-white">Rede completa</h2>
              <div className="flex gap-3 text-xs text-slate-400">
                <Legend className="bg-emerald-400" label="Descoberta" />
                <Legend className="bg-slate-500" label="Não descoberta" />
              </div>
            </div>
            <div className="h-[460px] sm:h-[540px]">
              {graphView ? (
                <ForceGraph
                  nodes={graphView.nodes}
                  links={graphView.links}
                  maxFitScale={1.1}
                  ariaLabel="Rede completa do treinamento"
                />
              ) : (
                <p className="p-6 text-sm text-slate-400">O treinamento original não está mais disponível neste navegador.</p>
              )}
            </div>
          </section>

          {result.attempts.some((a) => a.outcome !== 'correct') && (
            <section className="card print-light mt-6 p-5" aria-labelledby="attempts">
              <h2 id="attempts" className="font-semibold text-white">Tentativas registradas</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {result.attempts
                  .filter((a) => !a.auto)
                  .map((a, i) => (
                    <li
                      key={i}
                      className={`chip ${a.outcome === 'correct' ? 'border-success/30 text-emerald-200' : a.outcome === 'wrong' ? 'border-red-400/30 text-red-200' : 'text-slate-300'}`}
                    >
                      {a.text} · {formatDuration(a.elapsedMs)}
                    </li>
                  ))}
              </ul>
            </section>
          )}
        </div>
      </PageShell>
    </ThemeScope>
  );
}

function StatCard({ icon, label, value, sub, highlight }: { icon: ReactNode; label: string; value: string; sub?: string; highlight?: boolean }) {
  return (
    <motion.div
      variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}
      className={`card print-light p-4 ${highlight ? 'border-flame/40 bg-gradient-to-br from-flame/15 to-transparent' : ''}`}
    >
      <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
        <span className={highlight ? 'text-flame-soft' : 'text-slate-400'}>{icon}</span>
        {label}
      </dt>
      <dd className="mt-1 font-mono text-2xl font-bold text-white sm:text-3xl">{value}</dd>
      {sub && <dd className="text-xs text-slate-500">{sub}</dd>}
    </motion.div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-2.5 w-2.5 rounded-full ${className}`} aria-hidden="true" />
      {label}
    </span>
  );
}

/** Animação de conclusão: partículas "faísca" subindo. */
function Celebration({ completed }: { completed: boolean }) {
  const reduced = useReducedMotion();
  const particles = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        id: i,
        x: (Math.random() - 0.5) * 520,
        y: -120 - Math.random() * 220,
        size: 4 + Math.random() * 6,
        delay: Math.random() * 0.4,
        color: i % 3 === 0 ? 'rgb(var(--accent-soft))' : i % 3 === 1 ? 'rgb(var(--accent))' : '#34d399',
      })),
    [],
  );
  if (reduced || !completed) return null;
  return (
    <div className="no-print pointer-events-none relative mx-auto h-0 w-0" aria-hidden="true">
      {particles.map((p) => (
        <motion.span
          key={p.id}
          className="absolute rounded-full"
          style={{ width: p.size, height: p.size, background: p.color, left: 0, top: 60 }}
          initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
          animate={{ x: p.x, y: p.y, opacity: 0, scale: 0.4 }}
          transition={{ duration: 1.8, delay: p.delay, ease: [0.1, 0.7, 0.3, 1] }}
        />
      ))}
    </div>
  );
}
