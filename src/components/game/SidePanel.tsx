import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Lightbulb, Lock, X } from 'lucide-react';
import { useMemo } from 'react';
import type { GameState, Training } from '../../types';
import { getAvailableIds, maskedLabel, unlockedHintText } from '../../engine/game';
import { getGraphIndex } from '../../engine/graph';
import { describeMasked, letterCount } from '../../engine/mask';
import { formatDuration } from '../../utils/format';

interface Props {
  open: boolean;
  onClose: () => void;
  training: Training;
  state: GameState;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onHint: (id: string) => void;
}

/**
 * Painel lateral recolhível: alternativa textual ao grafo (acessibilidade),
 * histórico de acertos e estatísticas.
 */
export function SidePanel({ open, onClose, training, state, selectedId, onSelect, onHint }: Props) {
  const { nodeById, adjacency } = getGraphIndex(training);
  const available = useMemo(() => getAvailableIds(training, state), [training, state]);
  const hiddenCount = training.nodes.length - state.discoveredIds.length - available.length;
  const discovered = new Set(state.discoveredIds);

  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.aside
          id="game-side-panel"
          aria-label="Painel de palavras"
          initial={{ x: '100%', opacity: 0.6 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: '100%', opacity: 0.6 }}
          transition={{ type: 'spring', stiffness: 320, damping: 34 }}
          className="absolute inset-y-0 right-0 z-30 flex w-[min(22rem,88vw)] flex-col border-l border-white/[0.07] bg-ink-900/95 shadow-panel backdrop-blur lg:relative lg:z-10 lg:w-80 lg:bg-ink-900/80"
        >
          <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
            <h2 className="text-sm font-semibold text-white">Rede de palavras</h2>
            <button type="button" className="icon-btn -mr-1 lg:hidden" onClick={onClose} aria-label="Fechar painel">
              <X size={18} />
            </button>
          </div>

          <div className="flex-1 space-y-6 overflow-y-auto px-4 py-4">
            <section aria-labelledby="sp-available">
              <h3 id="sp-available" className="label flex items-center justify-between">
                <span>Disponíveis para descobrir</span>
                <span className="font-mono text-slate-300">{available.length}</span>
              </h3>
              {available.length === 0 ? (
                <p className="text-sm text-slate-400">Nenhuma palavra disponível no momento.</p>
              ) : (
                <ul className="space-y-1.5">
                  {available.map((id) => {
                    const node = nodeById.get(id);
                    if (!node) return null;
                    const via = [...(adjacency.get(id) ?? [])].filter((n) => discovered.has(n)).map((n) => nodeById.get(n)?.label);
                    const hintText = unlockedHintText(training, state, id);
                    const selected = selectedId === id;
                    return (
                      <li key={id}>
                        <div
                          className={`group rounded-xl border px-3 py-2 transition ${selected ? 'border-flame/60 bg-flame/10' : 'border-white/[0.06] bg-white/[0.03] hover:bg-white/[0.06]'}`}
                        >
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              className="min-w-0 flex-1 rounded text-left"
                              onClick={() => onSelect(selected ? null : id)}
                              aria-pressed={selected}
                              aria-label={`${describeMasked(node.label)}. Conectada a ${via.join(', ')}`}
                            >
                              <span className="font-mono text-[15px] tracking-wider text-slate-100">{maskedLabel(training, state, node)}</span>
                              <span className="ml-2 text-xs text-slate-400">{letterCount(node.label)} letras</span>
                              <span className="mt-0.5 block truncate text-xs text-slate-500">ligada a {via.join(', ')}</span>
                            </button>
                            {state.hintsEnabled && (
                              <button
                                type="button"
                                className="icon-btn h-8 w-8 shrink-0 text-amber-200/80 hover:text-amber-100"
                                onClick={() => onHint(id)}
                                aria-label={`Pedir dica para ${describeMasked(node.label)}`}
                                title="Pedir dica"
                              >
                                <Lightbulb size={16} />
                              </button>
                            )}
                          </div>
                          {hintText && <p className="mt-1.5 rounded-lg bg-amber-400/10 px-2 py-1 text-xs text-amber-100">💡 {hintText}</p>}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              {hiddenCount > 0 && (
                <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                  <Lock size={12} aria-hidden="true" /> {hiddenCount} {hiddenCount === 1 ? 'palavra oculta' : 'palavras ocultas'} aguardando novas conexões
                </p>
              )}
            </section>

            <section aria-labelledby="sp-history">
              <h3 id="sp-history" className="label">Respostas corretas</h3>
              {state.discoveries.length === 0 ? (
                <p className="text-sm text-slate-400">Suas descobertas aparecerão aqui.</p>
              ) : (
                <ol className="space-y-1">
                  {[...state.discoveries].reverse().map((d) => (
                    <li key={d.nodeId}>
                      <button
                        type="button"
                        onClick={() => onSelect(selectedId === d.nodeId ? null : d.nodeId)}
                        className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-white/[0.05]"
                      >
                        <CheckCircle2 size={15} className="shrink-0 text-success" aria-hidden="true" />
                        <span className="flex-1 truncate text-slate-100">{nodeById.get(d.nodeId)?.label}</span>
                        <span className="font-mono text-xs text-slate-500">{formatDuration(d.elapsedMs)}</span>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section aria-labelledby="sp-stats">
              <h3 id="sp-stats" className="label">Estatísticas</h3>
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <MiniStat label="Dicas usadas" value={state.hintsEnabled ? state.hintsUsed : '—'} />
                <MiniStat label="Tentativas incorretas" value={state.wrongAttempts} />
              </dl>
            </section>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

function MiniStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-2">
      <dt className="text-[11px] text-slate-400">{label}</dt>
      <dd className="font-mono text-lg font-bold text-white">{value}</dd>
    </div>
  );
}
