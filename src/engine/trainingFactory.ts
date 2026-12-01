import type { GameSettings, ThemeConfig, Training, WordConnection, WordNode } from '../types';
import { TRAINING_SCHEMA_VERSION } from '../types';
import { connectionKey, randomId, uniqueSlugId } from '../utils/id';
import { tidyLabel } from '../utils/normalize';
import { DEFAULT_SCORING } from './scoring';

export const DEFAULT_ACCENT = '#f0782f';

export function defaultSettings(): GameSettings {
  return {
    defaultMode: 'review',
    evaluationTimeLimitSeconds: 600,
    allowHintsInEvaluation: false,
    autoAccept: true,
    scoring: { ...DEFAULT_SCORING },
  };
}

export function defaultTheme(): ThemeConfig {
  return { companyName: '', accentColor: DEFAULT_ACCENT };
}

/** Novo treinamento com uma palavra central pronta para edição. */
export function createEmptyTraining(now = new Date()): Training {
  const central: WordNode = { id: 'central', label: 'Tema central', alternatives: [] };
  const iso = now.toISOString();
  return {
    id: randomId('trn'),
    schemaVersion: TRAINING_SCHEMA_VERSION,
    title: 'Novo treinamento',
    description: '',
    centralNodeId: central.id,
    nodes: [central],
    connections: [],
    settings: defaultSettings(),
    theme: defaultTheme(),
    createdAt: iso,
    updatedAt: iso,
  };
}

export function duplicateTraining(source: Training, now = new Date()): Training {
  const iso = now.toISOString();
  const copy: Training = structuredCloneSafe(source);
  return {
    ...copy,
    id: randomId('trn'),
    title: `${source.title} (cópia)`,
    builtIn: false,
    createdAt: iso,
    updatedAt: iso,
  };
}

function structuredCloneSafe<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/* ------------------------------------------------------------------ */
/* Edição (funções puras usadas pelo editor)                           */
/* ------------------------------------------------------------------ */

export function addWord(training: Training, label: string, extra: Partial<WordNode> = {}): { training: Training; node: WordNode } {
  const clean = tidyLabel(label);
  const node: WordNode = {
    id: uniqueSlugId(clean, training.nodes.map((n) => n.id)),
    label: clean,
    alternatives: extra.alternatives ?? [],
    hint: extra.hint,
  };
  return { training: { ...training, nodes: [...training.nodes, node] }, node };
}

export function updateWord(training: Training, nodeId: string, patch: Partial<Omit<WordNode, 'id'>>): Training {
  return {
    ...training,
    nodes: training.nodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)),
  };
}

export function removeWord(training: Training, nodeId: string): Training {
  const nodes = training.nodes.filter((n) => n.id !== nodeId);
  const centralNodeId =
    training.centralNodeId === nodeId ? (nodes[0]?.id ?? '') : training.centralNodeId;
  return {
    ...training,
    nodes,
    centralNodeId,
    connections: training.connections.filter((c) => c.source !== nodeId && c.target !== nodeId),
  };
}

export function hasConnection(training: Training, a: string, b: string): boolean {
  const key = connectionKey(a, b);
  return training.connections.some((c) => connectionKey(c.source, c.target) === key);
}

export function addConnection(training: Training, a: string, b: string): Training {
  if (a === b || hasConnection(training, a, b)) return training;
  const connection: WordConnection = { id: connectionKey(a, b), source: a, target: b };
  return { ...training, connections: [...training.connections, connection] };
}

export function removeConnection(training: Training, a: string, b: string): Training {
  const key = connectionKey(a, b);
  return {
    ...training,
    connections: training.connections.filter((c) => connectionKey(c.source, c.target) !== key),
  };
}

export function toggleConnection(training: Training, a: string, b: string): Training {
  return hasConnection(training, a, b) ? removeConnection(training, a, b) : addConnection(training, a, b);
}

/**
 * Inserção rápida: uma palavra por linha.
 * Formato opcional: `Palavra | alternativa 1, alternativa 2 | dica`.
 * Palavras já existentes (mesmo texto) são reaproveitadas.
 * Se `connectTo` for informado, cada palavra é conectada a ela.
 */
export function quickInsert(
  training: Training,
  text: string,
  connectTo?: string,
): { training: Training; added: WordNode[]; skipped: string[] } {
  let next = training;
  const added: WordNode[] = [];
  const skipped: string[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const [labelPart = '', altPart = '', hintPart = ''] = rawLine.split('|');
    const label = tidyLabel(labelPart);
    if (!label) continue;
    const existing = next.nodes.find((n) => n.label.toLowerCase() === label.toLowerCase());
    let nodeId: string;
    if (existing) {
      skipped.push(label);
      nodeId = existing.id;
    } else {
      const alternatives = altPart
        .split(',')
        .map(tidyLabel)
        .filter(Boolean);
      const hint = tidyLabel(hintPart) || undefined;
      const res = addWord(next, label, { alternatives, hint });
      next = res.training;
      added.push(res.node);
      nodeId = res.node.id;
    }
    if (connectTo && connectTo !== nodeId && next.nodes.some((n) => n.id === connectTo)) {
      next = addConnection(next, connectTo, nodeId);
    }
  }
  return { training: next, added, skipped };
}

/* ------------------------------------------------------------------ */
/* Importação / exportação                                             */
/* ------------------------------------------------------------------ */

export const EXPORT_FORMAT = 'flamma-conecta/training';

