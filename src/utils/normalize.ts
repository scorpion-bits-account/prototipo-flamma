/**
 * Normaliza respostas para comparação tolerante:
 * ignora maiúsculas/minúsculas, acentos (inclui ç), espaços, hifens e pontuação.
 *
 * "Escuta-Ativa ", "escuta ativa" e "ESCUTA  ÁTIVA" → "escutaativa"
 */
export function normalizeAnswer(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/** Colapsa espaços repetidos e remove espaços nas bordas (para exibição/armazenamento). */
export function tidyLabel(input: string): string {
  return input.replace(/\s+/g, ' ').trim();
}

/** Converte um texto em um identificador legível (slug). */
export function slugify(input: string): string {
  const slug = input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'palavra';
}
