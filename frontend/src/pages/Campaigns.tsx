import { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';

export type CampaignRow = {
  id: string;
  name: string;
  status: 'rascunho' | 'enviado' | 'aguardando' | 'concluido';
  createdAt: string;
  archived?: boolean;
};

type CampaignsProps = {
  onNew: () => void;
};

const STATUS_OPTIONS = [
  { value: '', label: 'Todas as situações' },
  { value: 'rascunho', label: 'Rascunho' },
  { value: 'enviado', label: 'Enviado' },
  { value: 'aguardando', label: 'Aguardando' },
  { value: 'concluido', label: 'Concluído' },
];

export const Campaigns = ({ onNew }: CampaignsProps) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [archivedOnly, setArchivedOnly] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // MVP: lista vazia até existir API de campanhas
  const [rows] = useState<CampaignRow[]>([]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (archivedOnly && !r.archived) return false;
      if (!archivedOnly && r.archived) return false;
      if (statusFilter && r.status !== statusFilter) return false;
      const q = search.trim().toLowerCase();
      if (q && !r.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, search, statusFilter, archivedOnly]);

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="flex flex-col h-full min-h-[520px] bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden animate-in fade-in duration-500">
      <div className="px-6 lg:px-8 pt-6 pb-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-slate-100 shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Campanhas</h1>
          <p className="text-sm text-slate-500 mt-1">
            {total === 0 ? 'Nenhuma campanha encontrada' : `${total} campanha(s)`}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            title="Atualizar"
            className="w-10 h-10 flex items-center justify-center rounded-full border border-slate-300 text-slate-600 hover:bg-slate-50 transition-colors"
            onClick={() => setPage(1)}
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onNew}
            className="h-10 px-5 rounded-full bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold shadow-sm flex items-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            Novo
          </button>
        </div>
      </div>

      <div className="px-6 lg:px-8 py-4 flex flex-col lg:flex-row lg:flex-wrap gap-3 lg:items-center border-b border-slate-100 bg-slate-50/50 shrink-0">
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <input
            type="search"
            placeholder="Pesquisar"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full h-10 pl-4 pr-10 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-200 focus:border-violet-400"
          />
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-700 min-w-[220px] focus:outline-none focus:ring-2 focus:ring-violet-200"
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value || 'all'} value={o.value}>
              {o.value ? `Situação: ${o.label}` : o.label}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-2 h-10 px-3 rounded-lg border border-slate-200 bg-white min-w-[240px]">
          <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
          <span className="text-xs text-slate-500 shrink-0">Período:</span>
          <input
            type="date"
            value={periodStart}
            onChange={(e) => setPeriodStart(e.target.value)}
            className="text-xs border-0 bg-transparent p-0 focus:ring-0 w-[108px]"
          />
          <span className="text-slate-300">–</span>
          <input
            type="date"
            value={periodEnd}
            onChange={(e) => setPeriodEnd(e.target.value)}
            className="text-xs border-0 bg-transparent p-0 focus:ring-0 w-[108px]"
          />
        </div>
        <label className="flex items-center gap-2 cursor-pointer select-none text-sm text-slate-600">
          <button
            type="button"
            role="switch"
            aria-checked={archivedOnly}
            onClick={() => {
              setArchivedOnly((v) => !v);
              setPage(1);
            }}
            className={`relative w-10 h-5 rounded-full transition-colors ${
              archivedOnly ? 'bg-violet-600' : 'bg-slate-300'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                archivedOnly ? 'translate-x-5' : ''
              }`}
            />
          </button>
          Arquivadas
        </label>
      </div>

      <div className="flex-1 min-h-0 overflow-auto p-6 lg:p-8">
        {pageRows.length === 0 ? (
          <div className="h-full min-h-[280px] flex items-center justify-center text-slate-500 text-sm font-medium">
            Nenhuma campanha encontrada
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100 overflow-hidden">
            {pageRows.map((r) => (
              <li
                key={r.id}
                className="px-4 py-3 flex items-center justify-between hover:bg-slate-50/80 text-sm"
              >
                <span className="font-medium text-slate-800">{r.name}</span>
                <span className="text-slate-500 capitalize">{r.status}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="px-6 py-3 border-t border-slate-100 flex items-center justify-center gap-6 text-sm text-slate-500 shrink-0 bg-white">
        <button
          type="button"
          disabled={page <= 1}
          className="p-1 rounded hover:bg-slate-100 disabled:opacity-30"
          onClick={() => setPage((p) => Math.max(1, p - 1))}
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <span>
          {total === 0 ? '0' : (page - 1) * pageSize + 1} de {total}
        </span>
        <button
          type="button"
          disabled={page >= totalPages || total === 0}
          className="p-1 rounded hover:bg-slate-100 disabled:opacity-30"
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