export interface TrainingExport {
  format: typeof EXPORT_FORMAT;
  version: number;
  exportedAt: string;
  training: Training;
}

export function exportTraining(training: Training): string {
  const { builtIn: _builtIn, ...rest } = training;
  const payload: TrainingExport = {
    format: EXPORT_FORMAT,
    version: TRAINING_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    training: rest,
  };
  return JSON.stringify(payload, null, 2);
}

export class ImportError extends Error {}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Lê um JSON exportado (ou um objeto Training puro), completando campos ausentes. */
export function parseTrainingJson(text: string): Training {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ImportError('O arquivo não é um JSON válido.');
  }
  const raw = isObj(data) && isObj(data.training) ? data.training : data;
  if (!isObj(raw)) throw new ImportError('O arquivo não contém um treinamento.');
  if (!Array.isArray(raw.nodes)) throw new ImportError('O treinamento não possui a lista de palavras ("nodes").');

  const nodes: WordNode[] = raw.nodes.map((n, i) => {
    if (!isObj(n) || typeof n.label !== 'string') {
      throw new ImportError(`A palavra na posição ${i + 1} está incompleta (falta "label").`);
    }
    return {
      id: typeof n.id === 'string' && n.id ? n.id : `palavra-${i + 1}`,
      label: tidyLabel(n.label),
      alternatives: Array.isArray(n.alternatives) ? n.alternatives.filter((a): a is string => typeof a === 'string') : [],
      hint: typeof n.hint === 'string' && n.hint.trim() ? n.hint : undefined,
    };
  });
  const connections: WordConnection[] = (Array.isArray(raw.connections) ? raw.connections : []).map((c, i) => {
    if (!isObj(c) || typeof c.source !== 'string' || typeof c.target !== 'string') {
      throw new ImportError(`A conexão na posição ${i + 1} está incompleta (faltam "source"/"target").`);
    }
    return { id: typeof c.id === 'string' && c.id ? c.id : connectionKey(c.source, c.target), source: c.source, target: c.target };
  });

  const base = createEmptyTraining();
  const settings = isObj(raw.settings) ? raw.settings : {};
  const scoring = isObj(settings.scoring) ? settings.scoring : {};
  const theme = isObj(raw.theme) ? raw.theme : {};
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

  return {
    ...base,
    id: typeof raw.id === 'string' && raw.id ? raw.id : base.id,
    title: typeof raw.title === 'string' ? raw.title : base.title,
    description: typeof raw.description === 'string' ? raw.description : '',
    centralNodeId: typeof raw.centralNodeId === 'string' ? raw.centralNodeId : (nodes[0]?.id ?? ''),
    nodes,
    connections,
    settings: {
      defaultMode: settings.defaultMode === 'evaluation' ? 'evaluation' : 'review',
      evaluationTimeLimitSeconds:
        settings.evaluationTimeLimitSeconds === null
          ? null
          : num(settings.evaluationTimeLimitSeconds, base.settings.evaluationTimeLimitSeconds ?? 600),
      allowHintsInEvaluation: settings.allowHintsInEvaluation === true,
      autoAccept: settings.autoAccept !== false,
      scoring: {
        discoverPoints: num(scoring.discoverPoints, DEFAULT_SCORING.discoverPoints),
        wrongAttemptPenalty: num(scoring.wrongAttemptPenalty, DEFAULT_SCORING.wrongAttemptPenalty),
        hintPenalty: num(scoring.hintPenalty, DEFAULT_SCORING.hintPenalty),
        completionBonus: num(scoring.completionBonus, DEFAULT_SCORING.completionBonus),
      },
    },
    theme: {
      companyName: typeof theme.companyName === 'string' ? theme.companyName : '',
      accentColor: typeof theme.accentColor === 'string' ? theme.accentColor : DEFAULT_ACCENT,
    },
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : base.createdAt,
    updatedAt: new Date().toISOString(),
  };
}

/* ------------------------------------------------------------------ */
/* Construção declarativa (usada pelos dados de demonstração)          */
/* ------------------------------------------------------------------ */

export interface TrainingSpec {
  id: string;
  title: string;
  description: string;
  companyName?: string;
  central: string;
  words: { label: string; alternatives?: string[]; hint?: string }[];
  /** Pares de rótulos conectados. */
  links: [string, string][];
}

export function buildTrainingFromSpec(spec: TrainingSpec): Training {
  const iso = '2026-01-01T00:00:00.000Z';
  let training: Training = {
    id: spec.id,
    schemaVersion: TRAINING_SCHEMA_VERSION,
    title: spec.title,
    description: spec.description,
    centralNodeId: '',
    nodes: [],
    connections: [],
    settings: defaultSettings(),
    theme: { ...defaultTheme(), companyName: spec.companyName ?? '' },
    createdAt: iso,
    updatedAt: iso,
    builtIn: true,
  };
  const idByLabel = new Map<string, string>();
  for (const w of [{ label: spec.central }, ...spec.words]) {
    const res = addWord(training, w.label, w);
    training = res.training;
    idByLabel.set(w.label, res.node.id);
  }
  training.centralNodeId = idByLabel.get(spec.central) ?? '';
  for (const [a, b] of spec.links) {
    const ia = idByLabel.get(a);
    const ib = idByLabel.get(b);
    if (!ia || !ib) throw new Error(`Conexão com palavra não cadastrada: ${a} — ${b}`);
    training = addConnection(training, ia, ib);
  }
  return training;
}
