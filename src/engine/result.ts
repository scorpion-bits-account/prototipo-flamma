import type { GameResult, GameState, Training } from '../types';
import { randomId } from '../utils/id';
import { discoverableCount, discoveredCount } from './game';

export function buildGameResult(training: Training, state: GameState): GameResult {
  return {
    id: randomId('result'),
    trainingId: training.id,
    trainingTitle: training.title,
    companyName: training.theme.companyName,
    mode: state.mode,
    status: state.status === 'playing' ? 'timeout' : state.status,
    score: state.score,
    elapsedMs: state.elapsedMs,
    discoveredCount: discoveredCount(training, state),
    totalCount: discoverableCount(training),
    wrongAttempts: state.wrongAttempts,
    hintsUsed: state.hintsUsed,
    discoveries: state.discoveries,
    attempts: state.attempts,
    startedAt: state.startedAt,
    finishedAt: state.finishedAt ?? new Date().toISOString(),
  };
}
