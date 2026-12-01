import { AnimatePresence, motion } from 'framer-motion';
import { PartyPopper } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { GameMode } from '../types';
import { createGameState, evaluateAnswer, getAvailableIds, isPrefixOfLongerAnswer } from '../engine/game';
import { getGraphIndex } from '../engine/graph';
import { describeMasked } from '../engine/mask';
import { validateTraining } from '../engine/validation';
import { useTraining } from '../hooks/useTraining';
import { useGameSession } from '../hooks/useGameSession';
import { ForceGraph } from '../components/graph/ForceGraph';
import { GraphControls } from '../components/graph/GraphControls';
import { buildGameGraph } from '../components/graph/adapters';
import type { ForceGraphHandle } from '../components/graph/types';
import { GameHeader } from '../components/game/GameHeader';
import { AnswerBar } from '../components/game/AnswerBar';
import { SidePanel } from '../components/game/SidePanel';
import { StartDialog } from '../components/game/StartDialog';
import { HelpDialog } from '../components/game/HelpDialog';
import { ThemeScope } from '../components/layout/ThemeScope';
import { Dialog } from '../components/ui/Dialog';
import { PageShell } from '../components/layout/PageShell';

const FIT_PADDING_DESKTOP = { top: 28, right: 76, bottom: 170, left: 28 };
const FIT_PADDING_MOBILE = { top: 16, right: 60, bottom: 150, left: 12 };

