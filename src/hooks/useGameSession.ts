/**
 * Ponte entre o motor do jogo (puro) e a interface React.
 * Mantém o estado da partida, o cronômetro, os efeitos visuais de descoberta,
 * o feedback ao jogador e a persistência (progresso e resultados).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameMode, GameResult, GameState, Training } from '../types';
import {
  createGameState,
  requestHint,
  submitAnswer,
  tick,
  type HintResult,
  type SubmitResult,
} from '../engine/game';
import { buildGameResult } from '../engine/result';
import { getGraphIndex } from '../engine/graph';
import { repositories } from '../services/repositories';
import type { GraphBurst } from '../components/graph/types';

export type FeedbackKind = 'success' | 'error' | 'info' | 'hint' | 'unlock';
export interface Feedback {
  id: number;
  kind: FeedbackKind;
  message: string;
  detail?: string;
}

const RECENT_MS = 4200;

export function useGameSession(training: Training | null, mode: GameMode) {
  const [state, setState] = useState<GameState | null>(null);
  const stateRef = useRef<GameState | null>(null);
  const [savedProgress, setSavedProgress] = useState<GameState | null>(null);
  const [progressChecked, setProgressChecked] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [bursts, setBursts] = useState<GraphBurst[]>([]);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [result, setResult] = useState<GameResult | null>(null);
  const feedbackId = useRef(1);
  const lastSaveRef = useRef(0);

  const commit = useCallback((next: GameState, persist: boolean) => {
    stateRef.current = next;
    setState(next);
    if (persist) {
      lastSaveRef.current = Date.now();
      void repositories.progress.save(next);
    }
  }, []);

  const say = useCallback((kind: FeedbackKind, message: string, detail?: string) => {
    setFeedback({ id: feedbackId.current++, kind, message, detail });
  }, []);

  /* Progresso salvo */
  useEffect(() => {
    if (!training) return;
    let alive = true;
    setProgressChecked(false);
    repositories.progress.load(training.id, mode).then((saved) => {
      if (!alive) return;
      const valid = saved && saved.status === 'playing' && saved.trainingVersion === training.updatedAt;
      setSavedProgress(valid ? saved : null);
      setProgressChecked(true);
    });
    return () => {
      alive = false;
    };
  }, [training, mode]);

  const start = useCallback(
    (resume: boolean) => {
      if (!training) return;
      const next = resume && savedProgress ? savedProgress : createGameState(training, mode);
      setBursts([]);
      setRecentIds([]);
      setResult(null);
      setFeedback(null);
      commit(next, true);
    },
    [training, mode, savedProgress, commit],
  );

  const finish = useCallback(
    (final: GameState) => {
      if (!training) return;
      const r = buildGameResult(training, final);
      setResult(r);
      void repositories.results.add(r);
      void repositories.progress.clear(training.id, final.mode);
      setSavedProgress(null);
    },
    [training],
  );

  /* Cronômetro */
  const playing = state?.status === 'playing';
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const current = stateRef.current;
      if (!current || current.status !== 'playing') return;
      const now = performance.now();
      const delta = now - last;
      last = now;
      const next = tick(current, delta);
      const persist = next.status !== 'playing' || Date.now() - lastSaveRef.current > 5000;
      commit(next, persist);
      if (next.status === 'timeout') {
        say('info', 'Tempo esgotado!', 'Confira seus resultados.');
        finish(next);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [playing, commit, finish, say]);

  /* Salva o tempo ao sair da página */
  useEffect(() => {
    const save = () => {
      if (stateRef.current?.status === 'playing') void repositories.progress.save(stateRef.current);
    };
    window.addEventListener('pagehide', save);
    return () => {
      window.removeEventListener('pagehide', save);
      save();
    };
  }, []);

  const celebrate = useCallback((nodeId: string) => {
    const key = Date.now() + Math.floor(Math.random() * 1000);
    setBursts((b) => [...b.filter((x) => x.nodeId !== nodeId), { nodeId, key }]);
    setRecentIds((r) => [...r.filter((x) => x !== nodeId), nodeId]);
    window.setTimeout(() => {
      setBursts((b) => b.filter((x) => x.key !== key));
    }, 1800);
    window.setTimeout(() => {
      setRecentIds((r) => r.filter((x) => x !== nodeId));
    }, RECENT_MS);
  }, []);

  const answer = useCallback(
    (text: string, source: 'auto' | 'manual'): SubmitResult | null => {
      const current = stateRef.current;
      if (!training || !current || current.status !== 'playing') return null;
      const res = submitAnswer(training, current, text, { source });
      const { nodeById } = getGraphIndex(training);
      const label = (id: string) => nodeById.get(id)?.label ?? '';
      const ev = res.evaluation;

      if (ev.kind === 'correct') {
        commit(res.state, true);
        celebrate(ev.nodeId);
        const unlocked = res.unlockedIds.length;
        say(
          'success',
          `${label(ev.nodeId)}! +${res.scoreDelta} pontos`,
          res.completed
            ? 'Rede completa!'
            : unlocked
              ? `${unlocked} ${unlocked === 1 ? 'nova palavra desbloqueada' : 'novas palavras desbloqueadas'}`
              : 'Conexão descoberta',
        );
        if (res.completed) finish(res.state);
      } else if (ev.kind === 'locked' && source === 'manual') {
        commit(res.state, true);
        say('info', 'Essa palavra faz parte da rede, mas ainda está bloqueada.', 'Ela poderá ser descoberta quando uma palavra conectada a ela for revelada.');
      } else if (ev.kind === 'repeated' && source === 'manual') {
        commit(res.state, true);
        say('info', `"${label(ev.nodeId)}" já foi descoberta.`);
      } else if (ev.kind === 'wrong' && source === 'manual') {
        commit(res.state, true);
        const penalty = training.settings.scoring.wrongAttemptPenalty;
        say('error', 'Não faz parte desta rede.', penalty ? `−${penalty} pontos · tente outra palavra` : 'Tente outra palavra');
      }
      return res;
    },
    [training, commit, celebrate, say, finish],
  );

  const hint = useCallback(
    (nodeId?: string): HintResult | null => {
      const current = stateRef.current;
      if (!training || !current) return null;
      const res = requestHint(training, current, nodeId ?? undefined);
      if (res.ok) {
        commit(res.state, true);
        say('hint', res.text, `Dica para ${res.masked} · −${training.settings.scoring.hintPenalty} pontos`);
      } else {
        const messages = {
          disabled: 'As dicas estão desativadas neste modo.',
          finished: 'A partida já terminou.',
          unavailable: 'Selecione uma palavra disponível para receber uma dica.',
          exhausted: 'Não há mais dicas para esta palavra.',
        } as const;
        say('info', messages[res.reason]);
      }
      return res;
    },
    [training, commit, say],
  );

  /** Descarta a partida atual (e o progresso salvo) para recomeçar. */
  const dismissFeedback = useCallback(() => setFeedback(null), []);

  const abandon = useCallback(() => {
    const current = stateRef.current;
    stateRef.current = null;
    setState(null);
    setSavedProgress(null);
    setBursts([]);
    setRecentIds([]);
    setFeedback(null);
    if (current) void repositories.progress.clear(current.trainingId, current.mode);
  }, []);

  return {
    state,
    savedProgress,
    progressChecked,
    feedback,
    bursts,
    recentIds,
    result,
    start,
    answer,
    hint,
    abandon,
    dismissFeedback,
  };
}
