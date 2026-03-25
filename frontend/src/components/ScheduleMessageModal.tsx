import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X, Calendar, Clock, MessageSquare, Bot, Info, Search } from 'lucide-react';
import { API_URL, authHeaders } from '../config';
import { useSettings, type DateFormatSetting } from '../context/SettingsContext';
import { BrDateInput, isoToLocalized, parseLocalizedDateToIso } from './BrDateInput';
import { ScheduleTimeField } from './ScheduleTimeField';

/** Data local no formato das Configurações Gerais (pt-BR: dd/MM/yyyy). */
function formatDateLocalized(d: Date, dateFormat: DateFormatSetting): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  if (dateFormat === 'MM/DD/YYYY') return `${mm}/${dd}/${yyyy}`;
  return `${dd}/${mm}/${yyyy}`;
}

function addDays(base: Date, n: number): Date {
  const x = new Date(base);
  x.setDate(x.getDate() + n);
  return x;
}

function getNextWeekday(weekday: number): Date {
  const d = new Date();
  for (let i = 1; i <= 14; i++) {
    const test = addDays(d, i);
    if (test.getDay() === weekday) return test;
  }
  return addDays(d, 7);
}

/** Data/hora local → ISO (para payload). */
function localizedDateAndTimeToIso(
  localizedDate: string,
  timeHHmm: string,
  dateFormat: DateFormatSetting,
): string {
  const isoDate = parseLocalizedDateToIso(localizedDate, dateFormat);
  if (!isoDate || !timeHHmm) return '';
  const [h, m] = timeHHmm.split(':').map((s) => parseInt(s, 10));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return '';
  const d = new Date(`${isoDate}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`);
  return d.toISOString();
}

const SCHEDULE_QUICK_OPTIONS: { id: string; label: string; getDate: () => Date }[] = [
  { id: 'amanha', label: 'Amanhã', getDate: () => addDays(new Date(), 1) },
  { id: 'terca', label: 'Terça-feira', getDate: () => getNextWeekday(2) },
  { id: 'quarta', label: 'Quarta-feira', getDate: () => getNextWeekday(3) },
  { id: 'semana', label: 'Em uma semana', getDate: () => addDays(new Date(), 7) },
  { id: 'mes', label: 'Em um mês', getDate: () => addDays(new Date(), 30) },
];

export type ScheduleMessagePayload = {
  target_type: 'template' | 'chatbot';
  target_id: number;
  /** ISO 8601 */
  scheduled_at: string;
  schedule_date_br: string;
  schedule_time: string;
  quick_date_option_id: string | null;
  is_custom_date: boolean;
  channel_instance_id: string | null;
  team_id: number | null;
  hidden_chat: boolean;
};

export type ScheduleMessageModalProps = {
  open: boolean;
  onClose: () => void;
  activeChat: {
    contact: { id: number; name: string; phone: string; profilePicUrl?: string };
    instanceId?: string;
  } | null;
  /** Chamado após POST bem-sucedido (payload completo). */
  onSchedule?: (payload: ScheduleMessagePayload) => void;
};

type TemplateRow = {
  id: number;
  name: string;
  templateType?: string;
  channelType?: string;
};

type FlowRow = {
  id: number;
  name: string;
  description?: string | null;
};

type InstanceOption = { id?: string; name?: string; phone?: string; [k: string]: unknown };
type TeamOption = { id: number; name: string };

/**
 * Fluxo: Etapa 1 (data/hora + canal/equipe + tipo) → Etapa 2 (lista pesquisável: templates ou fluxos chatbot).
 */
