import { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  CircleHelp,
  Inbox,
  Kanban,
  MessageSquare,
  Plug,
  Send,
  TrendingUp,
  TriangleAlert,
  Users,
  Zap,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { API_URL, authHeaders } from '../config';
import type { DashboardPeriod, DashboardSummary } from '../types/dashboard';
import {
  AttendanceFlowCards,
  CSATCard,
  DistributionCard,
  MessageChart,
  StatCard,
  emptyDashboardSummary,
  mockDashboardSummary,
} from '../components/dashboard';

const PERIODS: { key: DashboardPeriod; label: string }[] = [
  { key: 1, label: 'Hoje' },
  { key: 7, label: '7 Dias' },
  { key: 14, label: '14 Dias' },
  { key: 30, label: '30 Dias' },
];

export type DashboardProps = {
  onConnect?: () => void;
  onOpenCampaigns?: () => void;
  onNewCampaign?: () => void;
  onOpenKanban?: () => void;
};

export function Dashboard({
  onConnect,
  onOpenCampaigns,
  onNewCampaign,
  onOpenKanban,
}: DashboardProps) {
  const [period, setPeriod] = useState<DashboardPeriod>(30);
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch(`${API_URL}/dashboard/summary?days=${period}`, {
        headers: authHeaders(false),
      });
      if (!res.ok) {
        if (res.status === 401) {
          setData(mockDashboardSummary(period));
          return;
        }
        const raw = await res.text();
        let msg = `O servidor respondeu com erro (${res.status}).`;
        try {
          const j = JSON.parse(raw) as { message?: unknown };
          if (j?.message != null) {
            msg =
              typeof j.message === 'string'
                ? j.message
                : Array.isArray(j.message)
                  ? j.message.join(', ')
                  : String(j.message);
          }
        } catch {
          /* ignore */
        }
        setLoadError(msg);
        setData(emptyDashboardSummary(period));
        return;
      }
      const json = (await res.json()) as DashboardSummary;
      setData(json);
    } catch {
      setLoadError('Não foi possível carregar os indicadores. Verifique a conexão com o servidor.');
      setData(emptyDashboardSummary(period));
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    void load();
  }, [load]);

  const d = data ?? emptyDashboardSummary(period);

  const funnelBars = [
    { name: 'Novos', value: d.funnel.novos, fill: '#3b82f6' },
    { name: 'Qualificados', value: d.funnel.qualificados, fill: '#8b5cf6' },
    { name: 'Negociação', value: d.funnel.negociacao, fill: '#f59e0b' },
    { name: 'Ganhos', value: d.funnel.ganhos, fill: '#059669' },
    { name: 'Perdidos', value: d.funnel.perdidos, fill: '#ef4444' },
  ];

  const hasCampaigns = d.campaigns.length > 0;

  return (
    <div className="relative min-h-full flex-1 overflow-x-hidden bg-slate-50 dark:bg-slate-950">
      <div
        className="pointer-events-none fixed inset-0 z-0 [mask-image:linear-gradient(to_bottom,black,transparent)] dark:opacity-70"
        style={{
          backgroundImage: 'radial-gradient(rgb(148 163 184 / 0.22) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
        aria-hidden
      />
      <div className="relative z-10 mx-auto max-w-6xl space-y-6 p-3 sm:p-4 md:p-6">
        {loadError && (
          <div
            className="flex flex-col gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200 sm:flex-row sm:items-center sm:justify-between"
            role="alert"
          >
            <span>{loadError}</span>
            <button
              type="button"
              onClick={() => void load()}
              className="shrink-0 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100 dark:border-red-800 dark:bg-red-950 dark:text-red-100 dark:hover:bg-red-900/50"
            >
              Tentar novamente
            </button>
          </div>
        )}

        {/* Cabeçalho + filtros */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
              Dashboard
            </h1>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
              Relatórios
              <button
                type="button"
                className="inline-flex h-5 w-5 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-emerald-500/10 hover:text-emerald-600"
                title="Indicadores consolidados do NeoZap: mensagens, contatos, funil, CSAT e atendimentos no período selecionado."
                aria-label="Ajuda"
              >
                <CircleHelp className="h-4 w-4" strokeWidth={2} />
              </button>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onConnect}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-emerald-600/30 bg-white px-3 text-xs font-semibold text-emerald-700 transition-all hover:-translate-y-px hover:bg-emerald-50 hover:shadow-sm active:translate-y-0 dark:bg-slate-900 dark:text-emerald-400 dark:hover:bg-emerald-950/50"
            >
              <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
              </svg>
              Conectar
            </button>
            <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-200/80 p-0.5 dark:bg-slate-800">
              {PERIODS.map((p) => {
                const active = period === p.key;
                return (
                  <button
                    key={p.key}
                    type="button"
                    disabled={loading}
                    onClick={() => setPeriod(p.key)}
                    className={`shrink-0 rounded-lg px-2 py-1 text-[11px] font-semibold transition-all sm:h-8 sm:px-3 sm:text-xs ${
                      active
                        ? 'border border-[#189a62] bg-emerald-600 text-white shadow-sm hover:bg-emerald-600/90 dark:border-emerald-700 dark:bg-emerald-700'
                        : 'text-slate-600 hover:bg-white/90 dark:text-slate-300 dark:hover:bg-slate-700/80'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* KPIs topo */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
          <StatCard
            icon={Send}
            label="Enviadas"
            value={loading ? '…' : d.kpis.sent}
            iconWrapClassName="bg-emerald-500/10"
            iconClassName="text-emerald-600"
          />
          <StatCard
            icon={Inbox}
            label="Recebidas"
            value={loading ? '…' : d.kpis.received}
            iconWrapClassName="bg-blue-500/10"
            iconClassName="text-blue-500"
          />
          <StatCard
            icon={TriangleAlert}
            label="Falhas"
            value={loading ? '…' : d.kpis.failed}
            iconWrapClassName="bg-red-500/10"
            iconClassName="text-red-600"
          />
          <StatCard
            icon={MessageSquare}
            label="Conversas IA"
            value={loading ? '…' : d.kpis.aiConversations}
            iconWrapClassName="bg-amber-500/10"
            iconClassName="text-amber-500"
          />
          <StatCard
            icon={Plug}
            label="Instâncias"
            value={loading ? '…' : d.kpis.instances}
            iconWrapClassName="bg-emerald-500/10"
            iconClassName="text-emerald-600"
            className="col-span-2 sm:col-span-1 lg:col-span-1"
          />
        </div>

        {/* Cards coloridos atendimento (indicadores do período) */}
        <AttendanceFlowCards
          pendingBefore={d.attendanceCards.pendingBefore}
          newInPeriod={d.attendanceCards.newInPeriod}
          completedInPeriod={d.attendanceCards.completedInPeriod}
          pendingAfter={d.attendanceCards.pendingAfter}
        />

        {/* Contatos + agendamentos + funil resumo */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <button
            type="button"
            className="rounded-2xl border border-slate-200 bg-white text-left shadow-sm transition-shadow hover:shadow-md dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="p-4">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/10">
                  <Users className="h-4 w-4 text-blue-500" strokeWidth={2} />
                </div>
              </div>
              <p className="font-stapel text-2xl font-bold text-slate-900 dark:text-white">{d.contacts.total}</p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Total de contatos</p>
              <div className="mt-1 flex items-center gap-1 text-xs font-semibold text-emerald-600">
                <TrendingUp className="h-3 w-3" strokeWidth={2} />
                <span>
                  +{d.contacts.newInPeriod} no período
                </span>
              </div>
            </div>
          </button>

          <button
            type="button"
            className="rounded-2xl border border-slate-200 bg-white text-left shadow-sm transition-shadow hover:shadow-md dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="p-4">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/10">
                  <CalendarClock className="h-4 w-4 text-amber-500" strokeWidth={2} />
                </div>
              </div>
              <p className="font-stapel text-2xl font-bold text-slate-900 dark:text-white">
                {d.scheduling.pending}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Agendamentos pendentes</p>
              <div className="mt-1 flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-stapel font-semibold text-emerald-600">{d.scheduling.completedInPeriod}</span>
                concluídos
              </div>
            </div>
          </button>

          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md dark:border-slate-700 dark:bg-slate-900 sm:col-span-2 lg:col-span-1">
            <div className="p-4">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/10">
                  <Kanban className="h-4 w-4 text-violet-500" strokeWidth={2} />
                </div>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Funil CRM</p>
              <div className="mt-2 flex items-baseline justify-between gap-1 text-center">
                {[
                  { k: 'Novos', v: d.funnel.novos },
                  { k: 'Qualificados', v: d.funnel.qualificados },
                  { k: 'Negociação', v: d.funnel.negociacao },
                  { k: 'Ganhos', v: d.funnel.ganhos },
                  { k: 'Perdidos', v: d.funnel.perdidos },
                ].map((x) => (
                  <div key={x.k} className="min-w-0 flex-1">
                    <p className="font-stapel text-lg font-bold text-slate-900 dark:text-white">{x.v}</p>
                    <p className="mt-0.5 text-[9px] leading-tight text-slate-500 dark:text-slate-400">{x.k}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Gráfico mensagens + distribuição */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900 lg:col-span-2">
            <div className="p-5">
              <div className="mb-4">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Mensagens por dia</h3>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Acompanhe o volume diário de mensagens
                </p>
              </div>
              <MessageChart data={d.messagesByDay} />
            </div>
          </div>
          <DistributionCard
            sent={d.kpis.sent}
            received={d.kpis.received}
            failed={d.kpis.failed}
            sentPct={d.distribution.sentPct}
            receivedPct={d.distribution.receivedPct}
            failedPct={d.distribution.failedPct}
          />
        </div>

        {/* Funil barras + campanhas */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div className="p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Funil CRM</h3>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Distribuição dos contatos por etapa
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenKanban}
                  className="h-7 rounded-md px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Ver CRM
                </button>
              </div>
              <div className="h-[280px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={funnelBars} margin={{ top: 12, right: 8, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: '#64748b' }}
                      tickLine={false}
                      axisLine={{ stroke: '#e2e8f0' }}
                      interval={0}
                      angle={-12}
                      textAnchor="end"
                      height={56}
                    />
                    <YAxis tick={{ fontSize: 10, fill: '#64748b' }} width={32} />
                    <Tooltip
                      cursor={{ fill: '#f8fafc' }}
                      contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }}
                    />
                    <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                      {funnelBars.map((e) => (
                        <Cell key={e.name} fill={e.fill} />
                      ))}
                      <LabelList dataKey="value" position="top" className="fill-slate-600 text-xs font-bold" />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div className="p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    Campanhas Recentes
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Últimas 5 campanhas</p>
                </div>
                <button
                  type="button"
                  onClick={onOpenCampaigns}
                  className="h-7 rounded-md px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Ver todas
                </button>
              </div>
              {hasCampaigns ? (
                <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
                  {d.campaigns.slice(0, 5).map((c) => (
                    <li key={c.id} className="py-2 font-medium text-slate-800 dark:text-slate-200">
                      {c.name}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex h-[260px] flex-col items-center justify-center text-center">
                  <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800">
                    <Zap className="h-7 w-7 text-slate-400" strokeWidth={2} />
                  </div>
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-300">Nenhuma campanha criada</p>
                  <p className="mt-1 max-w-[220px] text-xs text-slate-500 dark:text-slate-400">
                    Crie sua primeira campanha para enviar mensagens em massa aos seus contatos.
                  </p>
                  <button
                    type="button"
                    onClick={onNewCampaign}
                    className="mt-4 inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 transition-all hover:-translate-y-px hover:bg-slate-50 hover:shadow-sm dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <Send className="h-3.5 w-3.5" strokeWidth={2} />
                    Criar campanha
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* CSAT */}
        <CSATCard average={d.csat.average} totalRatings={d.csat.totalRatings} byScore={d.csat.byScore} />
      </div>
    </div>
  );
}
