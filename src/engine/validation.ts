import type { Training } from '../types';
import { normalizeAnswer } from '../utils/normalize';
import { acceptedAnswers } from './graph';

export type IssueSeverity = 'error' | 'warning';

export interface ValidationIssue {
  severity: IssueSeverity;
  code:
    | 'missing-title'
    | 'missing-central'
    | 'too-few-words'
    | 'duplicate-node-id'
    | 'empty-label'
    | 'ambiguous-answer'
    | 'dangling-connection'
    | 'duplicate-connection'
    | 'self-connection'
    | 'unreachable-node'
    | 'prefix-answer'
    | 'isolated-central';
  message: string;
  nodeIds?: string[];
  connectionIds?: string[];
}

export interface ValidationReport {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

/**
 * Valida a estrutura de um treinamento antes de disponibilizá-lo para jogo.
 * Erros impedem o teste/jogo; avisos apenas orientam o instrutor.
 */
export function validateTraining(training: Training): ValidationReport {
  const issues: ValidationIssue[] = [];
  const err = (i: Omit<ValidationIssue, 'severity'>) => issues.push({ ...i, severity: 'error' });
  const warn = (i: Omit<ValidationIssue, 'severity'>) => issues.push({ ...i, severity: 'warning' });

  const labelOf = (id: string) => training.nodes.find((n) => n.id === id)?.label ?? id;

  if (!training.title.trim()) {
    err({ code: 'missing-title', message: 'Informe um título para o treinamento.' });
  }

  // Identificadores duplicados
  const idCount = new Map<string, number>();
  for (const n of training.nodes) idCount.set(n.id, (idCount.get(n.id) ?? 0) + 1);
  for (const [id, count] of idCount) {
    if (count > 1) {
      err({
        code: 'duplicate-node-id',
        message: `O identificador "${id}" está sendo usado por ${count} palavras. Cada palavra precisa de um identificador único.`,
        nodeIds: [id],
      });
    }
  }
  const nodeIds = new Set(idCount.keys());

  // Rótulos vazios
  for (const n of training.nodes) {
    if (!normalizeAnswer(n.label)) {
      err({ code: 'empty-label', message: 'Há uma palavra sem texto. Preencha ou remova-a.', nodeIds: [n.id] });
    }
  }

  // Palavra central
  if (!training.centralNodeId || !nodeIds.has(training.centralNodeId)) {
    err({ code: 'missing-central', message: 'Defina a palavra central do desafio.' });
  }
  if (training.nodes.length < 2) {
    err({ code: 'too-few-words', message: 'Adicione ao menos uma palavra além da palavra central.' });
  }

  // Respostas ambíguas (mesma resposta normalizada em palavras diferentes)
  const owners = new Map<string, Set<string>>();
  const original = new Map<string, string>();
  for (const n of training.nodes) {
    for (const a of acceptedAnswers(n)) {
      const key = normalizeAnswer(a);
      if (!key) continue;
      if (!owners.has(key)) owners.set(key, new Set());
      owners.get(key)?.add(n.id);
      if (!original.has(key)) original.set(key, a.trim());
    }
  }
  for (const [key, ids] of owners) {
    if (ids.size > 1) {
      const names = [...ids].map(labelOf).map((l) => `"${l}"`).join(', ');
      err({
        code: 'ambiguous-answer',
        message: `A resposta "${original.get(key)}" é aceita por mais de uma palavra (${names}). Ajuste as respostas alternativas para que cada resposta indique uma única palavra.`,
        nodeIds: [...ids],
      });
    }
  }

  // Respostas que são prefixo de outra: com aceitação automática, a menor seria aceita primeiro.
  const keys = [...owners.keys()];
  for (const a of keys) {
    for (const b of keys) {
      if (a !== b && b.startsWith(a)) {
        const ia = [...(owners.get(a) ?? [])][0];
        const ib = [...(owners.get(b) ?? [])][0];
        if (ia && ib && ia !== ib) {
          warn({
            code: 'prefix-answer',
            message: `"${original.get(a)}" é o início de "${original.get(b)}". Com a aceitação automática, a palavra mais curta será reconhecida primeiro quando ambas estiverem disponíveis.`,
            nodeIds: [ia, ib],
          });
        }
      }
    }
  }

  // Conexões
  const seenPairs = new Map<string, string>();
  for (const c of training.connections) {
    const missing = [c.source, c.target].filter((id) => !nodeIds.has(id));
    if (missing.length) {
      err({
        code: 'dangling-connection',
        message: `Há uma conexão com uma palavra inexistente (${missing.join(', ')}). Remova a conexão.`,
        connectionIds: [c.id],
      });
      continue;
    }
    if (c.source === c.target) {
      err({
        code: 'self-connection',
        message: `"${labelOf(c.source)}" está conectada a ela mesma. Remova essa conexão.`,
        connectionIds: [c.id],
        nodeIds: [c.source],
      });
      continue;
    }
    const key = c.source < c.target ? `${c.source}|${c.target}` : `${c.target}|${c.source}`;
    if (seenPairs.has(key)) {
      err({
        code: 'duplicate-connection',
        message: `A conexão entre "${labelOf(c.source)}" e "${labelOf(c.target)}" foi cadastrada mais de uma vez.`,
        connectionIds: [c.id, seenPairs.get(key) as string],
        nodeIds: [c.source, c.target],
      });
    } else {
      seenPairs.set(key, c.id);
    }
  }

  // Alcance a partir da palavra central
  if (training.centralNodeId && nodeIds.has(training.centralNodeId)) {
    const adjacency = new Map<string, Set<string>>();
    for (const id of nodeIds) adjacency.set(id, new Set());
    for (const c of training.connections) {
      if (nodeIds.has(c.source) && nodeIds.has(c.target) && c.source !== c.target) {
        adjacency.get(c.source)?.add(c.target);
        adjacency.get(c.target)?.add(c.source);
      }
    }
    const seen = new Set([training.centralNodeId]);
    const queue = [training.centralNodeId];
    while (queue.length) {
      const cur = queue.shift() as string;
      for (const nx of adjacency.get(cur) ?? []) {
        if (!seen.has(nx)) {
          seen.add(nx);
          queue.push(nx);
        }
      }
    }
    const unreachable = [...nodeIds].filter((id) => !seen.has(id));
    if ((adjacency.get(training.centralNodeId)?.size ?? 0) === 0 && training.nodes.length > 1) {
      err({
        code: 'isolated-central',
        message: `A palavra central "${labelOf(training.centralNodeId)}" não possui conexões. Conecte-a a pelo menos uma palavra.`,
        nodeIds: [training.centralNodeId],
      });
    } else if (unreachable.length) {
      const names = unreachable.map(labelOf).map((l) => `"${l}"`).join(', ');
      err({
        code: 'unreachable-node',
        message: `${unreachable.length === 1 ? 'A palavra' : 'As palavras'} ${names} não ${unreachable.length === 1 ? 'tem' : 'têm'} caminho até a palavra central e nunca poderão ser descobertas. Conecte-as à rede.`,
        nodeIds: unreachable,
      });
    }
  }

  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');
  return { valid: errors.length === 0, errors, warnings };
}
