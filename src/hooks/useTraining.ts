import { useCallback, useEffect, useState } from 'react';
import type { Training } from '../types';
import { repositories } from '../services/repositories';

export function useTraining(id: string | undefined) {
  const [training, setTraining] = useState<Training | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    (id ? repositories.trainings.get(id) : Promise.resolve(null)).then((t) => {
      if (!alive) return;
      setTraining(t);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [id]);
  return { training, loading };
}

export function useTrainingList() {
  const [trainings, setTrainings] = useState<Training[]>([]);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    setTrainings(await repositories.trainings.list());
    setLoading(false);
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { trainings, loading, reload };
}
