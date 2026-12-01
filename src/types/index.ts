/**
 * Contratos de dados do Flamma Conecta.
 *
 * Estes tipos não dependem de React, D3 ou do navegador: são compartilhados entre
 * motor do jogo, persistência, editor e interface. Foram pensados para mapear
 * diretamente em tabelas/JSON de um backend futuro (ex.: Supabase).
 */

export const TRAINING_SCHEMA_VERSION = 1 as const;

/** Uma palavra da rede de conhecimento. Cadastrada uma única vez. */
export interface WordNode {
  id: string;
  /** Forma canônica exibida quando a palavra é revelada. */
  label: string;
  /** Sinônimos e grafias alternativas aceitas como resposta. */
  alternatives: string[];
  /** Dica opcional escrita pelo instrutor. */
  hint?: string;
}

/** Conexão não direcionada entre duas palavras. */
export interface WordConnection {
  id: string;
  source: string;
  target: string;
}

export interface ScoringConfig {
  /** Pontos por palavra descoberta (a palavra central não pontua). */
  discoverPoints: number;
  /** Pontos subtraídos por tentativa incorreta submetida manualmente. */
  wrongAttemptPenalty: number;
  /** Pontos subtraídos por dica utilizada. */
  hintPenalty: number;
  /** Bônus ao concluir toda a rede. */
  completionBonus: number;
}

export type GameMode = 'review' | 'evaluation';

/**
 * Preparação para o futuro modo Team Building (não implementado no protótipo).
 * Uma sessão reuniria equipes jogando o mesmo treinamento com ranking compartilhado.
 */
export interface TeamSessionConfig {
  sessionCode: string;
  teams: { id: string; name: string; color: string }[];
  rankingVisible: boolean;
}

export interface GameSettings {
  defaultMode: GameMode;
  /** Limite de tempo do modo avaliação, em segundos. `null` = sem limite. */
  evaluationTimeLimitSeconds: number | null;
  /** Dicas no modo avaliação (desativadas por padrão). */
  allowHintsInEvaluation: boolean;
  /** Aceitar a resposta automaticamente quando digitada corretamente. */
  autoAccept: boolean;
  scoring: ScoringConfig;
}

/** Identidade visual personalizável por cliente/treinamento. */
export interface ThemeConfig {
  /** Nome da empresa cliente exibido no jogo (opcional). */
  companyName: string;
  /** Cor de destaque (hex). Padrão: laranja "chama". */
  accentColor: string;
  /** URL de logotipo do cliente (futuro; não utilizado no protótipo). */
  logoUrl?: string;
}

export interface Training {
  id: string;
  schemaVersion: typeof TRAINING_SCHEMA_VERSION;
  title: string;
  description: string;
  centralNodeId: string;
  nodes: WordNode[];
  connections: WordConnection[];
  settings: GameSettings;
  theme: ThemeConfig;
  createdAt: string;
  updatedAt: string;
  /** Treinamentos embutidos (demonstração) não são apagados nem sobrescritos. */
  builtIn?: boolean;
}

export type GameStatus = 'playing' | 'completed' | 'timeout';

export type AttemptOutcome = 'correct' | 'wrong' | 'locked' | 'repeated';

export interface AttemptRecord {
  text: string;
  outcome: AttemptOutcome;
  nodeId?: string;
  /** Momento da tentativa, em ms desde o início da partida. */
  elapsedMs: number;
  /** Tentativa feita por digitação automática (sem Enter). */
  auto: boolean;
}

export interface DiscoveryRecord {
  nodeId: string;
  elapsedMs: number;
  answer: string;
}

export interface GameState {
  id: string;
  trainingId: string;
  /** `updatedAt` do treinamento ao iniciar; invalida progresso se o conteúdo mudar. */
  trainingVersion: string;
  mode: GameMode;
  status: GameStatus;
  /** Inclui a palavra central. */
  discoveredIds: string[];
  discoveries: DiscoveryRecord[];
  /** Quantidade de dicas pedidas por palavra. */
  hintLevels: Record<string, number>;
  hintsUsed: number;
  hintsEnabled: boolean;
  wrongAttempts: number;
  attempts: AttemptRecord[];
  score: number;
  elapsedMs: number;
  timeLimitMs: number | null;
  startedAt: string;
  finishedAt?: string;
}

export interface GameResult {
  id: string;
  trainingId: string;
  trainingTitle: string;
  companyName: string;
  mode: GameMode;
  status: Exclude<GameStatus, 'playing'>;
  score: number;
  elapsedMs: number;
  discoveredCount: number;
  /** Total de palavras descobríveis (exclui a central). */
  totalCount: number;
  wrongAttempts: number;
  hintsUsed: number;
  discoveries: DiscoveryRecord[];
  attempts: AttemptRecord[];
  startedAt: string;
  finishedAt: string;
}

/** Visibilidade de uma palavra durante a partida. */
export type NodeVisibility = 'central' | 'discovered' | 'available' | 'hidden';
