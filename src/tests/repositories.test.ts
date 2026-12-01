import { describe, expect, it } from 'vitest';
import { LocalProgressRepository, LocalResultRepository, LocalTrainingRepository } from '../services/repositories';
import { MemoryStore } from '../services/storage';
import { createEmptyTraining } from '../engine/trainingFactory';
import { createGameState } from '../engine/game';
import { leadershipTraining } from '../data/leadershipTraining';
import { buildGameResult } from '../engine/result';

describe('repositórios locais', () => {
  it('lista o treinamento embutido e salva novos', async () => {
    const repo = new LocalTrainingRepository(new MemoryStore());
    expect((await repo.list()).map((t) => t.id)).toEqual([leadershipTraining.id]);
    const t = await repo.save(createEmptyTraining());
    expect((await repo.list()).map((x) => x.id)).toContain(t.id);
    expect((await repo.get(t.id))?.title).toBe('Novo treinamento');
    await repo.remove(t.id);
    expect(await repo.get(t.id)).toBeNull();
  });

  it('impede sobrescrever o treinamento de demonstração', async () => {
    const repo = new LocalTrainingRepository(new MemoryStore());
    await expect(repo.save(leadershipTraining)).rejects.toThrow('Duplique');
  });

  it('salva e recupera progresso por treinamento e modo', async () => {
    const repo = new LocalProgressRepository(new MemoryStore());
    const s = createGameState(leadershipTraining, 'review');
    await repo.save(s);
    expect((await repo.load(leadershipTraining.id, 'review'))?.id).toBe(s.id);
    expect(await repo.load(leadershipTraining.id, 'evaluation')).toBeNull();
    await repo.clear(leadershipTraining.id, 'review');
    expect(await repo.load(leadershipTraining.id, 'review')).toBeNull();
  });

  it('registra resultados', async () => {
    const repo = new LocalResultRepository(new MemoryStore());
    const r = buildGameResult(leadershipTraining, createGameState(leadershipTraining, 'evaluation'));
    await repo.add(r);
    expect((await repo.get(r.id))?.trainingTitle).toBe('Liderança de Alta Performance');
  });
});
