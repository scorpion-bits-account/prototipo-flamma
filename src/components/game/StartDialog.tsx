import { BookOpenCheck, ClipboardCheck, History, Play, ShieldAlert, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import type { GameMode, GameState, Training } from '../../types';
import { discoverableCount, discoveredCount } from '../../engine/game';
import { formatDuration } from '../../utils/format';
import { Dialog } from '../ui/Dialog';

interface Props {
  open: boolean;
  training: Training;
  mode: GameMode;
  onModeChange: (mode: GameMode) => void;
  savedProgress: GameState | null;
  onStart: (resume: boolean) => void;
  onClose: () => void;
}

export function StartDialog({ open, training, mode, onModeChange, savedProgress, onStart, onClose }: Props) {
  const limit = training.settings.evaluationTimeLimitSeconds;
  const total = discoverableCount(training);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={training.title}
      description={training.description || undefined}
      size="lg"
      footer={
        <>
          {savedProgress && (
            <button type="button" className="btn-secondary" onClick={() => onStart(false)}>
              Recomeçar do zero
            </button>
          )}
          <button type="button" className="btn-primary" data-autofocus onClick={() => onStart(!!savedProgress)}>
            {savedProgress ? <History size={18} /> : <Play size={18} />}
            {savedProgress ? 'Continuar partida' : 'Começar'}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2 text-xs">
          {training.theme.companyName && <span className="chip">{training.theme.companyName}</span>}
          <span className="chip">{total} palavras para descobrir</span>
          <span className="chip">{training.connections.length} conexões</span>
        </div>

        <fieldset>
          <legend className="label">Escolha o modo</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            <ModeCard
              selected={mode === 'review'}
              onSelect={() => onModeChange('review')}
              icon={<BookOpenCheck size={20} />}
              title="Revisão"
              items={['Tentativas ilimitadas', 'Dicas disponíveis', 'Sem limite de tempo']}
            />
            <ModeCard
              selected={mode === 'evaluation'}
              onSelect={() => onModeChange('evaluation')}
              icon={<ClipboardCheck size={20} />}
              title="Avaliação"
              items={[
                limit ? `Limite de ${formatDuration(limit * 1000)}` : 'Sem limite de tempo',
                training.settings.allowHintsInEvaluation ? 'Dicas permitidas' : 'Dicas desativadas',
                'Tentativas registradas',
              ]}
            />
            <div className="relative flex flex-col rounded-2xl border border-dashed border-white/10 p-4 text-left opacity-70" aria-disabled="true">
              <span className="absolute right-3 top-3 chip text-[10px]">Em breve</span>
              <Users size={20} className="text-slate-400" aria-hidden="true" />
              <span className="mt-2 font-semibold text-slate-300">Team Building</span>
              <span className="mt-1 text-xs text-slate-500">Equipes, ranking e sessões ao vivo. Não disponível neste protótipo.</span>
            </div>
          </div>
        </fieldset>

        {mode === 'evaluation' && (
          <p className="flex gap-2 rounded-xl border border-flame/25 bg-flame/10 p-3 text-xs leading-relaxed text-orange-100">
            <ShieldAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            Modo avaliação demonstrativo: as respostas ficam no navegador e não possuem proteção contra inspeção. Uma versão de produção validaria as respostas no servidor.
          </p>
        )}

        {savedProgress && (
          <p className="rounded-xl border border-success/25 bg-success/10 p-3 text-sm text-emerald-100">
            Há uma partida salva neste modo: {discoveredCount(training, savedProgress)} de {total} palavras, {savedProgress.score} pontos,{' '}
            {formatDuration(savedProgress.elapsedMs)} de jogo.
          </p>
        )}
      </div>
    </Dialog>
  );
}

function ModeCard({
  selected,
  onSelect,
  icon,
  title,
  items,
}: {
  selected: boolean;
  onSelect: () => void;
  icon: ReactNode;
  title: string;
  items: string[];
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`flex flex-col rounded-2xl border p-4 text-left transition ${
        selected ? 'border-flame/70 bg-flame/10 shadow-glow' : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
      }`}
    >
      <span className={selected ? 'text-flame-soft' : 'text-slate-300'}>{icon}</span>
      <span className="mt-2 font-semibold text-white">{title}</span>
      <ul className="mt-1 space-y-0.5 text-xs text-slate-400">
        {items.map((i) => (
          <li key={i}>· {i}</li>
        ))}
      </ul>
    </button>
  );
}
