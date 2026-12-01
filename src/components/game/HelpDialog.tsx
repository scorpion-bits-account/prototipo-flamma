import type { GameMode, Training } from '../../types';
import { Dialog } from '../ui/Dialog';

export function HelpDialog({ open, onClose, training, mode }: { open: boolean; onClose: () => void; training: Training; mode: GameMode }) {
  const s = training.settings.scoring;
  return (
    <Dialog open={open} onClose={onClose} title="Como jogar" description={training.title} footer={<button className="btn-primary" onClick={onClose}>Entendi</button>}>
      <div className="space-y-5 text-sm leading-relaxed text-slate-300">
        <ol className="space-y-3">
          {[
            ['A palavra central já está revelada.', 'As palavras ligadas a ela aparecem com a primeira e a última letra e a quantidade de letras.'],
            ['Digite uma palavra conectada.', 'Ela é aceita automaticamente quando estiver correta — sem Enter. Acentos, maiúsculas, espaços e hifens não importam.'],
            ['A rede cresce a cada acerto.', 'Novas palavras conectadas surgem e todo o diagrama se reorganiza.'],
            ['Complete a rede.', 'Uma palavra só pode ser descoberta quando estiver ligada a outra já revelada.'],
          ].map(([t, d], i) => (
            <li key={t} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-flame/15 font-mono text-xs font-bold text-flame-soft">{i + 1}</span>
              <span>
                <strong className="text-white">{t}</strong> {d}
              </span>
            </li>
          ))}
        </ol>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            [`+${s.discoverPoints}`, 'palavra descoberta'],
            [`−${s.wrongAttemptPenalty}`, 'tentativa incorreta'],
            [`−${s.hintPenalty}`, 'dica utilizada'],
            [`+${s.completionBonus}`, 'rede completa'],
          ].map(([v, l]) => (
            <div key={l} className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3 text-center">
              <div className="font-mono text-lg font-bold text-white">{v}</div>
              <div className="text-xs text-slate-400">{l}</div>
            </div>
          ))}
        </div>
        <p className="text-xs text-slate-400">
          Penalidades só se aplicam quando você confirma a resposta (Enter ou botão). A pontuação nunca fica negativa.
        </p>
        <div>
          <h3 className="label">Atalhos e controles</h3>
          <ul className="grid gap-1.5 text-xs text-slate-400 sm:grid-cols-2">
            <li><span className="kbd">Enter</span> confirmar resposta</li>
            <li><span className="kbd">/</span> voltar ao campo de resposta</li>
            <li>Arraste palavras para reorganizar</li>
            <li>Roda do mouse ou pinça para zoom</li>
            <li>Arraste o fundo para mover a câmera</li>
            <li>Clique numa palavra para destacar conexões</li>
          </ul>
        </div>
        {mode === 'evaluation' && (
          <p className="rounded-xl border border-flame/25 bg-flame/10 p-3 text-xs text-orange-100">
            Modo avaliação demonstrativo: as respostas ficam no navegador e não possuem proteção contra inspeção.
          </p>
        )}
      </div>
    </Dialog>
  );
}
