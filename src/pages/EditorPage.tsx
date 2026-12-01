import {
  Copy,
  Download,
  FileUp,
  Link2,
  ListPlus,
  MousePointerClick,
  Play,
  Plus,
  Save,
  Settings2,
  Type,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom';
import type { Training } from '../types';
import { repositories } from '../services/repositories';
import {
  addConnection,
  addWord,
  createEmptyTraining,
  duplicateTraining,
  exportTraining,
  hasConnection,
  ImportError,
  parseTrainingJson,
  quickInsert,
  removeConnection,
  removeWord,
  toggleConnection,
  updateWord,
} from '../engine/trainingFactory';
import { validateTraining } from '../engine/validation';
import { ForceGraph } from '../components/graph/ForceGraph';
import { GraphControls } from '../components/graph/GraphControls';
import { buildFullGraph } from '../components/graph/adapters';
import type { ForceGraphHandle } from '../components/graph/types';
import { WordRow } from '../components/editor/WordRow';
import { QuickInsert } from '../components/editor/QuickInsert';
import { SettingsPanel } from '../components/editor/SettingsPanel';
import { ValidationPanel } from '../components/editor/ValidationPanel';
import { BrandLink } from '../components/layout/Brand';
import { ThemeScope } from '../components/layout/ThemeScope';
import { Dialog } from '../components/ui/Dialog';
import { useToast } from '../components/ui/Toasts';
import { downloadText } from '../utils/csv';
import { slugify } from '../utils/normalize';
import { randomId } from '../utils/id';

type Tab = 'words' | 'connections' | 'settings';

export function EditorPage() {
  const { trainingId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [draft, setDraft] = useState<Training | null>(null);
  const [savedJson, setSavedJson] = useState<string>('');
  const [isNew, setIsNew] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('words');
  const [newWord, setNewWord] = useState('');
  const [showQuick, setShowQuick] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [connA, setConnA] = useState('');
  const [connB, setConnB] = useState('');
  const [errorsOpen, setErrorsOpen] = useState(false);
  const graphRef = useRef<ForceGraphHandle>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  /* Carregamento */
  useEffect(() => {
    let alive = true;
    (async () => {
      if (!trainingId || trainingId === 'novo') {
        const t = createEmptyTraining();
        if (!alive) return;
        setDraft(t);
        setSavedJson('');
        setIsNew(true);
        setExpandedId(t.centralNodeId);
        return;
      }
      const t = await repositories.trainings.get(trainingId);
      if (!alive) return;
      if (!t) {
        setDraft(null);
        setNotice('Treinamento não encontrado neste navegador.');
        return;
      }
      if (t.builtIn) {
        // Demonstração é somente leitura: edita uma cópia.
        setDraft(duplicateTraining(t));
        setSavedJson('');
        setIsNew(true);
        setNotice('O treinamento de demonstração é somente leitura. Você está editando uma cópia — salve para mantê-la.');
        return;
      }
      setDraft(t);
      setSavedJson(JSON.stringify(t));
      setIsNew(false);
    })();
    return () => {
      alive = false;
    };
  }, [trainingId]);

  const dirty = !!draft && JSON.stringify(draft) !== savedJson;
  const report = useMemo(() => (draft ? validateTraining(draft) : null), [draft]);
  const errorNodeIds = useMemo(() => new Set(report?.errors.flatMap((e) => e.nodeIds ?? []) ?? []), [report]);
  const graph = useMemo(() => (draft ? buildFullGraph(draft) : { nodes: [], links: [] }), [draft]);

  /* Aviso de alterações não salvas */
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);
  const allowNavRef = useRef(false);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && !allowNavRef.current && currentLocation.pathname !== nextLocation.pathname);

  const update = useCallback((fn: (t: Training) => Training) => setDraft((d) => (d ? fn(d) : d)), []);

  /* Ações */
  const save = async ({ redirect = true } = {}): Promise<Training | null> => {
    if (!draft) return null;
    try {
      const saved = await repositories.trainings.save(draft);
      setDraft(saved);
      setSavedJson(JSON.stringify(saved));
      setNotice(null);
      if (isNew) {
        setIsNew(false);
      }
      if (isNew && redirect) {
        allowNavRef.current = true;
        navigate(`/editor/${saved.id}`, { replace: true });
        allowNavRef.current = false;
      }
      toast('Treinamento salvo neste navegador.', 'success');
      return saved;
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Não foi possível salvar.', 'error');
      return null;
    }
  };

  const test = async () => {
    if (!report?.valid) {
      setErrorsOpen(true);
      return;
    }
    const saved = await save({ redirect: false });
    if (saved) {
      allowNavRef.current = true;
      navigate(`/jogar/${saved.id}?modo=revisao&autostart=1`);
    }
  };

  const duplicate = async () => {
    if (!draft) return;
    const copy = await repositories.trainings.save(duplicateTraining(draft));
    toast(`Cópia criada: "${copy.title}".`, 'success');
    allowNavRef.current = true;
    navigate(`/editor/${copy.id}`);
    allowNavRef.current = false;
  };

  const importJson = async (file: File) => {
    try {
      const parsed = parseTrainingJson(await file.text());
      // Importa como um novo treinamento para não sobrescrever o atual.
      setDraft({ ...parsed, id: randomId('trn'), builtIn: false });
      setSavedJson('');
      setIsNew(true);
      setExpandedId(null);
      setPendingId(null);
      toast(`"${parsed.title}" importado. Revise e salve.`, 'success');
    } catch (e) {
      toast(e instanceof ImportError ? e.message : 'Arquivo inválido.', 'error');
    }
  };

  const addSingleWord = () => {
    const label = newWord.trim();
    if (!label || !draft) return;
    if (draft.nodes.some((n) => n.label.toLowerCase() === label.toLowerCase())) {
      toast(`"${label}" já está cadastrada.`, 'info');
      return;
    }
    const res = addWord(draft, label);
    let next = res.training;
    // Facilita a montagem: conecta à palavra selecionada no grafo (ou à central).
    const anchor = pendingId ?? draft.centralNodeId;
    if (anchor) next = addConnection(next, anchor, res.node.id);
    setDraft(next);
    setNewWord('');
  };

  const onGraphSelect = (id: string | null) => {
    if (!draft) return;
    if (!id) {
      setPendingId(null);
      return;
    }
    if (pendingId && pendingId !== id) {
      const label = (x: string) => draft.nodes.find((n) => n.id === x)?.label ?? x;
      const existed = hasConnection(draft, pendingId, id);
      setDraft(toggleConnection(draft, pendingId, id));
      toast(`${existed ? 'Conexão removida' : 'Conexão criada'}: ${label(pendingId)} — ${label(id)}`, existed ? 'info' : 'success');
      setPendingId(null);
      return;
    }
    setPendingId(pendingId === id ? null : id);
    setExpandedId(id);
    setTab('words');
    requestAnimationFrame(() => document.getElementById(`word-row-${id}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  };

  const focusNode = (id: string) => {
    setTab('words');
    setExpandedId(id);
    setPendingId(id);
    graphRef.current?.focusNode(id);
    requestAnimationFrame(() => document.getElementById(`word-row-${id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
  };

  if (!draft) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 text-slate-400">
        <p>{notice ?? 'Carregando…'}</p>
        {notice && <Link to="/treinamentos" className="btn-secondary">Voltar</Link>}
      </div>
    );
  }

  const labelOf = (id: string) => draft.nodes.find((n) => n.id === id)?.label ?? id;
  const central = draft.nodes.find((n) => n.id === draft.centralNodeId);
  const orderedNodes = [...draft.nodes].sort((a, b) => (a.id === draft.centralNodeId ? -1 : b.id === draft.centralNodeId ? 1 : 0));

  return (
    <ThemeScope theme={draft.theme} className="flex min-h-[100dvh] flex-col bg-ink-900 lg:h-[100dvh]">
      {/* Barra superior */}
      <header className="z-20 border-b border-white/[0.06] bg-ink-900/95 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 sm:px-5">
          <BrandLink subtitle="Editor de desafios" />
          <span className={`chip ml-2 ${dirty ? 'border-amber-300/30 text-amber-200' : 'text-slate-400'}`}>
            {dirty ? 'Alterações não salvas' : isNew ? 'Novo' : 'Salvo'}
          </span>
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void importJson(f);
                e.target.value = '';
              }}
            />
            <button type="button" className="btn-ghost" onClick={() => fileRef.current?.click()} title="Importar JSON">
              <FileUp size={17} /> <span className="hidden xl:inline">Importar</span>
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => downloadText(`${slugify(draft.title)}.json`, exportTraining(draft), 'application/json')}
              title="Exportar JSON"
            >
              <Download size={17} /> <span className="hidden xl:inline">Exportar</span>
            </button>
            <button type="button" className="btn-ghost" onClick={() => void duplicate()} disabled={isNew} title="Duplicar treinamento">
              <Copy size={17} /> <span className="hidden xl:inline">Duplicar</span>
            </button>
            <button type="button" className="btn-secondary" onClick={() => void save()}>
              <Save size={17} /> Salvar
            </button>
            <button type="button" className="btn-primary" onClick={() => void test()} title={report?.valid ? 'Salvar e jogar' : 'Corrija os erros para testar'}>
              <Play size={17} /> Testar
            </button>
          </div>
        </div>
      </header>

      {notice && (
        <div className="flex items-center gap-2 border-b border-amber-300/20 bg-amber-400/10 px-4 py-2 text-sm text-amber-100">
          <span className="flex-1">{notice}</span>
          <button type="button" className="icon-btn h-7 w-7" onClick={() => setNotice(null)} aria-label="Fechar aviso">
            <X size={15} />
          </button>
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(380px,460px)_minmax(0,1fr)]">
        {/* Coluna de edição */}
        <aside className="flex min-h-0 flex-col border-white/[0.06] lg:border-r">
          <div className="space-y-3 border-b border-white/[0.06] p-4">
            <div>
              <label htmlFor="ed-title" className="label">Título do treinamento</label>
              <input id="ed-title" className="field text-base font-semibold" value={draft.title} onChange={(e) => update((t) => ({ ...t, title: e.target.value }))} />
            </div>
            <div>
              <label htmlFor="ed-desc" className="label">Descrição</label>
              <textarea
                id="ed-desc"
                rows={2}
                className="field resize-none text-sm"
                value={draft.description}
                placeholder="O que os participantes vão revisar?"
                onChange={(e) => update((t) => ({ ...t, description: e.target.value }))}
              />
            </div>
            <div>
              <label htmlFor="ed-central" className="label">Palavra central</label>
              <select id="ed-central" className="field" value={draft.centralNodeId} onChange={(e) => update((t) => ({ ...t, centralNodeId: e.target.value }))}>
                {!central && <option value="">Selecione…</option>}
                {draft.nodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.label || '(sem texto)'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div role="tablist" aria-label="Seções do editor" className="flex overflow-x-auto border-b border-white/[0.06] px-2">
            {(
              [
                ['words', 'Palavras', <Type key="i" size={15} />, draft.nodes.length],
                ['connections', 'Conexões', <Link2 key="i" size={15} />, draft.connections.length],
                ['settings', 'Configurações', <Settings2 key="i" size={15} />, null],
              ] as [Tab, string, ReactNode, number | null][]
            ).map(([key, label, icon, count]) => (
              <button
                key={key}
                role="tab"
                type="button"
                id={`tab-${key}`}
                aria-selected={tab === key}
                aria-controls={`panel-${key}`}
                onClick={() => setTab(key)}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition ${tab === key ? 'border-flame text-white' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
              >
                {icon}
                {label}
                {count !== null && <span className="font-mono text-xs text-slate-500">{count}</span>}
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-4" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
            {tab === 'words' && (
              <div className="space-y-3">
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    addSingleWord();
                  }}
                >
                  <label htmlFor="ed-new-word" className="sr-only">Nova palavra</label>
                  <input
                    id="ed-new-word"
                    className="field"
                    placeholder={`Nova palavra (conecta a ${labelOf(pendingId ?? draft.centralNodeId) || 'central'})`}
                    value={newWord}
                    onChange={(e) => setNewWord(e.target.value)}
                  />
                  <button type="submit" className="btn-primary shrink-0 px-3" disabled={!newWord.trim()} aria-label="Adicionar palavra">
                    <Plus size={18} />
                  </button>
                </form>
                <button type="button" className="btn-ghost w-full justify-start px-2 text-xs" onClick={() => setShowQuick((s) => !s)} aria-expanded={showQuick}>
                  <ListPlus size={15} /> {showQuick ? 'Fechar inserção rápida' : 'Inserção rápida de várias palavras'}
                </button>
                {showQuick && (
                  <QuickInsert
                    training={draft}
                    defaultConnectTo={pendingId ?? draft.centralNodeId}
                    onInsert={(text, connectTo) => {
                      const res = quickInsert(draft, text, connectTo);
                      setDraft(res.training);
                      toast(
                        `${res.added.length} ${res.added.length === 1 ? 'palavra adicionada' : 'palavras adicionadas'}${res.skipped.length ? ` · ${res.skipped.length} já existiam` : ''}.`,
                        'success',
                      );
                    }}
                  />
                )}
                <ul className="space-y-1.5">
                  {orderedNodes.map((node) => (
                    <WordRow
                      key={node.id}
                      training={draft}
                      node={node}
                      expanded={expandedId === node.id}
                      highlighted={pendingId === node.id}
                      hasError={errorNodeIds.has(node.id)}
                      onToggle={() => setExpandedId((e) => (e === node.id ? null : node.id))}
                      onChange={(patch) => update((t) => updateWord(t, node.id, patch))}
                      onRemove={() => {
                        update((t) => removeWord(t, node.id));
                        if (pendingId === node.id) setPendingId(null);
                      }}
                      onSetCentral={() => update((t) => ({ ...t, centralNodeId: node.id }))}
                      onConnect={(other) => update((t) => addConnection(t, node.id, other))}
                      onDisconnect={(other) => update((t) => removeConnection(t, node.id, other))}
                    />
                  ))}
                </ul>
              </div>
            )}

            {tab === 'connections' && (
              <div className="space-y-4">
                <p className="flex gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] p-3 text-xs text-slate-400">
                  <MousePointerClick size={16} className="shrink-0 text-flame-soft" />
                  Dica: no grafo, clique em uma palavra e depois em outra para criar (ou remover) a conexão entre elas.
                </p>
                <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                  <div>
                    <label htmlFor="conn-a" className="label">Palavra</label>
                    <select id="conn-a" className="field py-2 text-sm" value={connA} onChange={(e) => setConnA(e.target.value)}>
                      <option value="">Selecione…</option>
                      {draft.nodes.map((n) => (
                        <option key={n.id} value={n.id}>{n.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="conn-b" className="label">Conectar a</label>
                    <select id="conn-b" className="field py-2 text-sm" value={connB} onChange={(e) => setConnB(e.target.value)}>
                      <option value="">Selecione…</option>
                      {draft.nodes
                        .filter((n) => n.id !== connA)
                        .map((n) => (
                          <option key={n.id} value={n.id}>{n.label}</option>
                        ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    className="btn-primary px-3"
                    disabled={!connA || !connB || connA === connB || hasConnection(draft, connA, connB)}
                    onClick={() => {
                      update((t) => addConnection(t, connA, connB));
                      setConnB('');
                    }}
                    aria-label="Criar conexão"
                  >
                    <Plus size={18} />
                  </button>
                </div>
                <ul className="space-y-1">
                  {draft.connections.length === 0 && <li className="text-sm text-slate-500">Nenhuma conexão cadastrada.</li>}
                  {draft.connections.map((c) => (
                    <li key={c.id} className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-1.5 text-sm">
                      <span className="flex-1 truncate text-slate-200">
                        {labelOf(c.source)} <span className="text-slate-500">—</span> {labelOf(c.target)}
                      </span>
                      <button
                        type="button"
                        className="icon-btn h-7 w-7 hover:text-red-300"
                        onClick={() => update((t) => ({ ...t, connections: t.connections.filter((x) => x !== c) }))}
                        aria-label={`Remover conexão entre ${labelOf(c.source)} e ${labelOf(c.target)}`}
                      >
                        <X size={15} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {tab === 'settings' && (
              <SettingsPanel
                training={draft}
                onSettings={(patch) => update((t) => ({ ...t, settings: { ...t.settings, ...patch } }))}
                onScoring={(patch) => update((t) => ({ ...t, settings: { ...t.settings, scoring: { ...t.settings.scoring, ...patch } } }))}
                onTheme={(patch) => update((t) => ({ ...t, theme: { ...t.theme, ...patch } }))}
              />
            )}
          </div>
        </aside>

        {/* Prévia em tempo real */}
        <section className="flex min-h-0 flex-col" aria-label="Prévia do grafo">
          <div className="relative h-[420px] min-h-0 flex-1 lg:h-auto">
            <ForceGraph
              ref={graphRef}
              nodes={graph.nodes}
              links={graph.links}
              selectedId={pendingId}
              pendingId={pendingId}
              onSelectNode={onGraphSelect}
              maxFitScale={1.15}
              fitPadding={{ top: 56, right: 72, bottom: 24, left: 24 }}
              ariaLabel="Prévia da rede de palavras. Clique em duas palavras para conectá-las."
            />
            <div className="pointer-events-none absolute left-3 top-3 right-20">
              <p className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-ink-850/90 px-3 py-2 text-xs text-slate-300 shadow-panel backdrop-blur">
                <MousePointerClick size={14} className="shrink-0 text-flame-soft" />
                {pendingId ? (
                  <span>
                    Clique em outra palavra para conectar/desconectar de <strong className="text-white">{labelOf(pendingId)}</strong>
                  </span>
                ) : (
                  'Clique em duas palavras para conectá-las · arraste para organizar'
                )}
              </p>
            </div>
            <GraphControls graphRef={graphRef} className="absolute right-3 top-3" />
          </div>
          <div className="max-h-[40%] overflow-y-auto border-t border-white/[0.06] bg-ink-900/80 p-3">
            {report && <ValidationPanel report={report} onFocusNode={focusNode} />}
          </div>
        </section>
      </div>

      <Dialog
        open={errorsOpen}
        onClose={() => setErrorsOpen(false)}
        title="Corrija o desafio antes de testar"
        description="Encontramos alguns problemas na estrutura da rede."
        footer={<button className="btn-primary" onClick={() => setErrorsOpen(false)}>Entendi</button>}
      >
        {report && (
          <ValidationPanel
            report={report}
            onFocusNode={(id) => {
              setErrorsOpen(false);
              focusNode(id);
            }}
          />
        )}
      </Dialog>

      <Dialog
        open={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        title="Sair sem salvar?"
        description="Há alterações que ainda não foram salvas."
        size="sm"
        footer={
          <>
            <button className="btn-secondary" onClick={() => blocker.proceed?.()}>Sair sem salvar</button>
            <button
              className="btn-primary"
              onClick={async () => {
                const saved = await save({ redirect: false });
                if (saved) blocker.proceed?.();
              }}
            >
              Salvar e sair
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-300">Os treinamentos ficam salvos apenas neste navegador.</p>
      </Dialog>
    </ThemeScope>
  );
}