export function ScheduleMessageModal({ open, onClose, activeChat, onSchedule }: ScheduleMessageModalProps) {
  const { formatAppDateTime, settings } = useSettings();
  /** Sempre o `timeFormat` global (preview em Configurações Gerais reflete na hora). */
  const use24 = settings.timeFormat === '24h';
  const [scheduleStep, setScheduleStep] = useState<1 | 2>(1);

  const [isCustomDate, setIsCustomDate] = useState(false);
  const [quickDateSelect, setQuickDateSelect] = useState('amanha');
  const [scheduleDate, setScheduleDate] = useState(() =>
    formatDateLocalized(addDays(new Date(), 1), 'DD/MM/YYYY'),
  );
  const [scheduleTime, setScheduleTime] = useState('08:00');
  const [sendType, setSendType] = useState<'template' | 'chatbot'>('template');
  const [isHiddenChat, setIsHiddenChat] = useState(false);

  const [instanceId, setInstanceId] = useState<string>('');
  const [teamId, setTeamId] = useState<number | ''>('');
  const [instances, setInstances] = useState<InstanceOption[]>([]);
  const [teams, setTeams] = useState<TeamOption[]>([]);
  const [teamsLoading, setTeamsLoading] = useState(false);

  const [listSearch, setListSearch] = useState('');
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [flows, setFlows] = useState<FlowRow[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [selectedTargetId, setSelectedTargetId] = useState<number | null>(null);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [scheduleSaveError, setScheduleSaveError] = useState<string | null>(null);

  const resetAll = useCallback(() => {
    setScheduleStep(1);
    setQuickDateSelect('amanha');
    setScheduleDate(formatDateLocalized(addDays(new Date(), 1), settings.dateFormat));
    setScheduleTime('08:00');
    setIsCustomDate(false);
    setSendType('template');
    setIsHiddenChat(false);
    setInstanceId('');
    setTeamId('');
    setListSearch('');
    setTemplates([]);
    setFlows([]);
    setLoadingList(false);
    setSelectedTargetId(null);
    setSavingSchedule(false);
    setScheduleSaveError(null);
  }, [settings.dateFormat]);

  useEffect(() => {
    if (!open) return;
    resetAll();
  }, [open, resetAll]);

  /** Se o formato de data mudar nas Configurações Gerais com o modal aberto, reformatar o valor. */
  const prevDateFormatRef = useRef(settings.dateFormat);
  useEffect(() => {
    if (prevDateFormatRef.current === settings.dateFormat) return;
    const oldFmt = prevDateFormatRef.current;
    prevDateFormatRef.current = settings.dateFormat;
    setScheduleDate((sd) => {
      const iso = parseLocalizedDateToIso(sd, oldFmt);
      return iso ? isoToLocalized(iso, settings.dateFormat) : sd;
    });
  }, [settings.dateFormat]);

  /** Carrega instâncias e equipes quando o modal abre. */
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setTeamsLoading(true);
    Promise.all([
      fetch(`${API_URL}/chat/instances`, { headers: authHeaders(false) }).then((r) => r.json()),
      fetch(`${API_URL}/chat/teams/mine`, { headers: authHeaders(false) }).then((r) =>
        r.ok ? r.json() : [],
      ),
    ])
      .then(([inst, tm]) => {
        if (cancelled) return;
        const instArr = Array.isArray(inst) ? inst : [];
        setInstances(instArr);
        const tArr = Array.isArray(tm)
          ? tm
              .map((t: any) => ({ id: Number(t.id), name: String(t.name ?? '') }))
              .filter((t: TeamOption) => Number.isFinite(t.id) && t.name)
          : [];
        setTeams(tArr);
        if (activeChat?.instanceId && instArr.some((i: any) => String(i?.id ?? i?.instanceId) === String(activeChat.instanceId))) {
          setInstanceId(String(activeChat.instanceId));
        } else if (instArr[0]) {
          const first = instArr[0] as any;
          setInstanceId(String(first?.id ?? first?.instanceId ?? ''));
        }
        if (tArr[0]) setTeamId(tArr[0].id);
        else setTeamId('');
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setTeamsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, activeChat?.instanceId]);

  /** Etapa 2: busca templates ou fluxos. */
  useEffect(() => {
    if (!open || scheduleStep !== 2) return;
    let cancelled = false;
    setLoadingList(true);
    setSelectedTargetId(null);
    const url =
      sendType === 'template'
        ? `${API_URL}/chat/templates`
        : `${API_URL}/chat/chatbots/flows`;
    fetch(url, { headers: authHeaders(false) })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (cancelled) return;
        if (sendType === 'template') {
          setTemplates(Array.isArray(data) ? data : []);
          setFlows([]);
        } else {
          setFlows(Array.isArray(data) ? data : []);
          setTemplates([]);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTemplates([]);
          setFlows([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingList(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, scheduleStep, sendType]);

  const filteredTemplates = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    if (!q) return templates;
    return templates.filter((t) => String(t.name ?? '').toLowerCase().includes(q));
  }, [templates, listSearch]);

  const filteredFlows = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    if (!q) return flows;
    return flows.filter(
      (f) =>
        String(f.name ?? '').toLowerCase().includes(q) ||
        String(f.description ?? '').toLowerCase().includes(q),
    );
  }, [flows, listSearch]);

  /** Pré-visualização no fuso e formato de hora das configurações gerais. */
  const scheduledPreview = useMemo(() => {
    const iso = parseLocalizedDateToIso(scheduleDate, settings.dateFormat);
    if (!iso || !scheduleTime) return null;
    const d = new Date(`${iso}T${scheduleTime}:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }, [scheduleDate, scheduleTime, settings.dateFormat]);

  if (!open) return null;

  const buildPayload = (): ScheduleMessagePayload | null => {
    if (selectedTargetId == null) return null;
    const scheduled_at = localizedDateAndTimeToIso(scheduleDate, scheduleTime, settings.dateFormat);
    if (!scheduled_at) return null;
    return {
      target_type: sendType,
      target_id: selectedTargetId,
      scheduled_at,
      schedule_date_br: scheduleDate,
      schedule_time: scheduleTime,
      quick_date_option_id: isCustomDate ? null : quickDateSelect,
      is_custom_date: isCustomDate,
      channel_instance_id: instanceId || null,
      team_id: teamId === '' ? null : Number(teamId),
      hidden_chat: isHiddenChat,
    };
  };

  const handleAgendar = async () => {
    const p = buildPayload();
    if (!p) return;
    const cid = activeChat?.contact?.id;
    if (cid == null || !Number.isFinite(Number(cid))) {
      setScheduleSaveError('Contato inválido para agendamento.');
      return;
    }
    setScheduleSaveError(null);
    setSavingSchedule(true);
    try {
      const res = await fetch(`${API_URL}/chat/scheduled-messages`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          contactId: Number(cid),
          scheduledAt: p.scheduled_at,
          targetType: p.target_type,
          targetId: p.target_id,
          metadata: {
            schedule_date_br: p.schedule_date_br,
            schedule_time: p.schedule_time,
            quick_date_option_id: p.quick_date_option_id,
            is_custom_date: p.is_custom_date,
            channel_instance_id: p.channel_instance_id,
            team_id: p.team_id,
            hidden_chat: p.hidden_chat,
          },
        }),
      });
      if (!res.ok) {
        const t = await res.text().catch(() => '');
        throw new Error(t || `Erro ${res.status}`);
      }
      onSchedule?.(p);
      onClose();
    } catch (e) {
      setScheduleSaveError(e instanceof Error ? e.message : 'Falha ao agendar.');
    } finally {
      setSavingSchedule(false);
    }
  };

  const step2Title =
    sendType === 'template' ? 'Selecione o modelo de mensagem' : 'Selecione o fluxo de chatbot';

  const instanceLabel = (i: InstanceOption) => {
    const id = String(i?.id ?? i?.instanceId ?? '');
    const name = String(i?.name ?? 'Canal');
    const phone = i?.phone != null ? String(i.phone) : '';
    return phone ? `WhatsApp · ${id || name} · ${phone}` : `WhatsApp · ${id || name}`;
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[300] flex items-center justify-center p-4 animate-in fade-in duration-200 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 w-full max-w-3xl rounded-2xl shadow-2xl border border-slate-100 dark:border-slate-700 my-8 animate-in zoom-in-95 duration-200 flex flex-col max-h-[calc(100vh-4rem)]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-700 shrink-0">
          <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">Novo agendamento</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 bg-slate-50 p-1.5 rounded-full hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 min-h-0 relative">
          <div
            key={scheduleStep}
            className="space-y-8 animate-in fade-in slide-in-from-right-3 duration-300"
          >
            {scheduleStep === 1 && (
              <>
                <section>
                  <h4 className="font-semibold text-slate-800 mb-3">Escolha quando será o envio</h4>

                  {!isCustomDate ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                      {SCHEDULE_QUICK_OPTIONS.map((opt) => {
                        const selected = quickDateSelect === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setQuickDateSelect(opt.id);
                              setScheduleDate(formatDateLocalized(opt.getDate(), settings.dateFormat));
                            }}
                            className={`rounded-xl border-2 px-3 py-3 text-center text-sm font-medium transition-all duration-200 ease-in-out ${
                              selected
                                ? 'border-violet-600 text-violet-900 bg-violet-50 shadow-sm ring-1 ring-violet-200'
                                : 'border-slate-200 text-slate-600 bg-white hover:border-slate-300 hover:bg-slate-50/80'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-semibold text-slate-500 mb-1.5 block">Data *</label>
                        <div className="relative flex items-center">
                          <Calendar className="absolute left-3 w-4 h-4 text-emerald-600 pointer-events-none z-[1]" />
                          <BrDateInput
                            value={scheduleDate}
                            onChange={setScheduleDate}
                            dateFormat={settings.dateFormat}
                            className="pl-10"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-slate-500 mb-1.5 block">Horário *</label>
                        <div className="relative flex items-center">
                          <Clock className="absolute left-3 w-4 h-4 text-indigo-600 pointer-events-none z-[1]" />
                          <ScheduleTimeField
                            value={scheduleTime}
                            onChange={(v) => setScheduleTime(v)}
                            is24Hour={use24}
                            className={
                              use24
                                ? 'w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-500/25'
                                : 'pl-10 pr-2 py-1.5 rounded-xl border border-slate-200 bg-white'
                            }
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {scheduledPreview && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-4 px-0.5 leading-relaxed">
                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                        Fuso {settings.timezone} ({use24 ? '24h' : '12h'}
                        ):
                      </span>{' '}
                      <span className="font-mono tabular-nums">{formatAppDateTime(scheduledPreview)}</span>
                    </p>
                  )}

                  <div className="flex items-center justify-between mt-5 pt-4 border-t border-slate-100 dark:border-slate-700">
                    <span className="text-sm font-medium text-slate-600 dark:text-slate-300">Personalizar data e hora</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isCustomDate}
                      onClick={() => setIsCustomDate((v) => !v)}
                      className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${isCustomDate ? 'bg-violet-600' : 'bg-slate-200'}`}
                    >
                      <span
                        className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow transition-transform ${isCustomDate ? 'translate-x-5' : 'translate-x-0'}`}
                      />
                    </button>
                  </div>
                </section>

                <section>
                  <h4 className="font-semibold text-slate-800 mb-3">Canal e equipe</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-500 mb-1.5 block">Canal</label>
                      <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 focus-within:ring-2 focus-within:ring-violet-500/20">
                        <img src="/whatsapp.webp" alt="" className="w-5 h-5 object-contain shrink-0" />
                        <select
                          className="flex-1 bg-transparent text-sm font-medium text-slate-800 focus:outline-none cursor-pointer min-w-0"
                          value={instanceId}
                          onChange={(e) => setInstanceId(e.target.value)}
                        >
                          {instances.length === 0 ? (
                            <option value="">Carregando canais…</option>
                          ) : (
                            instances.map((i, idx) => {
                              const val = String((i as any)?.id ?? (i as any)?.instanceId ?? idx);
                              return (
                                <option key={val} value={val}>
                                  {instanceLabel(i)}
                                </option>
                              );
                            })
                          )}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-500 mb-1.5 block">
                        Equipe <span className="font-normal text-slate-400">(suas equipes)</span>
                      </label>
                      <select
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-500/20 cursor-pointer"
                        value={teamId === '' ? '' : String(teamId)}
                        onChange={(e) => setTeamId(e.target.value ? Number(e.target.value) : '')}
                      >
                        {teamsLoading && teams.length === 0 ? (
                          <option value="">Carregando equipes…</option>
                        ) : teams.length === 0 ? (
                          <option value="">Nenhuma equipe vinculada ao seu usuário</option>
                        ) : (
                          teams.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))
                        )}
                      </select>
                    </div>
                  </div>
                </section>

                <section>
                  <h4 className="font-semibold text-slate-800 mb-3">Tipo de envio</h4>
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => setSendType('template')}
                      className={`w-full flex items-center gap-4 p-4 rounded-xl border-2 text-left transition-all duration-200 ${
                        sendType === 'template'
                          ? 'border-violet-500 bg-violet-50/50 shadow-sm ring-1 ring-violet-100'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <span className="w-11 h-11 rounded-xl bg-pink-100 text-pink-600 flex items-center justify-center shrink-0">
                        <MessageSquare className="w-5 h-5" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-slate-800">Modelo de mensagem</p>
                        <p className="text-xs text-slate-500 mt-0.5">Use um modelo salvo para o disparo</p>
                      </div>
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          sendType === 'template' ? 'border-violet-600' : 'border-slate-300'
                        }`}
                      >
                        {sendType === 'template' && <span className="w-2.5 h-2.5 rounded-full bg-violet-600" />}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSendType('chatbot')}
                      className={`w-full flex items-center gap-4 p-4 rounded-xl border-2 text-left transition-all duration-200 ${
                        sendType === 'chatbot'
                          ? 'border-violet-500 bg-violet-50/50 shadow-sm ring-1 ring-violet-100'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <span className="w-11 h-11 rounded-xl bg-sky-100 text-sky-600 flex items-center justify-center shrink-0">
                        <Bot className="w-5 h-5" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-slate-800">Chatbot</p>
                        <p className="text-xs text-slate-500 mt-0.5">Inicie um fluxo automatizado no horário</p>
                      </div>
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          sendType === 'chatbot' ? 'border-violet-600' : 'border-slate-300'
                        }`}
                      >
                        {sendType === 'chatbot' && <span className="w-2.5 h-2.5 rounded-full bg-violet-600" />}
                      </div>
                    </button>
                  </div>

                  <div className="flex items-center justify-between mt-6 pt-4 border-t border-slate-100">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-slate-600">Atendimento oculto</span>
                      <div className="group relative inline-flex">
                        <Info className="w-4 h-4 text-slate-400 hover:text-slate-600 cursor-help" />
                        <div className="hidden group-hover:block absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 p-2 bg-slate-800 text-white text-xs rounded shadow-lg z-[500] leading-relaxed">
                          Após o disparo de uma mensagem, o atendimento ficará oculto até que o contato responda.
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isHiddenChat}
                      onClick={() => setIsHiddenChat((v) => !v)}
                      className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${isHiddenChat ? 'bg-violet-600' : 'bg-slate-200'}`}
                    >
                      <span
                        className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow transition-transform ${isHiddenChat ? 'translate-x-5' : 'translate-x-0'}`}
                      />
                    </button>
                  </div>
                </section>
              </>
            )}

            {scheduleStep === 2 && (
              <section className="pb-2">
                <h4 className="font-semibold text-slate-800 mb-3">{step2Title}</h4>
                <div className="relative mb-4">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <input
                    type="search"
                    value={listSearch}
                    onChange={(e) => setListSearch(e.target.value)}
                    placeholder="Buscar por nome…"
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-300 transition-all"
                  />
                </div>

                <div className="rounded-xl border border-slate-200 overflow-hidden max-h-[min(360px,45vh)] overflow-y-auto">
                  {loadingList ? (
                    <div className="p-8 text-center text-sm text-slate-500">Carregando…</div>
                  ) : sendType === 'template' ? (
                    filteredTemplates.length === 0 ? (
                      <div className="p-8 text-center text-sm text-slate-500">
                        Nenhum modelo encontrado.
                      </div>
                    ) : (
                      <ul className="divide-y divide-slate-100">
                        {filteredTemplates.map((t) => {
                          const sel = selectedTargetId === t.id;
                          return (
                            <li key={t.id}>
                              <button
                                type="button"
                                onClick={() => setSelectedTargetId(t.id)}
                                className={`w-full text-left px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 transition-all duration-200 ease-in-out cursor-pointer ${
                                  sel
                                    ? 'bg-violet-50 border-l-4 border-l-violet-600'
                                    : 'hover:bg-slate-50 border-l-4 border-l-transparent'
                                }`}
                              >
                                <span className="font-semibold text-slate-800 truncate">{t.name}</span>
                                <span className="text-xs text-slate-500 shrink-0">
                                  {t.templateType ? `${t.templateType}` : ''}
                                  {t.channelType ? ` · ${t.channelType}` : ''}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )
                  ) : filteredFlows.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      Nenhum fluxo de chatbot encontrado.
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {filteredFlows.map((f) => {
                        const sel = selectedTargetId === f.id;
                        return (
                          <li key={f.id}>
                            <button
                              type="button"
                              onClick={() => setSelectedTargetId(f.id)}
                              className={`w-full text-left px-4 py-3 flex flex-col gap-0.5 transition-all duration-200 ease-in-out cursor-pointer ${
                                sel
                                  ? 'bg-violet-50 border-l-4 border-l-violet-600'
                                  : 'hover:bg-slate-50 border-l-4 border-l-transparent'
                              }`}
                            >
                              <span className="font-semibold text-slate-800">{f.name}</span>
                              {f.description ? (
                                <span className="text-xs text-slate-500 line-clamp-2">{f.description}</span>
                              ) : null}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </section>
            )}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-100 shrink-0 flex flex-col gap-2">
          {scheduleSaveError && scheduleStep === 2 && (
            <p className="text-sm text-red-600 text-right">{scheduleSaveError}</p>
          )}
          <div className="flex justify-end items-center gap-3">
            {scheduleStep > 1 && (
              <button
                type="button"
                onClick={() => {
                  setScheduleStep(1);
                  setListSearch('');
                  setSelectedTargetId(null);
                  setScheduleSaveError(null);
                }}
                className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-medium px-4 py-2 rounded-lg transition-all"
              >
                Voltar
              </button>
            )}
            {scheduleStep === 1 ? (
              <button
                type="button"
                onClick={() => setScheduleStep(2)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg px-4 py-2 transition-all"
              >
                Próximo
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleAgendar()}
                disabled={selectedTargetId == null || savingSchedule}
                className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-lg px-4 py-2 transition-all"
              >
                {savingSchedule ? 'Salvando…' : 'Agendar'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Alias do nome de arquivo pedido na spec. */
export const ScheduleModal = ScheduleMessageModal;
