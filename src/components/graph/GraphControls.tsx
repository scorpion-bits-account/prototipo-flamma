import { Crosshair, Maximize2, Minus, Plus } from 'lucide-react';
import type { RefObject } from 'react';
import type { ForceGraphHandle } from './types';

/** Controles de câmera: zoom, centralizar e ajustar à tela. */
export function GraphControls({ graphRef, className = '' }: { graphRef: RefObject<ForceGraphHandle>; className?: string }) {
  const btn = 'icon-btn h-10 w-10 rounded-none';
  // No celular o zoom é feito com pinça; os botões +/− ficam ocultos para liberar espaço.
  const zoomBtn = `${btn} hidden sm:inline-flex`;
  return (
    <div
      className={`flex flex-col overflow-hidden rounded-xl border border-white/10 bg-ink-850/90 shadow-panel backdrop-blur ${className}`}
      role="toolbar"
      aria-label="Controles da visualização"
      aria-orientation="vertical"
    >
      <button type="button" className={zoomBtn} onClick={() => graphRef.current?.zoomIn()} aria-label="Aproximar" title="Aproximar">
        <Plus size={18} />
      </button>
      <button type="button" className={zoomBtn} onClick={() => graphRef.current?.zoomOut()} aria-label="Afastar" title="Afastar">
        <Minus size={18} />
      </button>
      <button type="button" className={btn} onClick={() => graphRef.current?.center()} aria-label="Centralizar na palavra central" title="Centralizar">
        <Crosshair size={18} />
      </button>
      <button type="button" className={btn} onClick={() => graphRef.current?.fit()} aria-label="Ajustar para mostrar toda a rede" title="Mostrar toda a rede">
        <Maximize2 size={17} />
      </button>
    </div>
  );
}
