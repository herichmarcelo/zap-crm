/** Alinhado ao backend `FUNNEL_PHASES` — manter keys iguais. */
export const FUNNEL_PHASES = [
  { key: 'base_zero', label: '0. Base Zero', shortLabel: 'Base Zero' },
  { key: 'apresentacao_agendada', label: '1. Apresentação Agendada', shortLabel: 'Apresentação Agendada' },
  { key: 'apresentacao_realizada', label: '2. Apresentação Realizada', shortLabel: 'Apresentação Realizada' },
  { key: 'proposta', label: '3. Proposta', shortLabel: 'Proposta' },
  { key: 'negociacao', label: '4. Negociação', shortLabel: 'Negociação' },
  { key: 'fechamento', label: '5. Fechamento', shortLabel: 'Fechamento' },
  { key: 'automacao', label: '6. Automação', shortLabel: 'Automação' },
] as const;

export type PanelItemDto = {
  id: number;
  title: string;
  description: string | null;
  dueDate: string | null;
  assigneeId: number | null;
  assigneeName: string | null;
  contactId: number;
  value: number;
  tags: { text: string; color: string }[];
  panelId: string;
  phaseKey: string;
  phaseName: string;
  createdAt: string;
};

export const FUNNEL_BOARDS = [
  { id: 'Funil Comercial', name: 'Funil Comercial', color: 'text-indigo-500', bg: 'bg-indigo-50', description: 'Pipeline comercial e oportunidades.' },
  { id: 'Minhas Tarefas', name: 'Minhas Tarefas', color: 'text-emerald-500', bg: 'bg-emerald-50', description: 'Gerencie aqui suas tarefas.' },
  { id: 'Pós-Venda', name: 'Pós-Venda', color: 'text-amber-500', bg: 'bg-amber-50', description: 'Acompanhamento pós-venda.' },
] as const;

export function formatPanelCurrency(value: number): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return 'R$ 0,00';
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function panelPublicId(item: PanelItemDto): string {
  const prefix = item.panelId.replace(/\s+/g, '').slice(0, 2).toUpperCase() || 'TK';
  return `${prefix}-${item.id}`;
}
