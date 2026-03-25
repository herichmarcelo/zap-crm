import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { Inbox, Send, TriangleAlert } from 'lucide-react';

export type DistributionCardProps = {
  sent: number;
  received: number;
  failed: number;
  sentPct: number;
  receivedPct: number;
  failedPct: number;
};

const COLORS = {
  sent: '#059669',
  received: '#3b82f6',
  failed: '#ef4444',
};

/**
 * Rosca “Distribuição” + legenda (enviadas / recebidas / falhas).
 */
export function DistributionCard({
  sent,
  received,
  failed,
  sentPct,
  receivedPct,
  failedPct,
}: DistributionCardProps) {
  const safe = (n: number) => (n > 0 ? n : 0.0001);
  const data = [
    { name: 'Enviadas', value: safe(sent), key: 'sent' as const },
    { name: 'Recebidas', value: safe(received), key: 'received' as const },
    { name: 'Falhas', value: safe(failed), key: 'failed' as const },
  ];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="p-5">
        <h3 className="mb-4 font-display text-sm font-semibold tracking-normal text-slate-900 dark:text-white">
          Distribuição
        </h3>
        <div className="mb-4 flex justify-center">
          <div className="relative h-[160px] w-[160px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={72}
                  paddingAngle={2}
                  strokeWidth={2}
                  stroke="#fff"
                >
                  {data.map((entry) => (
                    <Cell key={entry.key} fill={COLORS[entry.key]} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-stapel text-lg font-bold leading-none text-slate-900 dark:text-white">
                {Math.round(sent + received + failed)}
              </span>
              <span className="mt-0.5 text-[9px] text-slate-500 dark:text-slate-400">Total</span>
            </div>
          </div>
        </div>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Send className="h-4 w-4 text-emerald-600" strokeWidth={2} />
              <span className="text-xs text-slate-800 dark:text-slate-200">Enviadas</span>
            </div>
            <span className="font-stapel text-sm font-bold text-slate-900 dark:text-white">{sentPct}%</span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Inbox className="h-4 w-4 text-blue-500" strokeWidth={2} />
              <span className="text-xs text-slate-800 dark:text-slate-200">Recebidas</span>
            </div>
            <span className="font-stapel text-sm font-bold text-slate-900 dark:text-white">{receivedPct}%</span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TriangleAlert className="h-4 w-4 text-red-500" strokeWidth={2} />
              <span className="text-xs text-slate-800 dark:text-slate-200">Falhas</span>
            </div>
            <span className="font-stapel text-sm font-bold text-slate-900 dark:text-white">{failedPct}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
