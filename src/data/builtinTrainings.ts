import type { Training } from '../types';
import { leadershipTraining } from './leadershipTraining';

/** Treinamentos embutidos, sempre disponíveis (somente leitura). */
export const BUILTIN_TRAININGS: Training[] = [leadershipTraining];

export const DEMO_TRAINING_ID = leadershipTraining.id;
