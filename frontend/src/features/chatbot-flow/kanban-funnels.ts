/** Colunas do funil CRM (alinhado ao Kanban do produto). */
export const KANBAN_FUNNELS = [
  { id: 'new', title: 'Novos' },
  { id: 'in_progress', title: 'Em Atendimento' },
  { id: 'waiting', title: 'Aguardando' },
  { id: 'finished', title: 'Finalizados' },
] as const;

export type KanbanColumnId = (typeof KANBAN_FUNNELS)[number]['id'];
