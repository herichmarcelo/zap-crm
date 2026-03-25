import { useEffect, useState } from 'react';
import { ArrowLeft, Loader2, Radio } from 'lucide-react';
import { API_URL, authHeaders } from '../../../config';

export type ChannelRow = {
  id: number;
  name: string | null;
  channelType: string;
  botUsername: string | null;
  telegramTokenMasked: string | null;
  hasTelegramToken: boolean;
  createdAt: string | null;
};

type ChannelsListProps = {
  onBack: () => void;
  onAddTelegram: () => void;
};

export function ChannelsList({ onBack, onAddTelegram }: ChannelsListProps) {
  const [rows, setRows] = useState<ChannelRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    fetch(`${API_URL}/chat/channels`, { headers: authHeaders(false) })
      .then((r) => {
        if (!r.ok) throw new Error(`Erro ${r.status}`);
        return r.json();
      })
      .then((data: ChannelRow[]) => setRows(Array.isArray(data) ? data : []))
      .catch((e) => setError(e instanceof Error ? e.message : 'Falha ao carregar'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="max-w-4xl mx-auto py-8 px-6 animate-in fade-in duration-500">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar às integrações
        </button>
        <button
          type="button"
          onClick={onAddTelegram}
          className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg px-5 py-2 text-sm shadow-md transition-all"
        >
          + Telegram
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center">
            <Radio className="w-5 h-5 text-slate-600" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-800">Canais</h1>
            <p className="text-sm text-slate-500">Conexões omnichannel configuradas no NeoZap</p>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20 text-slate-500 gap-2">
            <Loader2 className="w-5 h-5 animate-spin" />
            Carregando…
          </div>
        ) : error ? (
          <div className="p-6 text-rose-600 text-sm font-medium">{error}</div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-slate-500 text-sm">
            Nenhum canal cadastrado. Adicione uma integração Telegram para começar.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-100">
                <tr>
                  <th className="px-6 py-3">Tipo</th>
                  <th className="px-6 py-3">Nome</th>
                  <th className="px-6 py-3">Bot / instância</th>
                  <th className="px-6 py-3">Token</th>
                  <th className="px-6 py-3 text-right">Criado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/80">
                    <td className="px-6 py-3 font-semibold capitalize text-slate-800">{r.channelType}</td>
                    <td className="px-6 py-3">{r.name ?? '—'}</td>
                    <td className="px-6 py-3 text-slate-600">{r.botUsername ?? '—'}</td>
                    <td className="px-6 py-3 font-mono text-xs text-slate-500">
                      {r.channelType === 'telegram'
                        ? r.telegramTokenMasked ?? (r.hasTelegramToken ? '****' : '—')
                        : '—'}
                    </td>
                    <td className="px-6 py-3 text-right text-xs text-slate-400 whitespace-nowrap">
                      {r.createdAt
                        ? new Date(r.createdAt).toLocaleString('pt-BR', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
