import type { LucideIcon } from 'lucide-react';

export type StatCardProps = {
  icon: LucideIcon;
  label: string;
  value: string | number;
  /** Ex.: bg-emerald-500/10 + ícone text-emerald-600 */
  iconWrapClassName: string;
  iconClassName: string;
  className?: string;
};

/**
 * KPI compacto (topo da dashboard): ícone, valor grande, rótulo.
 */
export function StatCard({
  icon: Icon,
  label,
  value,
  iconWrapClassName,
  iconClassName,
  className = '',
}: StatCardProps) {
  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-sm transition-shadow hover:shadow-md dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${className}`}
    >
      <div className="p-3 sm:p-4">
        <div className="mb-1.5 flex items-center justify-between sm:mb-2">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-xl sm:h-9 sm:w-9 ${iconWrapClassName}`}
          >
            <Icon className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${iconClassName}`} strokeWidth={2} />
          </div>
        </div>
        <p className="font-stapel text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">{value}</p>
        <p className="mt-0.5 truncate text-[10px] text-slate-500 dark:text-slate-400 sm:text-[11px]">{label}</p>
      </div>
    </div>
  );
}
