import type { GameSettings, ScoringConfig, ThemeConfig, Training } from '../../types';
import { isHexColor } from '../../utils/color';

const PRESETS = ['#f0782f', '#e4572e', '#f5a524', '#22c55e', '#0ea5e9', '#6366f1', '#d946ef', '#f43f5e'];

interface Props {
  training: Training;
  onSettings: (patch: Partial<GameSettings>) => void;
  onScoring: (patch: Partial<ScoringConfig>) => void;
  onTheme: (patch: Partial<ThemeConfig>) => void;
}

export function SettingsPanel({ training, onSettings, onScoring, onTheme }: Props) {
  const s = training.settings;
  const minutes = s.evaluationTimeLimitSeconds ? Math.round(s.evaluationTimeLimitSeconds / 60) : 0;
  const num = (v: string) => Math.max(0, Math.min(10000, Math.round(Number(v) || 0)));

  return (
    <div className="space-y-6">
      <section>
        <h3 className="mb-3 text-sm font-semibold text-white">Identidade visual</h3>
        <div className="space-y-3">
          <div>
            <label htmlFor="set-company" className="label">Empresa / cliente</label>
            <input
              id="set-company"
              className="field"
              value={training.theme.companyName}
              placeholder="Ex.: Empresa XYZ"
              onChange={(e) => onTheme({ companyName: e.target.value })}
            />
          </div>
          <div>
            <span className="label">Cor de destaque</span>
            <div className="flex flex-wrap items-center gap-2">
              {PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`h-8 w-8 rounded-full border-2 transition ${training.theme.accentColor.toLowerCase() === c ? 'scale-110 border-white' : 'border-transparent'}`}
                  style={{ background: c }}
                  onClick={() => onTheme({ accentColor: c })}
                  aria-label={`Usar a cor ${c}`}
                  aria-pressed={training.theme.accentColor.toLowerCase() === c}
                />
              ))}
              <label className="ml-1 flex items-center gap-2 text-xs text-slate-400">
                <input
                  type="color"
                  value={isHexColor(training.theme.accentColor) ? training.theme.accentColor : '#f0782f'}
                  onChange={(e) => onTheme({ accentColor: e.target.value })}
                  className="h-8 w-10 cursor-pointer rounded border border-white/10 bg-transparent"
                />
                Personalizada
              </label>
            </div>
          </div>
        </div>
      </section>

      <section>
        <h3 className="mb-3 text-sm font-semibold text-white">Modos de jogo</h3>
        <div className="space-y-3">
          <div>
            <label htmlFor="set-mode" className="label">Modo padrão</label>
            <select id="set-mode" className="field" value={s.defaultMode} onChange={(e) => onSettings({ defaultMode: e.target.value === 'evaluation' ? 'evaluation' : 'review' })}>
              <option value="review">Revisão</option>
              <option value="evaluation">Avaliação</option>
            </select>
          </div>
          <div>
            <label htmlFor="set-limit" className="label">Limite de tempo da avaliação (minutos)</label>
            <input
              id="set-limit"
              type="number"
              min={0}
              max={240}
              className="field"
              value={minutes}
              onChange={(e) => {
                const m = Math.max(0, Math.min(240, Math.round(Number(e.target.value) || 0)));
                onSettings({ evaluationTimeLimitSeconds: m > 0 ? m * 60 : null });
              }}
            />
            <p className="mt-1 text-xs text-slate-500">0 = sem limite.</p>
          </div>
          <Toggle
            id="set-hints-eval"
            checked={s.allowHintsInEvaluation}
            onChange={(v) => onSettings({ allowHintsInEvaluation: v })}
            label="Permitir dicas no modo avaliação"
          />
          <Toggle
            id="set-auto"
            checked={s.autoAccept}
            onChange={(v) => onSettings({ autoAccept: v })}
            label="Aceitar respostas automaticamente ao digitar"
          />
        </div>
      </section>

      <section>
        <h3 className="mb-3 text-sm font-semibold text-white">Pontuação</h3>
        <div className="grid grid-cols-2 gap-3">
          {(
            [
              ['discoverPoints', 'Palavra descoberta (+)'],
              ['wrongAttemptPenalty', 'Tentativa incorreta (−)'],
              ['hintPenalty', 'Dica utilizada (−)'],
              ['completionBonus', 'Rede completa (+)'],
            ] as [keyof ScoringConfig, string][]
          ).map(([key, label]) => (
            <div key={key}>
              <label htmlFor={`score-${key}`} className="label normal-case tracking-normal">{label}</label>
              <input
                id={`score-${key}`}
                type="number"
                min={0}
                className="field"
                value={s.scoring[key]}
                onChange={(e) => onScoring({ [key]: num(e.target.value) })}
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Toggle({ id, checked, onChange, label }: { id: string; checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2.5 text-sm text-slate-200">
      {label}
      <span className="relative inline-flex shrink-0">
        <input id={id} type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-6 w-11 rounded-full bg-white/10 transition peer-checked:bg-flame peer-focus-visible:ring-2 peer-focus-visible:ring-flame-soft" />
        <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white transition peer-checked:translate-x-5" />
      </span>
    </label>
  );
}
