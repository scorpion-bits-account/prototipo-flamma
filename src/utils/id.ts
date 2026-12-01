import { slugify } from './normalize';

/** Identificador aleatório curto (não criptográfico — suficiente para o protótipo). */
export function randomId(prefix = ''): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return prefix ? `${prefix}_${rand}` : rand;
}

/** Gera um id derivado do texto que não colida com os ids existentes. */
export function uniqueSlugId(label: string, existing: Iterable<string>): string {
  const taken = new Set(existing);
  const base = slugify(label);
  if (!taken.has(base)) return base;
  let i = 2;
  while (taken.has(`${base}-${i}`)) i += 1;
  return `${base}-${i}`;
}

/** Id canônico de uma conexão não direcionada (independe da ordem). */
export function connectionKey(a: string, b: string): string {
  return a < b ? `${a}__${b}` : `${b}__${a}`;
}
