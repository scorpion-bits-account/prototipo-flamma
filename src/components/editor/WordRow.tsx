import { ChevronDown, Crown, Link2, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Training, WordNode } from '../../types';
import { tidyLabel } from '../../utils/normalize';

interface Props {
  training: Training;
  node: WordNode;
  expanded: boolean;
  highlighted: boolean;
  hasError: boolean;
  onToggle: () => void;
  onChange: (patch: Partial<Omit<WordNode, 'id'>>) => void;
  onRemove: () => void;
  onSetCentral: () => void;
  onConnect: (otherId: string) => void;
  onDisconnect: (otherId: string) => void;
}

const parseList = (s: string) => s.split(',').map(tidyLabel).filter(Boolean);

export function WordRow({ training, node, expanded, highlighted, hasError, onToggle, onChange, onRemove, onSetCentral, onConnect, onDisconnect }: Props) {
  const isCentral = training.centralNodeId === node.id;
  const [label, setLabel] = useState(node.label);
  const [alts, setAlts] = useState(node.alternatives.join(', '));
  const [hint, setHint] = useState(node.hint ?? '');
  useEffect(() => setLabel(node.label), [node.label]);
  useEffect(() => setAlts(node.alternatives.join(', ')), [node.alternatives]);
  useEffect(() => setHint(node.hint ?? ''), [node.hint]);

  const neighbors = training.connections
    .filter((c) => c.source === node.id || c.target === node.id)
    .map((c) => (c.source === node.id ? c.target : c.source));
  const neighborSet = new Set(neighbors);
  const labelOf = (id: string) => training.nodes.find((n) => n.id === id)?.label ?? id;
  const candidates = training.nodes.filter((n) => n.id !== node.id && !neighborSet.has(n.id));
  const fieldId = `w-${node.id}`;

  return (
    <li
      id={`word-row-${node.id}`}
      className={`rounded-xl border transition ${
        highlighted ? 'border-flame/60 bg-flame/[0.07]' : hasError ? 'border-red-400/40 bg-red-500/[0.05]' : 'border-white/[0.07] bg-white/[0.025]'
      }`}
    >
      <div className="flex items-center gap-2 px-2 py-1.5">
        <button
          type="button"
          className={`icon-btn h-8 w-8 shrink-0 ${isCentral ? 'text-flame-soft' : 'text-slate-500'}`}
          onClick={onSetCentral}
          aria-label={isCentral ? `${node.label} é a palavra central` : `Definir ${node.label} como palavra central`}
          aria-pressed={isCentral}
          title={isCentral ? 'Palavra central' : 'Definir como palavra central'}
        >
          <Crown size={16} />
        </button>
        <label htmlFor={`${fieldId}-label`} className="sr-only">Palavra</label>
        <input
          id={`${fieldId}-label`}
          className="min-w-0 flex-1 rounded-lg bg-transparent px-2 py-1.5 text-[15px] font-medium text-white placeholder:text-slate-600 hover:bg-white/[0.04] focus:bg-ink-950/60 focus:outline-none focus:ring-2 focus:ring-flame/30"
          value={label}
          placeholder="Palavra"
          onChange={(e) => setLabel(e.target.value)}
          onBlur={() => {
            const clean = tidyLabel(label);
            if (clean !== node.label) onChange({ label: clean });
          }}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        <span className="chip shrink-0" title="Conexões">
          <Link2 size={12} aria-hidden="true" /> {neighbors.length}
        </span>
        <button
          type="button"
          className="icon-btn h-8 w-8 shrink-0"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={`${fieldId}-details`}
          aria-label={expanded ? `Recolher detalhes de ${node.label}` : `Editar detalhes de ${node.label}`}
        >
          <ChevronDown size={17} className={`transition ${expanded ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {expanded && (
        <div id={`${fieldId}-details`} className="space-y-3 border-t border-white/[0.06] px-3 pb-3 pt-3">
          <div>
            <label className="label" htmlFor={`${fieldId}-alts`}>Respostas alternativas</label>
            <input
              id={`${fieldId}-alts`}
              className="field py-2 text-sm"
              value={alts}
              placeholder="Sinônimos separados por vírgula"
              onChange={(e) => setAlts(e.target.value)}
              onBlur={() => onChange({ alternatives: parseList(alts) })}
            />
          </div>
          <div>
            <label className="label" htmlFor={`${fieldId}-hint`}>Dica</label>
            <input
              id={`${fieldId}-hint`}
              className="field py-2 text-sm"
              value={hint}
              placeholder="Texto exibido quando o jogador pedir uma dica"
              onChange={(e) => setHint(e.target.value)}
              onBlur={() => onChange({ hint: hint.trim() || undefined })}
            />
          </div>
          <div>
            <span className="label">Conectada a</span>
            <div className="flex flex-wrap gap-1.5">
              {neighbors.length === 0 && <span className="text-xs text-slate-500">Nenhuma conexão ainda.</span>}
              {neighbors.map((id) => (
                <span key={id} className="chip gap-1 pr-1">
                  {labelOf(id)}
                  <button
                    type="button"
                    className="rounded-full p-0.5 hover:bg-white/10 hover:text-red-300"
                    onClick={() => onDisconnect(id)}
                    aria-label={`Remover conexão entre ${node.label} e ${labelOf(id)}`}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
              {candidates.length > 0 && (
                <select
                  className="rounded-full border border-dashed border-white/20 bg-transparent px-2 py-0.5 text-xs text-slate-300 focus:outline-none focus:ring-2 focus:ring-flame/30"
                  value=""
                  onChange={(e) => e.target.value && onConnect(e.target.value)}
                  aria-label={`Conectar ${node.label} a outra palavra`}
                >
                  <option value="">+ conectar a…</option>
                  {candidates.map((c) => (
                    <option key={c.id} value={c.id} className="bg-ink-900">
                      {c.label}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="font-mono text-[11px] text-slate-600">id: {node.id}</span>
            <button type="button" className="btn-ghost px-2 py-1 text-xs text-red-300 hover:text-red-200" onClick={onRemove}>
              <Trash2 size={14} /> Remover palavra
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
