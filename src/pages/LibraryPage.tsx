import { Copy, FileUp, Gamepad2, Pencil, Plus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Training } from '../types';
import { useTrainingList } from '../hooks/useTraining';
import { repositories } from '../services/repositories';
import { duplicateTraining, ImportError, parseTrainingJson } from '../engine/trainingFactory';
import { validateTraining } from '../engine/validation';
import { PageShell } from '../components/layout/PageShell';
import { Dialog } from '../components/ui/Dialog';
import { useToast } from '../components/ui/Toasts';
import { formatDateTime } from '../utils/format';
import { randomId } from '../utils/id';

export function LibraryPage() {
  const { trainings, loading, reload } = useTrainingList();
  const toast = useToast();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [toDelete, setToDelete] = useState<Training | null>(null);

  const duplicate = async (t: Training) => {
    const copy = await repositories.trainings.save(duplicateTraining(t));
    toast(`"${copy.title}" criado.`, 'success');
    navigate(`/editor/${copy.id}`);
  };

  const importFile = async (file: File) => {
    try {
      const parsed = parseTrainingJson(await file.text());
      const exists = await repositories.trainings.get(parsed.id);
      const training = exists ? { ...parsed, id: randomId('trn'), title: `${parsed.title} (importado)` } : parsed;
      await repositories.trainings.save(training);
      await reload();
      toast(`"${training.title}" importado.`, 'success');
    } catch (e) {
      toast(e instanceof ImportError ? e.message : 'Não foi possível importar o arquivo.', 'error');
    }
  };

  return (
    <PageShell
      actions={
        <Link to="/editor/novo" className="btn-primary">
          <Plus size={18} /> <span className="hidden sm:inline">Novo treinamento</span>
        </Link>
      }
    >
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white">Treinamentos</h1>
            <p className="mt-1 text-slate-400">Jogue, edite ou crie desafios. Os treinamentos ficam salvos neste navegador.</p>
          </div>
          <div className="flex gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void importFile(f);
                e.target.value = '';
              }}
            />
            <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()}>
              <FileUp size={18} /> Importar JSON
            </button>
          </div>
        </div>

        {loading ? (
          <p className="mt-10 text-slate-400">Carregando…</p>
        ) : (
          <ul className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {trainings.map((t) => {
              const report = validateTraining(t);
              return (
                <li key={t.id} className="card flex min-w-0 flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      {t.theme.companyName && <p className="text-xs font-semibold text-flame-soft">{t.theme.companyName}</p>}
                      <h2 className="truncate text-lg font-semibold text-white">{t.title}</h2>
                    </div>
                    {t.builtIn ? <span className="chip shrink-0">Demonstração</span> : !report.valid && <span className="chip shrink-0 border-red-400/30 text-red-200">Incompleto</span>}
                  </div>
                  <p className="mt-2 line-clamp-2 flex-1 text-sm text-slate-400">{t.description || 'Sem descrição.'}</p>
                  <p className="mt-3 text-xs text-slate-500">
                    {t.nodes.length} palavras · {t.connections.length} conexões
                    {!t.builtIn && ` · atualizado ${formatDateTime(t.updatedAt)}`}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link
                      to={`/jogar/${t.id}`}
                      className={`btn-primary flex-1 ${report.valid ? '' : 'pointer-events-none opacity-45'}`}
                      aria-disabled={!report.valid}
                    >
                      <Gamepad2 size={17} /> Jogar
                    </Link>
                    {t.builtIn ? (
                      <button type="button" className="btn-secondary" onClick={() => void duplicate(t)} title="Duplicar para editar">
                        <Copy size={17} /> Duplicar e editar
                      </button>
                    ) : (
                      <>
                        <Link to={`/editor/${t.id}`} className="btn-secondary" aria-label={`Editar ${t.title}`}>
                          <Pencil size={17} /> Editar
                        </Link>
                        <button type="button" className="icon-btn h-10 w-10" onClick={() => void duplicate(t)} aria-label={`Duplicar ${t.title}`} title="Duplicar">
                          <Copy size={17} />
                        </button>
                        <button type="button" className="icon-btn h-10 w-10 hover:text-red-300" onClick={() => setToDelete(t)} aria-label={`Excluir ${t.title}`} title="Excluir">
                          <Trash2 size={17} />
                        </button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
            <li>
              <Link
                to="/editor/novo"
                className="flex h-full min-h-[200px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 text-slate-400 transition hover:border-flame/50 hover:text-white"
              >
                <Plus size={26} />
                <span className="font-semibold">Criar novo treinamento</span>
              </Link>
            </li>
          </ul>
        )}
      </div>

      <Dialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Excluir treinamento?"
        description={toDelete?.title}
        size="sm"
        footer={
          <>
            <button className="btn-secondary" onClick={() => setToDelete(null)}>Cancelar</button>
            <button
              className="btn-danger"
              onClick={async () => {
                if (toDelete) await repositories.trainings.remove(toDelete.id);
                setToDelete(null);
                await reload();
                toast('Treinamento excluído.', 'info');
              }}
            >
              Excluir
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-300">Esta ação remove o treinamento deste navegador e não pode ser desfeita. Exporte o JSON antes se quiser guardar uma cópia.</p>
      </Dialog>
    </PageShell>
  );
}
