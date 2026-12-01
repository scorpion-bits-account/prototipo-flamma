import type { ScoringConfig } from '../types';

export const DEFAULT_SCORING: ScoringConfig = {
  discoverPoints: 100,
  wrongAttemptPenalty: 10,
  hintPenalty: 25,
  completionBonus: 250,
};

/** Aplica uma variação de pontos sem permitir pontuação negativa. */
export function applyScoreDelta(score: number, delta: number): number {
  return Math.max(0, Math.round(score + delta));
}

export type ScoreEvent = 'discover' | 'wrong' | 'hint' | 'complete';

export function scoreDeltaFor(event: ScoreEvent, scoring: ScoringConfig): number {
  switch (event) {
    case 'discover':
      return scoring.discoverPoints;
    case 'wrong':
      return -Math.abs(scoring.wrongAttemptPenalty);
    case 'hint':
      return -Math.abs(scoring.hintPenalty);
    case 'complete':
      return scoring.completionBonus;
  }
}

/** Pontuação máxima teórica de um treinamento. */
export function maxScore(discoverableCount: number, scoring: ScoringConfig): number {
  return discoverableCount * scoring.discoverPoints + scoring.completionBonus;
}
