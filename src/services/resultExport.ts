import type { GameResult, Training } from '../types';
import { toCsv } from '../utils/csv';
import { formatDuration } from '../utils/format';

const outcomeLabel = { correct: 'Correta', wrong: 'Incorreta', locked: 'Bloqueada', repeated: 'Repetida' } as const;

/** CSV com resumo da partida e histórico de tentativas (separador `;`). */
export function resultToCsv(result: GameResult, training: Training | null): string {
  const label = (id?: string) => (id ? (training?.nodes.find((n) => n.id === id)?.label ?? id) : '');
  const rows: (string | number)[][] = [
    ['Resumo'],
    ['Treinamento', result.trainingTitle],
    ['Empresa', result.companyName],
    ['Modo', result.mode === 'evaluation' ? 'Avaliação' : 'Revisão'],
    ['Situação', result.status === 'completed' ? 'Concluído' : 'Tempo esgotado'],
    ['Pontuação', result.score],
    ['Tempo total', formatDuration(result.elapsedMs)],
    ['Palavras descobertas', `${result.discoveredCount}/${result.totalCount}`],
    ['Tentativas incorretas', result.wrongAttempts],
    ['Dicas utilizadas', result.hintsUsed],
    ['Início', result.startedAt],
    ['Fim', result.finishedAt],
    [],
    ['Tentativas'],
    ['#', 'Tempo', 'Resposta digitada', 'Resultado', 'Palavra'],
    ...result.attempts.map((a, i) => [i + 1, formatDuration(a.elapsedMs), a.text, outcomeLabel[a.outcome], label(a.nodeId)]),
  ];
  return toCsv(rows);
}
