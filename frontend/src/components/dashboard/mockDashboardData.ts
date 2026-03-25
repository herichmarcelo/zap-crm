import type { DashboardSummary } from '../../types/dashboard';

function periodRange(periodDays: number): { startDate: string; endDate: string; messagesByDay: DashboardSummary['messagesByDay'] } {
  const end = new Date();
  const start = new Date(end);
  start.setDate(start.getDate() - (periodDays - 1));
  const pad = (n: number) => String(n).padStart(2, '0');
  const toYmd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const messagesByDay: DashboardSummary['messagesByDay'] = [];
  for (let i = 0; i < periodDays; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    messagesByDay.push({ date: toYmd(d), sent: 0, received: 0 });
  }
  return { startDate: toYmd(start), endDate: toYmd(end), messagesByDay };
}

/** Estrutura válida com zeros (erro de API / sem dados). */
export function emptyDashboardSummary(periodDays: number): DashboardSummary {
  const { startDate, endDate, messagesByDay } = periodRange(periodDays);
  return {
    periodDays,
    range: { startDate, endDate },
    kpis: { sent: 0, received: 0, failed: 0, aiConversations: 0, instances: 0 },
    contacts: { total: 0, newInPeriod: 0 },
    scheduling: { pending: 0, completedInPeriod: 0 },
    funnel: { novos: 0, qualificados: 0, negociacao: 0, ganhos: 0, perdidos: 0 },
    attendanceCards: { pendingBefore: 0, newInPeriod: 0, completedInPeriod: 0, pendingAfter: 0 },
    messagesByDay,
    distribution: { total: 0, sentPct: 0, receivedPct: 0, failedPct: 0 },
    csat: { average: null, totalRatings: 0, byScore: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } },
    campaigns: [],
  };
}

/** Dados de demonstração quando a API não está disponível (ex.: sem token). */
export function mockDashboardSummary(periodDays: number): DashboardSummary {
  const { startDate, endDate, messagesByDay: baseDays } = periodRange(periodDays);
  const messagesByDay = baseDays.map((row, i) => {
    const tail = i >= periodDays - 3;
    return {
      ...row,
      sent: tail ? 12 + i : 0,
      received: tail ? 8 + Math.floor(i / 2) : 0,
    };
  });

  const sent = 52;
  const received = 28;
  const failed = 0;
  const t = sent + received + failed || 1;

  return {
    periodDays,
    range: { startDate, endDate },
    kpis: {
      sent,
      received,
      failed,
      aiConversations: 0,
      instances: 0,
    },
    contacts: { total: 10, newInPeriod: 10 },
    scheduling: { pending: 0, completedInPeriod: 0 },
    funnel: { novos: 0, qualificados: 0, negociacao: 0, ganhos: 0, perdidos: 0 },
    attendanceCards: { pendingBefore: 0, newInPeriod: 0, completedInPeriod: 0, pendingAfter: 0 },
    messagesByDay,
    distribution: {
      total: sent + received + failed,
      sentPct: Math.round((sent / t) * 1000) / 10,
      receivedPct: Math.round((received / t) * 1000) / 10,
      failedPct: 0,
    },
    csat: {
      average: 1,
      totalRatings: 1,
      byScore: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 1 },
    },
    campaigns: [],
  };
}
