import { useCallback, useEffect, useState } from 'react';
import {
  X,
  Calendar,
  User,
  Tag,
  Check,
  MessageSquare,
  History,
  Loader2,
} from 'lucide-react';
import { API_URL, authHeaders } from '../config';
import type { PanelItemDto } from '../constants/panelFunnels';
import { FUNNEL_PHASES, formatPanelCurrency, panelPublicId } from '../constants/panelFunnels';

type NoteRow = {
  id: number;
  body: string;
  authorName: string | null;
  createdAt: string;
};

type Props = {
  item: PanelItemDto | null;
  open: boolean;
  onClose: () => void;
  contactName?: string;
  onUpdated: () => void;
};

export function TaskDrawer({ item, open, onClose, contactName, onUpdated }: Props) {
  const [tab, setTab] = useState<'notes' | 'history'>('notes');
  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [noteText, setNoteText] = useState('');
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [patchingPhase, setPatchingPhase] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadNotes = useCallback(async () => {
    if (!item) return;
    setLoadingNotes(true);
    try {
      const res = await fetch(`${API_URL}/panel-items/${item.id}/notes`, { headers: authHeaders(false) });
      const data = await res.json().catch(() => []);
      setNotes(Array.isArray(data) ? data : []);
    } catch {
      setNotes([]);
    } finally {
      setLoadingNotes(false);
    }
  }, [item]);

  useEffect(() => {
    if (open && item) {
      setTab('notes');
      void loadNotes();
    }
  }, [open, item, loadNotes]);

  const handlePhaseClick = async (phaseKey: string) => {
    if (!item || phaseKey === item.phaseKey) return;
    setPatchingPhase(phaseKey);
    try {
      const res = await fetch(`${API_URL}/panel-items/${item.id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ phaseKey }),
      });
      if (!res.ok) throw new Error('Falha ao atualizar fase');
      setToast('Fase atualizada!');
      window.setTimeout(() => setToast(null), 2800);
      onUpdated();
    } catch {
      setToast('Erro ao mover fase');
      window.setTimeout(() => setToast(null), 2800);
    } finally {
      setPatchingPhase(null);
    }
  };

  const handleSaveNote = async () => {
    const t = noteText.trim();
    if (!item || !t) return;
    setSavingNote(true);
    try {
      const res = await fetch(`${API_URL}/panel-items/${item.id}/notes`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ body: t }),
      });
      if (!res.ok) throw new Error('fail');
      setNoteText('');
      await loadNotes();
      setToast('Anotação salva!');
      window.setTimeout(() => setToast(null), 2200);
    } catch {
      setToast('Erro ao salvar anotação');
      window.setTimeout(() => setToast(null), 2200);
    } finally {
      setSavingNote(false);
    }
  };

  if (!open || !item) return null;

  const dueStr = item.dueDate
    ? new Date(item.dueDate).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—';

  return (
    <>
      <div className="fixed inset-0 bg-black/30 z-[400] animate-in fade-in duration-200" onClick={onClose} aria-hidden />
      <aside className="fixed top-0 right-0 h-full w-full max-w-[920px] bg-white shadow-2xl z-[410] flex flex-col animate-in slide-in-from-right duration-300 border-l border-slate-200">
        <header className="shrink-0 px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-4 bg-slate-50/80">
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{panelPublicId(item)}</p>
            <h2 className="text-[20px] font-bold text-slate-900 mt-1 truncate">{item.title}</h2>
            <div className="flex flex-wrap items-center gap-3 mt-2 text-[13px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-slate-400" />
                {dueStr}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <User className="w-4 h-4 text-slate-400" />
                {item.assigneeName || '—'}
              </span>
            </div>
            {item.tags?.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                {item.tags.map((tg, i) => (
                  <span
                    key={`${tg.text}-${i}`}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${tg.color} text-white`}
                  >
                    <Tag className="w-3 h-3" />
                    {tg.text}
                  </span>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 shrink-0"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-1 flex min-h-0">
          <div className="w-[42%] border-r border-slate-100 p-6 overflow-y-auto space-y-6">
            <section>
              <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">Descrição</h3>
              <p className="text-[14px] text-slate-700 whitespace-pre-wrap leading-relaxed">
                {item.description?.trim() || 'Sem descrição.'}
              </p>
            </section>
            <section>
              <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">Contato</h3>
              <p className="text-[14px] font-semibold text-slate-800">{contactName || '—'}</p>
            </section>
            <section>
              <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">Valor</h3>
              <p className="text-[22px] font-bold text-emerald-700">{formatPanelCurrency(item.value)}</p>
            </section>
          </div>

          <div className="flex-1 flex flex-col min-w-0 border-r border-slate-100">
            <div className="flex border-b border-slate-100 shrink-0">
              <button
                type="button"
                onClick={() => setTab('notes')}
                className={`flex-1 py-3 text-[13px] font-bold flex items-center justify-center gap-2 ${
                  tab === 'notes' ? 'text-indigo-600 border-b-2 border-indigo-600 bg-indigo-50/40' : 'text-slate-500'
                }`}
              >
                <MessageSquare className="w-4 h-4" />
                Anotações / Anexos
              </button>
              <button
                type="button"
                onClick={() => setTab('history')}
                className={`flex-1 py-3 text-[13px] font-bold flex items-center justify-center gap-2 ${
                  tab === 'history' ? 'text-indigo-600 border-b-2 border-indigo-600 bg-indigo-50/40' : 'text-slate-500'
                }`}
              >
                <History className="w-4 h-4" />
                Histórico
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {tab === 'notes' && (
                <div className="space-y-4">
                  {loadingNotes ? (
                    <div className="flex justify-center py-8 text-slate-400">
                      <Loader2 className="w-8 h-8 animate-spin" />
                    </div>
                  ) : (
                    <ul className="space-y-3">
                      {notes.map((n) => (
                        <li key={n.id} className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
                          <p className="text-[13px] text-slate-800 whitespace-pre-wrap">{n.body}</p>
                          <p className="text-[11px] text-slate-400 mt-2">
                            {n.authorName || 'Sistema'} ·{' '}
                            {new Date(n.createdAt).toLocaleString('pt-BR')}
                          </p>
                        </li>
                      ))}
                      {notes.length === 0 && (
                        <p className="text-[13px] text-slate-400 text-center py-6">Nenhuma anotação ainda.</p>
                      )}
                    </ul>
                  )}
                  <div>
                    <textarea
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="Nova anotação…"
                      className="w-full min-h-[100px] rounded-xl border border-slate-200 px-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                    <button
                      type="button"
                      disabled={savingNote || !noteText.trim()}
                      onClick={handleSaveNote}
                      className="mt-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-[13px] font-bold disabled:opacity-50"
                    >
                      {savingNote ? 'Salvando…' : 'Salvar anotação'}
                    </button>
                  </div>
                </div>
              )}
              {tab === 'history' && (
                <p className="text-[13px] text-slate-500 text-center py-12">
                  Histórico de movimentações será exibido aqui em uma versão futura.
                </p>
              )}
            </div>
          </div>

          <div className="w-[200px] shrink-0 p-4 bg-slate-50/90 flex flex-col">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-3">Fases do funil</p>
            <ul className="space-y-1.5 flex-1 overflow-y-auto">
              {FUNNEL_PHASES.map((ph) => {
                const active = ph.key === item.phaseKey;
                const busy = patchingPhase === ph.key;
                return (
                  <li key={ph.key}>
                    <button
                      type="button"
                      disabled={busy || active}
                      onClick={() => handlePhaseClick(ph.key)}
                      className={`w-full text-left px-3 py-2.5 rounded-xl text-[12px] font-semibold transition-all flex items-center gap-2 ${
                        active
                          ? 'bg-emerald-500 text-white shadow-md'
                          : 'bg-white border border-slate-200 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/50'
                      } ${busy ? 'opacity-70' : ''}`}
                    >
                      {active && <Check className="w-4 h-4 shrink-0" />}
                      <span className="leading-tight">{ph.shortLabel}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {toast && (
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-slate-900 text-white text-[13px] font-semibold shadow-lg z-20">
            {toast}
          </div>
        )}
      </aside>
    </>
  );
}
