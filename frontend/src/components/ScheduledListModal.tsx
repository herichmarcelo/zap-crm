import { useCallback, useEffect, useState } from 'react';
import { X, Trash2, Clock } from 'lucide-react';
import { API_URL, authHeaders } from '../config';
import { useSettings } from '../context/SettingsContext';

export type ScheduledRow = {
  id: number;
  contactId: number;
  status: string;
  scheduledAt: string;
  targetType: 'template' | 'chatbot';
  targetId: number;
  metadata?: Record<string, unknown>;
  createdAt?: string;
};

type ScheduledListModalProps = {
  open: boolean;
  onClose: () => void;
  contactId: number | undefined;
  onChanged?: () => void;
};

export function ScheduledListModal({ open, onClose, contactId, onChanged }: ScheduledListModalProps) {
  const { formatAppDateTime } = useSettings();
  const [rows, setRows] = useState<ScheduledRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!contactId) return;
    setLoading(true);
    try {
      const res = await fetch(
        `${API_URL}/chat/scheduled-messages?contactId=${encodeURIComponent(String(contactId))}`,
        { headers: authHeaders(false) },
      );
      const data = await res.json().catch(() => []);
      setRows(Array.isArray(data) ? data : []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [contactId]);

  useEffect(() => {
    if (!open || !contactId) return;
    void load();
  }, [open, contactId, load]);

  const handleCancel = async (id: number) => {
    if (!contactId) return;
    setDeletingId(id);
    try {
      const res = await fetch(
        `${API_URL}/chat/scheduled-messages/${id}?contactId=${encodeURIComponent(String(contactId))}`,
        { method: 'DELETE', headers: authHeaders() },
      );
      if (res.ok) {
        setRows((prev) => prev.filter((r) => r.id !== id));
        onChanged?.();
      }
    } finally {
      setDeletingId(null);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[310] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        role="dialog"
        className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-100 max-h-[min(480px,80vh)] flex flex-col animate-in zoom-in-95 duration-200"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Clock className="w-5 h-5 text-amber-500 shrink-0" />
            <h3 className="text-base font-bold text-slate-800 truncate">Agendamentos pendentes</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 min-h-0">
          {!contactId ? (
            <p className="text-sm text-slate-500 text-center py-8">Nenhum contato selecionado.</p>
          ) : loading ? (
            <p className="text-sm text-slate-500 text-center py-8">Carregando…</p>
          ) : rows.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-8">Nenhum agendamento pendente.</p>
          ) : (
            <ul className="space-y-2">
              {rows.map((r) => (
                <li
                  key={r.id}
                  className="flex items-start gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2.5"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-500">
                      {r.targetType === 'template' ? 'Modelo' : 'Chatbot'} #{r.targetId}
                    </p>
                    <p className="text-sm font-medium text-slate-800">{formatAppDateTime(r.scheduledAt)}</p>
                  </div>
                  <button
                    type="button"
                    title="Cancelar agendamento"
                    disabled={deletingId === r.id}
                    onClick={() => void handleCancel(r.id)}
                    className="shrink-0 p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="px-4 py-3 border-t border-slate-100 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 font-medium text-sm transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
