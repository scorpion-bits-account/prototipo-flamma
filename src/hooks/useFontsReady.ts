import { useEffect, useState } from 'react';
import { clearMeasureCache } from '../components/graph/measure';

/** Sinaliza quando as fontes web carregaram (para medir rótulos com precisão). */
export function useFontsReady(): boolean {
  const [ready, setReady] = useState(() => typeof document === 'undefined' || !('fonts' in document) || document.fonts.status === 'loaded');
  useEffect(() => {
    if (ready || !('fonts' in document)) return;
    let alive = true;
    document.fonts.ready.then(() => {
      if (!alive) return;
      clearMeasureCache();
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [ready]);
  return ready;
}
