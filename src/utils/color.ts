/** Converte "#rrggbb" em "r g b" (formato usado pelas variáveis CSS do Tailwind). */
export function hexToRgbTriplet(hex: string): string | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m || !m[1]) return null;
  const n = parseInt(m[1], 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

export function isHexColor(value: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(value.trim());
}

function parseHex(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m || !m[1]) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(c: [number, number, number], target: number, amount: number): string {
  return c.map((v) => Math.round(v + (target - v) * amount)).join(' ');
}

/** Variáveis CSS derivadas da cor de destaque de um cliente. */
export function accentVariables(hex: string): Record<string, string> {
  const c = parseHex(hex);
  if (!c) return {};
  return {
    '--accent': c.join(' '),
    '--accent-soft': mix(c, 255, 0.38),
    '--accent-deep': mix(c, 0, 0.32),
  };
}
