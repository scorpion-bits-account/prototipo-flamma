let ctx: CanvasRenderingContext2D | null = null;
const cache = new Map<string, number>();

/** Mede a largura de um texto com a fonte informada (com cache). */
export function measureText(text: string, font: string, letterSpacing = 0): number {
  const key = `${font}|${letterSpacing}|${text}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  if (!ctx && typeof document !== 'undefined') {
    ctx = document.createElement('canvas').getContext('2d');
  }
  let width: number;
  if (ctx) {
    ctx.font = font;
    width = ctx.measureText(text).width + letterSpacing * [...text].length;
  } else {
    width = [...text].length * 9;
  }
  cache.set(key, width);
  return width;
}

export function clearMeasureCache(): void {
  cache.clear();
}
