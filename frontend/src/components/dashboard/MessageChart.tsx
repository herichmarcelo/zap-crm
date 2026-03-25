import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export type MessageChartPoint = { date: string; sent: number; received: number };

export type MessageChartProps = {
  data: MessageChartPoint[];
  /** Formato curto para eixo X (ex. DD/MM) */
  formatDateLabel?: (isoDate: string) => string;
};

const defaultFormat = (iso: string) => {
  const parts = iso.split('-');
  const m = parts[1];
  const d = parts[2];
  if (!d || !m) return iso;
  return `${d}/${m}`;
};

/**
 * Área dupla: mensagens enviadas vs recebidas por dia.
 */
export function MessageChart({ data, formatDateLabel = defaultFormat }: MessageChartProps) {
  const chartData = data.map((row) => ({
    ...row,
    label: formatDateLabel(row.date),
  }));

  return (
    <div className="h-[280px] w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="neoGradSent" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#059669" stopOpacity={0.25} />
              <stop offset="95%" stopColor="#059669" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="neoGradRecv" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 10, fill: '#64748b' }}
            tickLine={false}
            axisLine={{ stroke: '#e2e8f0' }}
            interval="preserveStartEnd"
          />
          <YAxis
            tick={{ fontSize: 10, fill: '#64748b' }}
            tickLine={false}
            axisLine={false}
            width={36}
          />
          <Tooltip
            contentStyle={{
              borderRadius: 12,
              border: '1px solid #e2e8f0',
              fontSize: 12,
              boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
            }}
            labelFormatter={(_, payload) => {
              const p = payload?.[0]?.payload as MessageChartPoint & { label: string };
              return p?.date ?? '';
            }}
          />
          <Area
            type="monotone"
            dataKey="sent"
            name="Enviadas"
            stroke="#059669"
            strokeWidth={2}
            fillOpacity={1}
            fill="url(#neoGradSent)"
          />
          <Area
            type="monotone"
            dataKey="received"
            name="Recebidas"
            stroke="#3b82f6"
            strokeWidth={2}
            fillOpacity={1}
            fill="url(#neoGradRecv)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
