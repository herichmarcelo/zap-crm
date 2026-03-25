import { Equal, LogIn, MinusCircle, Plus } from 'lucide-react';

export type AttendanceFlowCardsProps = {
  pendingBefore: number;
  newInPeriod: number;
  completedInPeriod: number;
  pendingAfter: number;
};

/**
 * Quatro cards coloridos do fluxo de atendimentos (indicadores do período).
 */
export function AttendanceFlowCards({
  pendingBefore,
  newInPeriod,
  completedInPeriod,
  pendingAfter,
}: AttendanceFlowCardsProps) {
  const items = [
    {
      bg: 'bg-slate-700',
      icon: LogIn,
      value: pendingBefore,
      title: 'Pendentes',
      subtitle: 'antes do período',
    },
    {
      bg: 'bg-emerald-500',
      icon: Plus,
      value: newInPeriod,
      title: 'Novos',
      subtitle: 'no período',
    },
    {
      bg: 'bg-blue-500',
      icon: MinusCircle,
      value: completedInPeriod,
      title: 'Concluídos',
      subtitle: 'no período',
    },
    {
      bg: 'bg-orange-500',
      icon: Equal,
      value: pendingAfter,
      title: 'Pendentes',
      subtitle: 'após o período',
    },
  ] as const;

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-2 lg:grid-cols-4 sm:gap-3">
      {items.map((card) => (
        <div
          key={card.title + card.subtitle}
          className={`flex items-center gap-3 rounded-2xl px-4 py-4 text-white shadow-sm ${card.bg}`}
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/20">
            <card.icon className="h-5 w-5 text-white" strokeWidth={2} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-stapel text-2xl font-bold leading-none">{card.value}</p>
            <p className="mt-1 text-sm font-bold">{card.title}</p>
            <p className="text-[10px] font-medium text-white/85">{card.subtitle}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
