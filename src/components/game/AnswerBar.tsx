import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Info, Lightbulb, Sparkles, XCircle } from 'lucide-react';
import { forwardRef, useEffect, useRef, useState, type FormEvent } from 'react';
import type { Feedback } from '../../hooks/useGameSession';

interface Props {
  value: string;
  onValueChange: (value: string) => void;
  disabled: boolean;
  hintsEnabled: boolean;
  feedback: Feedback | null;
  onSubmit: () => void;
  onHint: () => void;
  hintLabel: string;
  onDismissFeedback: () => void;
}

/** Campo de resposta sempre acessível, com aceitação automática e feedback visual. */
export const AnswerBar = forwardRef<HTMLInputElement, Props>(function AnswerBar(
  { value, onValueChange, disabled, hintsEnabled, feedback, onSubmit, onHint, hintLabel, onDismissFeedback },
  ref,
) {
  const [flash, setFlash] = useState<'success' | 'error' | null>(null);
  const flashTimer = useRef<number>();
  const dismissRef = useRef(onDismissFeedback);
  dismissRef.current = onDismissFeedback;

  useEffect(() => {
    if (!feedback) return;
    const kind = feedback.kind === 'success' ? 'success' : feedback.kind === 'error' ? 'error' : null;
    if (kind) {
      setFlash(kind);
      window.clearTimeout(flashTimer.current);
      flashTimer.current = window.setTimeout(() => setFlash(null), 700);
    }
    const t = window.setTimeout(() => dismissRef.current(), feedback.kind === 'hint' ? 9000 : feedback.kind === 'info' ? 5000 : 3200);
    return () => window.clearTimeout(t);
  }, [feedback]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (value.trim()) onSubmit();
  };

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-6">
      <div className="min-h-[3.25rem] w-full max-w-2xl" aria-live="polite" aria-atomic="true">
        <AnimatePresence mode="popLayout">
          {feedback && (
            <motion.div
              key={feedback.id}
              initial={{ opacity: 0, y: 10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, transition: { duration: 0.15 } }}
              className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm shadow-panel backdrop-blur ${
                {
                  success: 'border-success/40 bg-emerald-950/85 text-emerald-50',
                  unlock: 'border-success/40 bg-emerald-950/85 text-emerald-50',
                  error: 'border-red-400/40 bg-red-950/85 text-red-50',
                  info: 'border-sky-300/30 bg-ink-800/95 text-slate-100',
                  hint: 'border-amber-300/40 bg-amber-950/85 text-amber-50',
                }[feedback.kind]
              }`}
              role="status"
            >
              {feedback.kind === 'success' && <Sparkles size={18} className="mt-0.5 shrink-0 text-success" />}
              {feedback.kind === 'unlock' && <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-success" />}
              {feedback.kind === 'error' && <XCircle size={18} className="mt-0.5 shrink-0 text-red-300" />}
              {feedback.kind === 'info' && <Info size={18} className="mt-0.5 shrink-0 text-sky-300" />}
              {feedback.kind === 'hint' && <Lightbulb size={18} className="mt-0.5 shrink-0 text-amber-300" />}
              <div className="min-w-0">
                <p className="font-semibold">{feedback.message}</p>
                {feedback.detail && <p className="mt-0.5 text-xs opacity-80">{feedback.detail}</p>}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <form
        onSubmit={handleSubmit}
        className={`pointer-events-auto flex w-full max-w-2xl items-center gap-2 rounded-2xl border bg-ink-850/95 p-2 shadow-panel backdrop-blur transition-colors duration-300 ${
          flash === 'success' ? 'border-success/70' : flash === 'error' ? 'animate-shake border-red-400/70' : 'border-white/10'
        }`}
      >
        <label htmlFor="answer-input" className="sr-only">
          Digite uma palavra conectada à rede
        </label>
        <input
          ref={ref}
          id="answer-input"
          type="text"
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          disabled={disabled}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="send"
          placeholder={disabled ? 'Partida encerrada' : 'Digite uma palavra…'}
          className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-base text-white placeholder:text-slate-500 focus:outline-none"
        />
        {hintsEnabled && (
          <button
            type="button"
            onClick={onHint}
            disabled={disabled}
            className="btn-ghost h-11 shrink-0 px-3 text-amber-200 hover:text-amber-100"
            aria-label={hintLabel}
            title={hintLabel}
          >
            <Lightbulb size={18} />
            <span className="hidden sm:inline">Dica</span>
          </button>
        )}
        <button type="submit" disabled={disabled || !value.trim()} className="btn-primary h-11 w-11 shrink-0 p-0 sm:w-auto sm:px-4" aria-label="Confirmar resposta">
          <span className="hidden sm:inline">Confirmar</span>
          <ArrowRight size={18} />
        </button>
      </form>
    </div>
  );
});
