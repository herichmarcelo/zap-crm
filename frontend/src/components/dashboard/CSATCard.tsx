import { Star } from 'lucide-react';

export type CSATCardProps = {
  average: number | null;
  totalRatings: number;
  byScore: Record<1 | 2 | 3 | 4 | 5, number>;
};

const STARS: Array<5 | 4 | 3 | 2 | 1> = [5, 4, 3, 2, 1];

/**
 * Satisfação (CSAT): média + barras por nota (5 → 1).
 */
export function CSATCard({ average, totalRatings, byScore }: CSATCardProps) {
  const max = Math.max(1, totalRatings);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Star className="h-5 w-5 text-amber-500" fill="currentColor" strokeWidth={0} />
            <h3 className="font-display text-sm font-semibold tracking-normal text-slate-900 dark:text-white">
              Satisfação (CSAT)
            </h3>
          </div>
          <div className="rounded-full border border-transparent bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {totalRatings} avaliações
          </div>
        </div>
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-8">
          <div className="min-w-[80px] text-center sm:text-left">
            <p className="font-stapel text-4xl font-bold text-slate-900 dark:text-white">
              {average != null ? average : '—'}
            </p>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Média</p>
          </div>
          <div className="w-full flex-1 space-y-1.5">
            {STARS.map((n) => {
              const count = byScore[n] ?? 0;
              const pct = (count / max) * 100;
              return (
                <div key={n} className="flex items-center gap-2 text-xs">
                  <span className="w-4 text-right text-slate-500 dark:text-slate-400">{n}</span>
                  <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" strokeWidth={0} />
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-amber-400 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-8 text-right text-slate-500 dark:text-slate-400">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