export function GamePage() {
  const { trainingId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { training, loading } = useTraining(trainingId);
  const [mode, setMode] = useState<GameMode>(params.get('modo') === 'avaliacao' ? 'evaluation' : 'review');
  const session = useGameSession(training, mode);
  const { state, result } = session;

  const [startOpen, setStartOpen] = useState(true);
  const [helpOpen, setHelpOpen] = useState(false);
  const [restartOpen, setRestartOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches);
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches);
  const graphRef = useRef<ForceGraphHandle>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const autostartDone = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const on = () => setIsMobile(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  // Modo padrão do treinamento quando não informado na URL.
  useEffect(() => {
    if (training && !params.get('modo')) setMode(training.settings.defaultMode);
  }, [training, params]);

  const report = useMemo(() => (training ? validateTraining(training) : null), [training]);

  // Início automático (botão "Testar" do editor).
  useEffect(() => {
    if (!autostartDone.current && params.get('autostart') && session.progressChecked && training && report?.valid) {
      autostartDone.current = true;
      session.start(false);
      setStartOpen(false);
    }
  }, [params, session, training, report]);

  const startGame = (resume: boolean) => {
    session.start(resume);
    setStartOpen(false);
    setSelectedId(null);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  // Ao concluir, mostra a celebração e segue para os resultados.
  useEffect(() => {
    if (!result) return;
    const t = window.setTimeout(() => navigate(`/resultado/${result.id}`), result.status === 'completed' ? 2600 : 1600);
    return () => window.clearTimeout(t);
  }, [result, navigate]);

  // Visualização: antes de iniciar, mostra o estado inicial por trás do diálogo.
  const previewState = useMemo(() => (training ? createGameState(training, mode, { id: 'preview' }) : null), [training, mode]);
  const viewState = state ?? previewState;
  const discoveredKey = viewState?.discoveredIds;
  const hintKey = viewState?.hintLevels;
  const graph = useMemo(
    () => (training && viewState ? buildGameGraph(training, viewState) : { nodes: [], links: [] }),
    // Recalcula apenas quando descobertas/dicas mudam (não a cada tick do cronômetro).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [training, discoveredKey, hintKey],
  );

  // Seleção some quando a palavra deixa de existir na visualização.
  useEffect(() => {
    if (selectedId && !graph.nodes.some((n) => n.id === selectedId)) setSelectedId(null);
  }, [graph, selectedId]);

  /* Atalhos de teclado */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const typing = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA';
      if (e.key === '/' && !typing) {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === 'Escape' && !helpOpen && !startOpen) {
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [helpOpen, startOpen]);

  const autoAccept = training?.settings.autoAccept ?? true;
  const [answerText, setAnswerText] = useState('');
  const pendingAutoRef = useRef<number>();
  const { answer } = session;
  useEffect(() => () => window.clearTimeout(pendingAutoRef.current), []);
  useEffect(() => {
    if (state?.status !== 'playing') window.clearTimeout(pendingAutoRef.current);
  }, [state?.status]);

  /** Aceitação automática durante a digitação (sem penalidades). */
  const onAnswerChange = useCallback(
    (value: string) => {
      setAnswerText(value);
      window.clearTimeout(pendingAutoRef.current);
      if (!autoAccept || !training || !state) return;
      const accept = () => {
        if (answer(value, 'auto')?.evaluation.kind === 'correct') setAnswerText('');
      };
      // Se a resposta for o início de outra mais longa, espera o jogador terminar.
      if (isPrefixOfLongerAnswer(training, value) && evaluateAnswer(training, state, value).kind === 'correct') {
        pendingAutoRef.current = window.setTimeout(accept, 650);
      } else {
        accept();
      }
    },
    [answer, autoAccept, training, state],
  );
  const onSubmit = useCallback(() => {
    window.clearTimeout(pendingAutoRef.current);
    const res = answer(answerText, 'manual');
    if (res && res.evaluation.kind !== 'empty') setAnswerText('');
  }, [answer, answerText]);

  /** Mantém o fluxo de digitação no desktop (no toque, evita abrir o teclado). */
  const refocusInput = useCallback(() => {
    if (window.matchMedia('(pointer: fine)').matches) inputRef.current?.focus();
  }, []);

  const selectNode = useCallback(
    (id: string | null) => {
      setSelectedId(id);
      if (id) graphRef.current?.focusNode(id);
      refocusInput();
    },
    [refocusInput],
  );

  if (loading) {
    return <div className="flex h-full items-center justify-center text-slate-400">Carregando treinamento…</div>;
  }
  if (!training || !viewState) {
    return (
      <PageShell>
        <div className="mx-auto max-w-lg px-6 py-24 text-center">
          <h1 className="text-2xl font-bold text-white">Treinamento não encontrado</h1>
          <p className="mt-2 text-slate-400">Ele pode ter sido removido deste navegador.</p>
          <Link to="/treinamentos" className="btn-primary mt-6">Ver treinamentos</Link>
        </div>
      </PageShell>
    );
  }
  if (report && !report.valid) {
    return (
      <PageShell>
        <div className="mx-auto max-w-lg px-6 py-24">
          <h1 className="text-2xl font-bold text-white">Este desafio ainda não pode ser jogado</h1>
          <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-red-200">
            {report.errors.map((e, i) => (
              <li key={i}>{e.message}</li>
            ))}
          </ul>
          {!training.builtIn && (
            <Link to={`/editor/${training.id}`} className="btn-primary mt-6">Abrir no editor</Link>
          )}
        </div>
      </PageShell>
    );
  }

  const { nodeById } = getGraphIndex(training);
  const selectedAvailable = selectedId && state && getAvailableIds(training, state).includes(selectedId) ? selectedId : null;
  const selectedNode = selectedAvailable ? nodeById.get(selectedAvailable) : undefined;
  const hintLabel = selectedNode ? `Pedir dica para ${describeMasked(selectedNode.label)}` : 'Pedir dica';
  const finished = !!state && state.status !== 'playing';

  return (
    <ThemeScope theme={training.theme} className="flex h-[100dvh] flex-col overflow-hidden bg-ink-900">
      <GameHeader
        training={training}
        state={viewState}
        panelOpen={panelOpen}
        onTogglePanel={() => setPanelOpen((o) => !o)}
        onHelp={() => setHelpOpen(true)}
        onRestart={() => setRestartOpen(true)}
      />
      <div className="relative flex min-h-0 flex-1">
        <main className="relative min-w-0 flex-1" aria-label="Rede de conhecimento">
          <ForceGraph
            ref={graphRef}
            nodes={graph.nodes}
            links={graph.links}
            selectedId={selectedId}
            onSelectNode={selectNode}
            bursts={session.bursts}
            recentIds={session.recentIds}
            fitPadding={isMobile ? FIT_PADDING_MOBILE : FIT_PADDING_DESKTOP}
            maxFitScale={isMobile ? 1 : 1.25}
            minFitScale={isMobile ? 0.62 : 0.2}
            focusId={viewState.discoveries.at(-1)?.nodeId ?? null}
            ariaLabel={`Rede de palavras do treinamento ${training.title}. Use o painel lateral para uma lista textual.`}
          />
          <GraphControls graphRef={graphRef} className="absolute right-3 top-3 sm:right-4 sm:top-4" />

          {selectedId && (
            <div className="pointer-events-none absolute left-3 top-3 z-10 max-w-[60%] sm:left-4 sm:top-4">
              <p className="pointer-events-auto rounded-xl border border-white/10 bg-ink-850/90 px-3 py-2 text-xs text-slate-300 shadow-panel backdrop-blur">
                {selectedNode ? (
                  <>Selecionada · <span className="font-mono text-white">{describeMasked(selectedNode.label)}</span></>
                ) : (
                  <>Destacando conexões de <strong className="text-white">{nodeById.get(selectedId)?.label}</strong></>
                )}
              </p>
            </div>
          )}

          <AnswerBar
            ref={inputRef}
            disabled={!state || finished}
            hintsEnabled={viewState.hintsEnabled}
            feedback={session.feedback}
            value={answerText}
            onValueChange={onAnswerChange}
            onSubmit={onSubmit}
            onHint={() => {
              session.hint(selectedAvailable ?? undefined);
              refocusInput();
            }}
            hintLabel={hintLabel}
            onDismissFeedback={session.dismissFeedback}
          />

          <AnimatePresence>
            {result && (
              <motion.div
                className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                <motion.div
                  initial={{ scale: 0.7, y: 20 }}
                  animate={{ scale: 1, y: 0 }}
                  transition={{ type: 'spring', stiffness: 220, damping: 16 }}
                  className="rounded-3xl border border-flame/40 bg-ink-900/90 px-8 py-6 text-center shadow-glow backdrop-blur"
                >
                  <PartyPopper className="mx-auto text-flame-soft" size={36} aria-hidden="true" />
                  <p className="mt-2 text-2xl font-extrabold text-white">
                    {result.status === 'completed' ? 'Rede completa!' : 'Tempo esgotado'}
                  </p>
                  <p className="text-sm text-slate-400">Preparando seus resultados…</p>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        <SidePanel
          open={panelOpen}
          onClose={() => setPanelOpen(false)}
          training={training}
          state={viewState}
          selectedId={selectedId}
          onSelect={selectNode}
          onHint={(id) => {
            session.hint(id);
            refocusInput();
          }}
        />
      </div>

      <StartDialog
        open={startOpen}
        training={training}
        mode={mode}
        onModeChange={setMode}
        savedProgress={session.progressChecked ? session.savedProgress : null}
        onStart={startGame}
        onClose={() => (state ? setStartOpen(false) : navigate('/treinamentos'))}
      />
      <HelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} training={training} mode={viewState.mode} />
      <Dialog
        open={restartOpen}
        onClose={() => setRestartOpen(false)}
        title="Reiniciar partida?"
        description="O progresso atual desta partida será descartado."
        size="sm"
        footer={
          <>
            <button className="btn-secondary" onClick={() => setRestartOpen(false)}>Cancelar</button>
            <button
              className="btn-primary"
              onClick={() => {
                setRestartOpen(false);
                session.abandon();
                setStartOpen(true);
              }}
            >
              Reiniciar
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-300">Você poderá escolher o modo de jogo novamente.</p>
      </Dialog>
    </ThemeScope>
  );
}
