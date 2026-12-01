import { HelpCircle, LogOut, PanelRightClose, PanelRightOpen, RotateCcw, Timer } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { GameState, Training } from '../../types';
import { discoverableCount, discoveredCount, remainingTimeMs } from '../../engine/game';
import { formatDuration } from '../../utils/format';
import { Wordmark } from '../layout/Brand';

interface Props {
  training: Training;
  state: GameState;
  panelOpen: boolean;
  onTogglePanel: () => void;
  onHelp: () => void;
  onRestart: () => void;
}

export function GameHeader({ training, state, panelOpen, onTogglePanel, onHelp, onRestart }: Props) {
  const total = discoverableCount(training);
  const found = discoveredCount(training, state);
  const remaining = remainingTimeMs(state);
  const pct = total ? (found / total) * 100 : 0;
  const lowTime = remaining !== null && remaining < 60_000;
  const subtitle = [training.theme.companyName, training.title].filter(Boolean).join(' · ');

  return (
    <header className="relative z-20 border-b border-white/[0.06] bg-ink-900/90 backdrop-blur">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2 sm:flex-nowrap sm:px-5 sm:py-2.5">
        <Link to="/" className="shrink-0 rounded-md" aria-label="Voltar à página inicial">
          <Wordmark size="sm" subtitle={subtitle} />
        </Link>
        <span
          className={`chip ml-1 hidden md:inline-flex ${state.mode === 'evaluation' ? 'border-flame/30 bg-flame/10 text-flame-soft' : 'border-success/30 bg-success/10 text-emerald-200'}`}
        >
          {state.mode === 'evaluation' ? 'Modo avaliação' : 'Modo revisão'}
        </span>

        <dl
          className="order-last flex w-full items-center justify-between gap-4 border-t border-white/[0.05] pt-1.5 sm:order-none sm:ml-auto sm:w-auto sm:justify-start sm:gap-8 sm:border-0 sm:pt-0"
          aria-label="Placar da partida"
        >
          <Stat label="Pontuação" value={`${state.score} XP`} />
          <Stat label="Descobertas" value={`${found} / ${total}`} />
          <Stat
            label={remaining !== null ? 'Restante' : 'Tempo'}
            value={formatDuration(remaining ?? state.elapsedMs)}
            className={lowTime ? 'text-red-300' : undefined}
            icon={remaining !== null ? <Timer size={13} className="mr-1 inline -translate-y-px" aria-hidden="true" /> : undefined}
          />
        </dl>

        <div className="ml-auto flex items-center sm:ml-3">
          <button type="button" className="icon-btn" onClick={onHelp} aria-label="Como jogar" title="Como jogar">
            <HelpCircle size={19} />
          </button>
          <button type="button" className="icon-btn hidden sm:inline-flex" onClick={onRestart} aria-label="Reiniciar partida" title="Reiniciar partida">
            <RotateCcw size={18} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onTogglePanel}
            aria-label={panelOpen ? 'Fechar painel lateral' : 'Abrir painel lateral'}
            aria-expanded={panelOpen}
            aria-controls="game-side-panel"
            title="Painel de palavras"
          >
            {panelOpen ? <PanelRightClose size={19} /> : <PanelRightOpen size={19} />}
          </button>
          <Link to="/treinamentos" className="icon-btn hidden sm:inline-flex" aria-label="Sair da partida" title="Sair">
            <LogOut size={18} />
          </Link>
        </div>
      </div>
      <div
        className="h-1 w-full bg-white/[0.06]"
        role="progressbar"
        aria-label="Progresso da rede"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={found}
      >
        <div
          className="h-full bg-gradient-to-r from-flame to-flame-soft shadow-[0_0_12px_rgb(var(--accent)/0.6)] transition-[width] duration-700 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
    </header>
  );
}

function Stat({ label, value, className, icon }: { label: string; value: string; className?: string; icon?: ReactNode }) {
  return (
    <div className="text-left">
      <dt className="text-[10px] font-medium uppercase tracking-wider text-slate-400 sm:text-[11px]">{label}</dt>
      <dd className={`font-mono text-sm font-bold tabular-nums text-white sm:text-base ${className ?? ''}`}>
        {icon}
        {value}
      </dd>
    </div>
  );
}
