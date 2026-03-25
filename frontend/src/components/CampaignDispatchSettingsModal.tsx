import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

export type ActiveConversationBehavior =
  | 'during'
  | 'skip'
  | 'after1h'
  | 'after2h'
  | 'after_close';

export type DispatchSettings = {
  randomInterval: boolean;
  intervalValue: number;
  intervalUnit: 'segundos' | 'minutos' | 'horas';
  restrictDays: boolean;
  allowedDaysMode: 'todos' | 'custom';
  /** 0 = domingo … 6 = sábado */
  customDays: number[];
  restrictTimes: boolean;
  timeStart: string;
  timeEnd: string;
  useDeadline: boolean;
  deadlineDate: string;
  deadlineTime: string;
  timezoneLabel: string;
  activeConversation: ActiveConversationBehavior;
};

export const DEFAULT_DISPATCH_SETTINGS: DispatchSettings = {
  randomInterval: false,
  intervalValue: 2,
  intervalUnit: 'segundos',
  restrictDays: true,
  allowedDaysMode: 'todos',
  customDays: [0, 1, 2, 3, 4, 5, 6],
  restrictTimes: true,
  timeStart: '08:00',
  timeEnd: '18:00',
  useDeadline: true,
  deadlineDate: '2026-03-26',
  deadlineTime: '23:59',
  timezoneLabel: 'Amazonas (-4 horas)',
  activeConversation: 'after1h',
};

const DAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const DAYS_LONG = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex items-center gap-2 cursor-pointer select-none text-sm text-slate-700">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-10 h-5 rounded-full transition-colors shrink-0 ${
          checked ? 'bg-violet-600' : 'bg-slate-300'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : ''
          }`}
        />
      </button>
      {label}
    </label>
  );
}

type Props = {
  open: boolean;
  initial: DispatchSettings;
  onClose: () => void;
  onSave: (s: DispatchSettings) => void;
};

export function CampaignDispatchSettingsModal({ open, initial, onClose, onSave }: Props) {
  const [d, setD] = useState<DispatchSettings>(initial);

  useEffect(() => {
    if (open) setD({ ...initial });
  }, [open, initial]);

  if (!open) return null;

  const toggleDay = (idx: number) => {
    setD((prev) => {
      const has = prev.customDays.includes(idx);
      const customDays = has
        ? prev.customDays.filter((x) => x !== idx)
        : [...prev.customDays, idx].sort((a, b) => a - b);
      return { ...prev, customDays, allowedDaysMode: 'custom' };
    });
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/45">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 shrink-0">
          <h2 className="text-lg font-bold text-slate-800">Configurações de disparo</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-100 text-slate-500"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6 text-sm">
          <section>
            <h3 className="font-bold text-slate-800 mb-3">Intervalo entre disparos</h3>
            <div className="space-y-3 pl-0.5">
              <Toggle
                checked={d.randomInterval}
                onChange={(v) => setD((p) => ({ ...p, randomInterval: v }))}
                label="Intervalo aleatório"
              />
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-slate-600">Tempo do intervalo</span>
                <input
                  type="number"
                  min={1}
                  value={d.intervalValue}
                  onChange={(e) =>
                    setD((p) => ({ ...p, intervalValue: Math.max(1, Number(e.target.value) || 1) }))
                  }
                  className="w-16 h-9 px-2 rounded-lg border border-slate-200 text-center"
                />
                <select
                  value={d.intervalUnit}
                  onChange={(e) =>
                    setD((p) => ({
                      ...p,
                      intervalUnit: e.target.value as DispatchSettings['intervalUnit'],
                    }))
                  }
                  className="h-9 px-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="segundos">segundos</option>
                  <option value="minutos">minutos</option>
                  <option value="horas">horas</option>
                </select>
              </div>
            </div>
          </section>

          <section className="border-t border-slate-100 pt-5">
            <h3 className="font-bold text-slate-800 mb-3">Dias e horários de envio</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <Toggle
                  checked={d.restrictDays}
                  onChange={(v) => setD((p) => ({ ...p, restrictDays: v }))}
                  label="Restringir dias de envio"
                />
                {d.restrictDays && (
                  <>
                    <label className="block text-xs font-semibold text-slate-500">Dias permitidos</label>
                    <select
                      value={d.allowedDaysMode}
                      onChange={(e) =>
                        setD((p) => ({
                          ...p,
                          allowedDaysMode: e.target.value as 'todos' | 'custom',
                          customDays:
                            e.target.value === 'todos' ? [0, 1, 2, 3, 4, 5, 6] : p.customDays,
                        }))
                      }
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white"
                    >
                      <option value="todos">Todos os dias</option>
                      <option value="custom">Personalizado</option>
                    </select>
                    {d.allowedDaysMode === 'custom' && (
                      <div className="flex flex-col gap-2 max-h-40 overflow-y-auto border border-slate-100 rounded-lg p-2">
                        {DAYS_LONG.map((label, idx) => (
                          <label key={label} className="flex items-center gap-2 cursor-pointer text-sm">
                            <input
                              type="checkbox"
                              checked={d.customDays.includes(idx)}
                              onChange={() => toggleDay(idx)}
                              className="rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                            />
                            {label}
                          </label>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
              <div className="space-y-3">
                <Toggle
                  checked={d.restrictTimes}
                  onChange={(v) => setD((p) => ({ ...p, restrictTimes: v }))}
                  label="Restringir horários de envio"
                />
                {d.restrictTimes && (
                  <div className="space-y-2">
                    <div>
                      <label className="text-xs font-semibold text-slate-500">Horário inicial</label>
                      <input
                        type="time"
                        value={d.timeStart}
                        onChange={(e) => setD((p) => ({ ...p, timeStart: e.target.value }))}
                        className="w-full h-10 px-3 rounded-lg border border-slate-200 mt-0.5"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-500">Horário final</label>
                      <input
                        type="time"
                        value={d.timeEnd}
                        onChange={(e) => setD((p) => ({ ...p, timeEnd: e.target.value }))}
                        className="w-full h-10 px-3 rounded-lg border border-slate-200 mt-0.5"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          <section className="border-t border-slate-100 pt-5">
            <h3 className="font-bold text-slate-800 mb-3">Data limite</h3>
            <Toggle
              checked={d.useDeadline}
              onChange={(v) => setD((p) => ({ ...p, useDeadline: v }))}
              label="Definir data e hora limite para o disparo"
            />
            {d.useDeadline && (
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500">Data limite</label>
                  <input
                    type="date"
                    value={d.deadlineDate}
                    onChange={(e) => setD((p) => ({ ...p, deadlineDate: e.target.value }))}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500">Horário limite</label>
                  <input
                    type="time"
                    value={d.deadlineTime}
                    onChange={(e) => setD((p) => ({ ...p, deadlineTime: e.target.value }))}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 mt-0.5"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-500">Fuso horário</label>
                  <select
                    value={d.timezoneLabel}
                    onChange={(e) => setD((p) => ({ ...p, timezoneLabel: e.target.value }))}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 mt-0.5 bg-white"
                  >
                    <option>Amazonas (-4 horas)</option>
                    <option>Brasília (-3 horas)</option>
                    <option>Fernando de Noronha (-2 horas)</option>
                  </select>
                </div>
              </div>
            )}
          </section>

          <section className="border-t border-slate-100 pt-5">
            <h3 className="font-bold text-slate-800 mb-1">Conversas em andamento</h3>
            <p className="text-slate-500 text-xs mb-3">
              O que fazer quando o contato já estiver em uma conversa ativa?
            </p>
            <div className="space-y-0 divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
              {(
                [
                  {
                    id: 'during' as const,
                    title: 'Disparar em conversas durante o andamento',
                    desc: 'Contatos em conversas ativas receberão mensagens durante a conversa.',
                  },
                  {
                    id: 'skip' as const,
                    title: 'Não disparar para este contato',
                    desc: 'Contatos em conversas ativas serão ignorados neste disparo.',
                  },
                  {
                    id: 'after1h' as const,
                    title: 'Disparar após 1 hora da última mensagem',
                    desc: 'A mensagem será enviada 1 hora após a última interação do contato.',
                  },
                  {
                    id: 'after2h' as const,
                    title: 'Disparar após 2 horas da última mensagem',
                    desc: 'A mensagem será enviada 2 horas após a última interação do contato.',
                  },
                  {
                    id: 'after_close' as const,
                    title: 'Disparar após a conclusão da conversa',
                    desc: 'A mensagem será enviada após a conclusão da conversa, desde que ocorra dentro do período do disparo.',
                  },
                ] as const
              ).map((opt) => (
                <label
                  key={opt.id}
                  className="flex gap-3 p-3 cursor-pointer hover:bg-slate-50/80 has-[:checked]:bg-emerald-50/50"
                >
                  <input
                    type="radio"
                    name="activeConv"
                    checked={d.activeConversation === opt.id}
                    onChange={() => setD((p) => ({ ...p, activeConversation: opt.id }))}
                    className="mt-1 text-violet-600 focus:ring-violet-500"
                  />
                  <span>
                    <span className="font-semibold text-slate-800 block">{opt.title}</span>
                    <span className="text-slate-500 text-xs leading-snug">{opt.desc}</span>
                  </span>
                </label>
              ))}
            </div>
          </section>
        </div>

        <div className="flex justify-end gap-2 px-5 py-4 border-t border-slate-100 shrink-0 bg-white">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-5 rounded-xl border border-violet-200 text-violet-700 text-sm font-semibold hover:bg-violet-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onSave(d)}
            className="h-10 px-5 rounded-xl bg-violet-600 text-white text-sm font-semibold hover:bg-violet-700"
          >
            Definir
          </button>
        </div>
      </div>
    </div>
  );
}

export function formatDispatchSummaryDays(s: DispatchSettings): string {
  if (!s.restrictDays) return 'Qualquer dia';
  if (s.allowedDaysMode === 'todos') return DAYS_SHORT.join(', ');
  if (!s.customDays.length) return '—';
  return s.customDays.map((i) => DAYS_SHORT[i]).join(', ');
}

export function formatDispatchDeadline(s: DispatchSettings): string {
  if (!s.useDeadline) return 'Sem limite';
  const [y, m, d] = s.deadlineDate.split('-');
  if (!y || !m || !d) return '—';
  return `${d}/${m}/${y} ${s.deadlineTime}`;
}

export function formatDispatchInterval(s: DispatchSettings): string {
  if (s.randomInterval) return 'aleatório';
  const v = s.intervalValue;
  const u = s.intervalUnit;
  if (u === 'segundos') return v === 1 ? 'de 1 segundo' : `de ${v} segundos`;
  if (u === 'minutos') return v === 1 ? 'de 1 minuto' : `de ${v} minutos`;
  return v === 1 ? 'de 1 hora' : `de ${v} horas`;
}

export function formatDispatchActiveConv(s: DispatchSettings): string {
  switch (s.activeConversation) {
    case 'during':
      return 'durante conversa ativa';
    case 'skip':
      return 'não disparar se em atendimento';
    case 'after1h':
      return 'após 1 hr da última mensagem';
    case 'after2h':
      return 'após 2 hrs da última mensagem';
    case 'after_close':
      return 'após conclusão da conversa';
    default:
      return '—';
  }
}
