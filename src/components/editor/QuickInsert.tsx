import { ListPlus } from 'lucide-react';
import { useState } from 'react';
import type { Training } from '../../types';

/** Inserção rápida de várias palavras (uma por linha), com conexão opcional. */
export function QuickInsert({ training, onInsert, defaultConnectTo }: { training: Training; onInsert: (text: string, connectTo?: string) => void; defaultConnectTo?: string }) {
  const [text, setText] = useState('');
  const [connectTo, setConnectTo] = useState<string>(defaultConnectTo ?? training.centralNodeId);
  const lines = text.split(/\r?\n/).filter((l) => l.trim()).length;
  return (
    <div className="space-y-3 rounded-xl border border-white/[0.07] bg-ink-950/40 p-3">
      <label htmlFor="quick-insert" className="label">Uma palavra por linha</label>
      <textarea
        id="quick-insert"
        className="field min-h-[120px] font-mono text-sm"
        placeholder={'Comunicação\nEmpatia | empático, empatizar | Colocar-se no lugar do outro\nFeedback'}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <p className="text-xs text-slate-500">
        Opcional: <span className="font-mono">Palavra | alternativa, alternativa | dica</span>
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-[10rem] flex-1">
          <label htmlFor="quick-connect" className="label">Conectar cada palavra a</label>
          <select id="quick-connect" className="field py-2 text-sm" value={connectTo} onChange={(e) => setConnectTo(e.target.value)}>
            <option value="">Não conectar</option>
            {training.nodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.label}
                {n.id === training.centralNodeId ? ' (central)' : ''}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          className="btn-primary"
          disabled={!lines}
          onClick={() => {
            onInsert(text, connectTo || undefined);
            setText('');
          }}
        >
          <ListPlus size={17} /> Adicionar {lines > 0 ? lines : ''}
        </button>
      </div>
    </div>
  );
}
