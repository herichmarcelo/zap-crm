/** Fases padrão do funil (ordem = coluna do Kanban conceitual). */
export const FUNNEL_PHASES = [
  { key: 'base_zero', label: '0. Base Zero', shortLabel: 'Base Zero', order: 0 },
  { key: 'apresentacao_agendada', label: '1. Apresentação Agendada', shortLabel: 'Apresentação Agendada', order: 1 },
  { key: 'apresentacao_realizada', label: '2. Apresentação Realizada', shortLabel: 'Apresentação Realizada', order: 2 },
  { key: 'proposta', label: '3. Proposta', shortLabel: 'Proposta', order: 3 },
  { key: 'negociacao', label: '4. Negociação', shortLabel: 'Negociação', order: 4 },
  { key: 'fechamento', label: '5. Fechamento', shortLabel: 'Fechamento', order: 5 },
  { key: 'automacao', label: '6. Automação', shortLabel: 'Automação', order: 6 },
] as const;

export type FunnelPhaseKey = (typeof FUNNEL_PHASES)[number]['key'];

export const DEFAULT_PHASE_KEY: FunnelPhaseKey = 'base_zero';

export function phaseLabelByKey(key: string | undefined): string {
  const k = String(key ?? '').trim();
  if (!k) return '—';
  const row = FUNNEL_PHASES.find((p) => p.key === k);
  if (row) return row.shortLabel;
  return k;
}
