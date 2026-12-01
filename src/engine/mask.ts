/** Caractere usado para letras ocultas. */
export const HIDDEN_CHAR = '·';

function isLetterOrDigit(ch: string): boolean {
  return /[\p{L}\p{N}]/u.test(ch);
}

/**
 * Máscara de uma palavra oculta: mostra a primeira e a última letra, preserva
 * espaços e hifens e substitui as demais letras por `·`.
 * `revealed` letras adicionais (a partir do início) podem ser abertas por dicas.
 *
 * maskWord("Comunicação") → "C·········O"
 * maskWord("Escuta ativa") → "E····· ····A"
 */
export function maskWord(label: string, revealed = 0): string {
  const chars = [...label.trim()];
  const letterPositions = chars.map((c, i) => (isLetterOrDigit(c) ? i : -1)).filter((i) => i >= 0);
  const visible = new Set<number>();
  const first = letterPositions[0];
  const last = letterPositions[letterPositions.length - 1];
  if (first !== undefined) visible.add(first);
  if (last !== undefined) visible.add(last);
  // Nunca revela todas as letras via dica: ao menos uma permanece oculta.
  const maxExtra = Math.max(0, letterPositions.length - 3);
  const extra = Math.min(Math.max(0, revealed), maxExtra);
  for (let k = 1; k <= extra; k += 1) {
    const pos = letterPositions[k];
    if (pos !== undefined) visible.add(pos);
  }
  return chars
    .map((c, i) => {
      if (!isLetterOrDigit(c)) return c;
      return visible.has(i) ? c.toUpperCase() : HIDDEN_CHAR;
    })
    .join('');
}

/** Quantidade de letras (desconsidera espaços e hifens). */
export function letterCount(label: string): number {
  return [...label].filter(isLetterOrDigit).length;
}

/** Descrição textual acessível de uma palavra oculta. */
export function describeMasked(label: string): string {
  const letters = [...label].filter(isLetterOrDigit);
  const first = letters[0]?.toUpperCase() ?? '';
  const last = letters[letters.length - 1]?.toUpperCase() ?? '';
  const words = label.trim().split(/\s+/).length;
  const wordsInfo = words > 1 ? `, ${words} palavras` : '';
  return `Palavra oculta com ${letters.length} letras${wordsInfo}, começa com ${first} e termina com ${last}`;
}
