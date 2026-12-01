import type { GameMode, GameResult, GameState, Training } from '../types';
import { BUILTIN_TRAININGS } from '../data/builtinTrainings';
import { LocalStorageStore, type KeyValueStore } from './storage';

/* Interfaces — contrato que uma futura implementação Supabase deve cumprir. */

export interface TrainingRepository {
  list(): Promise<Training[]>;
  get(id: string): Promise<Training | null>;
  save(training: Training): Promise<Training>;
  remove(id: string): Promise<void>;
}

export interface ProgressRepository {
  load(trainingId: string, mode: GameMode): Promise<GameState | null>;
  save(state: GameState): Promise<void>;
  clear(trainingId: string, mode: GameMode): Promise<void>;
}

export interface ResultRepository {
  list(trainingId?: string): Promise<GameResult[]>;
  get(id: string): Promise<GameResult | null>;
  add(result: GameResult): Promise<void>;
}

/* Implementações locais */

export class LocalTrainingRepository implements TrainingRepository {
  constructor(private store: KeyValueStore) {}

  async list(): Promise<Training[]> {
    const keys = await this.store.keys('training:');
    const stored = (await Promise.all(keys.map((k) => this.store.get<Training>(k)))).filter(
      (t): t is Training => !!t,
    );
    stored.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return [...BUILTIN_TRAININGS, ...stored.filter((t) => !BUILTIN_TRAININGS.some((b) => b.id === t.id))];
  }

  async get(id: string): Promise<Training | null> {
    const builtin = BUILTIN_TRAININGS.find((t) => t.id === id);
    if (builtin) return builtin;
    return this.store.get<Training>(`training:${id}`);
  }

  async save(training: Training): Promise<Training> {
    if (BUILTIN_TRAININGS.some((t) => t.id === training.id)) {
      throw new Error('Treinamentos de demonstração não podem ser sobrescritos. Duplique-o para editar.');
    }
    const saved = { ...training, builtIn: false, updatedAt: new Date().toISOString() };
    await this.store.set(`training:${training.id}`, saved);
    return saved;
  }

  async remove(id: string): Promise<void> {
    await this.store.remove(`training:${id}`);
  }
}

export class LocalProgressRepository implements ProgressRepository {
  constructor(private store: KeyValueStore) {}
  private key(trainingId: string, mode: GameMode) {
    return `progress:${trainingId}:${mode}`;
  }
  load(trainingId: string, mode: GameMode) {
    return this.store.get<GameState>(this.key(trainingId, mode));
  }
  save(state: GameState) {
    return this.store.set(this.key(state.trainingId, state.mode), state);
  }
  clear(trainingId: string, mode: GameMode) {
    return this.store.remove(this.key(trainingId, mode));
  }
}

const MAX_RESULTS = 200;

export class LocalResultRepository implements ResultRepository {
  constructor(private store: KeyValueStore) {}
  async list(trainingId?: string): Promise<GameResult[]> {
    const all = (await this.store.get<GameResult[]>('results')) ?? [];
    return trainingId ? all.filter((r) => r.trainingId === trainingId) : all;
  }
  async get(id: string): Promise<GameResult | null> {
    return (await this.list()).find((r) => r.id === id) ?? null;
  }
  async add(result: GameResult): Promise<void> {
    const all = await this.list();
    await this.store.set('results', [result, ...all].slice(0, MAX_RESULTS));
  }
}

/** Ponto único de composição: troque aqui por implementações remotas no futuro. */
const store = new LocalStorageStore();
export const repositories = {
  trainings: new LocalTrainingRepository(store) as TrainingRepository,
  progress: new LocalProgressRepository(store) as ProgressRepository,
  results: new LocalResultRepository(store) as ResultRepository,
};
