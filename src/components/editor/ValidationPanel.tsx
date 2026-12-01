import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import type { ValidationReport } from '../../engine/validation';

export function ValidationPanel({ report, onFocusNode }: { report: ValidationReport; onFocusNode: (id: string) => void }) {
  if (report.valid && report.warnings.length === 0) {
    return (
      <p className="flex items-center gap-2 rounded-xl border border-success/25 bg-success/10 px-3 py-2 text-sm text-emerald-100" role="status">
        <CheckCircle2 size={16} className="shrink-0" /> Desafio válido e pronto para teste.
      </p>
    );
  }
  return (
    <div className="space-y-1.5" role="status" aria-live="polite">
      {[...report.errors, ...report.warnings].map((issue, i) => {
        const err = issue.severity === 'error';
        const target = issue.nodeIds?.[0];
        return (
          <div
            key={i}
            className={`flex gap-2 rounded-xl border px-3 py-2 text-sm ${err ? 'border-red-400/30 bg-red-500/10 text-red-100' : 'border-amber-300/25 bg-amber-400/10 text-amber-100'}`}
          >
            {err ? <XCircle size={16} className="mt-0.5 shrink-0" /> : <AlertTriangle size={16} className="mt-0.5 shrink-0" />}
            <span className="flex-1">{issue.message}</span>
            {target && (
              <button type="button" className="shrink-0 self-start text-xs underline underline-offset-2 opacity-80 hover:opacity-100" onClick={() => onFocusNode(target)}>
                mostrar
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
