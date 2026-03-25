/** Resposta de `GET /dashboard/summary?days=` */
export type DashboardSummary = {
  periodDays: number;
  range: { startDate: string; endDate: string };
  kpis: {
    sent: number;
    received: number;
    failed: number;
    aiConversations: number;
    instances: number;
  };
  contacts: { total: number; newInPeriod: number };
  scheduling: { pending: number; completedInPeriod: number };
  funnel: {
    novos: number;
    qualificados: number;
    negociacao: number;
    ganhos: number;
    perdidos: number;
  };
  attendanceCards: {
    pendingBefore: number;
    newInPeriod: number;
    completedInPeriod: number;
    pendingAfter: number;
  };
  messagesByDay: Array<{ date: string; sent: number; received: number }>;
  distribution: {
    total: number;
    sentPct: number;
    receivedPct: number;
    failedPct: number;
  };
  csat: {
    average: number | null;
    totalRatings: number;
    byScore: Record<1 | 2 | 3 | 4 | 5, number>;
  };
  campaigns: Array<{ id: string; name: string; createdAt: string }>;
};

export type DashboardPeriod = 1 | 7 | 14 | 30;
