import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { API_URL } from '../config';
import {
  CampaignAudienceModal,
  type CampaignAudienceApply,
} from '../components/CampaignAudienceModal';
import {
  CampaignDispatchSettingsModal,
  DEFAULT_DISPATCH_SETTINGS,
  formatDispatchActiveConv,
  formatDispatchDeadline,
  formatDispatchInterval,
  formatDispatchSummaryDays,
  type DispatchSettings,
} from '../components/CampaignDispatchSettingsModal';
import {
  CampaignMessageTemplateModal,
  defaultCampaignTemplates,
  type MessageTemplateRecord,
} from '../components/CampaignMessageTemplateModal';

type CampaignNewProps = {
  onCancel: () => void;
};

function FieldCheck({ ok }: { ok: boolean }) {
  return (
    <CheckCircle2
      className={`w-5 h-5 shrink-0 mt-2 ${ok ? 'text-emerald-500' : 'text-slate-200'}`}
      strokeWidth={2}
    />
  );
}

function formatInstancePhoneBadge(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  const d = digits.startsWith('55') && digits.length > 4 ? digits.slice(2) : digits;
  if (d.length >= 10) {
    const dd = d.slice(0, 2);
    const rest = d.slice(2);
    const last4 = rest.slice(-4);
    const mid = rest.slice(0, -4);
    if (mid) return `(${dd}) ${mid}-${last4}`;
    return `(${dd}) ${rest}`;
  }
  if (raw && raw.length < 20) return raw;
  return '—';
}

export const CampaignNew = ({ onCancel }: CampaignNewProps) => {
  const [teams, setTeams] = useState<any[]>([]);
  const [instances, setInstances] = useState<any[]>([]);

  const [name, setName] = useState('');
  const [teamId, setTeamId] = useState('');
  const [instanceId, setInstanceId] = useState('');
  const [chatbot, setChatbot] = useState('desabilitado');
  const [startMode, setStartMode] = useState('agora');
  const [scheduledStart, setScheduledStart] = useState<Date | null>(null);
  const [dispatchSettings, setDispatchSettings] = useState<DispatchSettings>(
    () => ({ ...DEFAULT_DISPATCH_SETTINGS }),
  );
  const [dispatchModalOpen, setDispatchModalOpen] = useState(false);
  /** Resumo em verde claro após “Definir” no modal */
  const [dispatchApplied, setDispatchApplied] = useState(true);
  const [audiencePayload, setAudiencePayload] = useState<CampaignAudienceApply | null>(null);
  const audienceCount = audiencePayload?.count ?? 0;
  const [triggerType] = useState('modelo');
  const [messageTemplates, setMessageTemplates] = useState<MessageTemplateRecord[]>(
    defaultCampaignTemplates,
  );
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [templateModal, setTemplateModal] = useState(false);
  const [audienceModal, setAudienceModal] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [tr, ir] = await Promise.all([
          fetch(`${API_URL}/chat/teams`),
          fetch(`${API_URL}/chat/instances`),
        ]);
        const t = tr.ok ? await tr.json() : [];
        const ins = ir.ok ? await ir.json() : [];
        if (Array.isArray(t)) setTeams(t);
        if (Array.isArray(ins)) {
          setInstances(ins);
          setInstanceId((prev) => {
            if (prev) return prev;
            if (!ins.length) return '';
            const first = ins[0];
            return String(first.instanceId || first.instanceName || first.id || '');
          });
        }
      } catch {
        /* ignore */
      }
    })();
  }, []);

  const instanceLabel = useMemo(() => {
    const inst = instances.find(
      (i) =>
        String(i.instanceId) === instanceId ||
        String(i.instanceName) === instanceId,
    );
    if (!inst) return instanceId || 'Selecione o canal';
    const label = inst.instanceName || inst.instanceId || inst.name;
    const phone = inst.ownerJid || inst.number || '';
    return phone ? `${phone} — ${label}` : String(label);
  }, [instances, instanceId]);

  /** Número formatado para o badge do modal de modelo (ex.: (31) 97240-8841) */
  const channelBadge = useMemo(() => {
    const inst = instances.find(
      (i) =>
        String(i.instanceId) === instanceId ||
        String(i.instanceName) === instanceId,
    );
    const raw = String(inst?.ownerJid || inst?.number || '');
    return formatInstancePhoneBadge(raw);
  }, [instances, instanceId]);

  const selectedTemplate = useMemo(
    () => messageTemplates.find((t) => t.id === templateId) ?? null,
    [messageTemplates, templateId],
  );

  const startOk =
    startMode === 'agora' || (startMode === 'agendar' && scheduledStart != null);

  const canSave =
    name.trim().length > 0 &&
    instanceId.length > 0 &&
    templateId != null &&
    audienceCount > 0 &&
    startOk;

  const chipBase =
    'rounded-lg p-2.5 min-w-[120px] flex-1 border transition-colors text-left';
  const chipActive = dispatchApplied
    ? 'bg-emerald-50 border-emerald-200/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]'
    : 'bg-white border-slate-100';
  const chipTitle = dispatchApplied ? 'text-emerald-800' : 'text-slate-800';
  const chipValue = dispatchApplied ? 'text-emerald-700/90' : 'text-slate-600';

  return (
    <div className="h-full min-h-0 flex flex-col bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden animate-in fade-in duration-300">
      <div className="flex-1 min-h-0 overflow-auto">
        <div className="grid grid-cols-1 lg:grid-cols-6 min-h-full">
          {/* Ilustração (referência Helena / campanha) */}
          <div className="hidden lg:flex lg:col-span-2 flex-col border-r border-slate-200 bg-gradient-to-b from-sky-50 to-white p-6 items-center justify-center">
            <CampaignIllustration className="w-full max-w-[280px] drop-shadow-sm" />
          </div>

          <div className="lg:col-span-4 px-4 sm:px-8 lg:pl-12 pb-32">
            <header className="my-6 lg:my-8">
              <h1 className="text-2xl sm:text-3xl font-semibold text-slate-800">
                Configuração de campanha
              </h1>
              <p className="text-sm sm:text-base text-slate-500 mt-2 max-w-3xl leading-relaxed">
                Crie campanhas para engajar seus clientes em uma nova promoção, parabenizar
                pelo aniversário ou trazer novos clientes a um ponto de venda. Use as
                ferramentas do <span className="font-semibold text-slate-700">NeoZap CRM</span>{' '}
                para gerar novas oportunidades.
              </p>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-10">
              <div className="space-y-4">
                <div className="flex gap-2 items-start">
                  <div className="flex-1 min-w-0">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Nome da campanha <span className="text-rose-500">*</span>
                    </label>
                    <input
                      maxLength={256}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ex.: Boas-vindas clientes VIP"
                      className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-200 focus:border-violet-400 bg-slate-50/50"
                    />
                  </div>
                  <FieldCheck ok={name.trim().length > 0} />
                </div>

                <div className="flex gap-2 items-start">
                  <div className="flex-1 min-w-0">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Equipe
                    </label>
                    <select
                      value={teamId}
                      onChange={(e) => setTeamId(e.target.value)}
                      className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-violet-200"
                    >
                      <option value="">Selecione…</option>
                      {teams.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <FieldCheck ok={!!teamId} />
                </div>

                <div className="flex gap-2 items-start">
                  <div className="flex-1 min-w-0">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Canal de atendimento
                    </label>
                    <select
                      value={instanceId}
                      onChange={(e) => setInstanceId(e.target.value)}
                      className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-violet-200"
                    >
                      <option value="">Selecione a instância WhatsApp</option>
                      {instances.map((i) => {
                        const id = String(
                          i.instanceId || i.instanceName || i.id || '',
                        );
                        const nm = i.instanceName || i.name || id;
                        return (
                          <option key={id} value={id}>
                            {nm}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <FieldCheck ok={!!instanceId} />
                </div>

                <div className="flex gap-2 items-start">
                  <div className="flex-1 min-w-0">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Habilitar chatbot
                    </label>
                    <select
                      value={chatbot}
                      onChange={(e) => setChatbot(e.target.value)}
                      className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-violet-200"
                    >
                      <option value="desabilitado">Desabilitado</option>
                      <option value="habilitado">Habilitado</option>
                    </select>
                    <p className="text-xs text-slate-500 mt-1.5 leading-snug">
                      Se habilitado, o chatbot de atendimento do canal será acionado quando o
                      contato responder.
                    </p>
                  </div>
                  <FieldCheck ok />
                </div>

                <div className="flex gap-2 items-start">
                  <div className="flex-1 min-w-0 space-y-2">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Início do disparo
                    </label>
                    <select
                      value={startMode}
                      onChange={(e) => {
                        const v = e.target.value;
                        setStartMode(v);
                        if (v === 'agendar' && !scheduledStart) {
                          const d = new Date();
                          d.setMinutes(d.getMinutes() + 30, 0, 0);
                          setScheduledStart(d);
                        }
                      }}
                      className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-violet-200"
                    >
                      <option value="agora">Iniciar agora</option>
                      <option value="agendar">Agendar</option>
                    </select>
                    {startMode === 'agendar' && (
                      <InicioDisparoDateTimePicker
                        value={scheduledStart}
                        onChange={setScheduledStart}
                      />
                    )}
                  </div>
                  <FieldCheck ok={startOk} />
                </div>

                <div className="flex gap-2 items-start">
                  <div className="flex-1 min-w-0 space-y-2">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Configurações de disparo
                    </label>
                    <button
                      type="button"
                      onClick={() => setDispatchModalOpen(true)}
                      className="w-full flex items-center justify-between gap-2 h-11 px-3 rounded-lg border border-sky-200/90 bg-white text-sm font-medium text-violet-700 hover:bg-sky-50/50 transition-colors text-left"
                    >
                      <span>Configurações personalizadas</span>
                      <SlidersHorizontal className="w-5 h-5 text-slate-400 shrink-0" />
                    </button>
                    <div className="flex flex-wrap gap-2 text-[11px] leading-snug">
                      <div className={`${chipBase} ${chipActive}`}>
                        <span className={`font-semibold block mb-0.5 ${chipTitle}`}>
                          {dispatchSettings.randomInterval ? 'Intervalo aleatório' : 'Intervalo fixo'}
                        </span>
                        <span className={chipValue}>{formatDispatchInterval(dispatchSettings)}</span>
                      </div>
                      <div className={`${chipBase} ${chipActive}`}>
                        <span className={`font-semibold block mb-0.5 ${chipTitle}`}>
                          Dias da semana
                        </span>
                        <span className={chipValue}>{formatDispatchSummaryDays(dispatchSettings)}</span>
                      </div>
                      {dispatchSettings.restrictTimes ? (
                        <div className={`${chipBase} ${chipActive}`}>
                          <span className={`font-semibold block mb-0.5 ${chipTitle}`}>
                            Janela de horário
                          </span>
                          <span className={chipValue}>
                            {dispatchSettings.timeStart} às {dispatchSettings.timeEnd}
                          </span>
                        </div>
                      ) : null}
                      <div className={`${chipBase} ${chipActive}`}>
                        <span className={`font-semibold block mb-0.5 ${chipTitle}`}>Data limite</span>
                        <span className={chipValue}>{formatDispatchDeadline(dispatchSettings)}</span>
                      </div>
                      <div className={`${chipBase} ${chipActive} w-full sm:w-auto sm:min-w-[200px]`}>
                        <span className={`font-semibold block mb-0.5 ${chipTitle}`}>Enviar</span>
                        <span className={chipValue}>
                          {formatDispatchActiveConv(dispatchSettings)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <FieldCheck ok={dispatchApplied} />
                </div>

                <div className="flex gap-2 items-start">
                  <div className="flex-1 min-w-0">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Público
                    </label>
                    <button
                      type="button"
                      onClick={() => setAudienceModal(true)}
                      className="text-sm font-medium text-violet-600 hover:text-violet-800 hover:underline"
                    >
                      Definir público
                    </button>
                    {audiencePayload ? (
                      <p className="text-xs text-emerald-700 font-medium mt-1">
                        {audiencePayload.mode === 'all' &&
                          `Todos os contatos (${audiencePayload.count})`}
                        {audiencePayload.mode === 'contacts' &&
                          `${audiencePayload.count} contato(s) selecionado(s)`}
                        {audiencePayload.mode === 'paste' &&
                          `${audiencePayload.count} número(s) na lista colada`}
                      </p>
                    ) : null}
                  </div>
                  <FieldCheck ok={audienceCount > 0} />
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex gap-2 items-start">
                  <div className="flex-1 min-w-0">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Disparo <span className="text-rose-500">*</span>
                    </label>
                    <select
                      disabled
                      value={triggerType}
                      className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm bg-slate-50 text-slate-700"
                    >
                      <option value="modelo">Modelo de mensagem</option>
                    </select>
                  </div>
                  <FieldCheck ok={!!templateId} />
                </div>

                <div className="relative rounded-xl overflow-hidden border border-slate-200 min-h-[280px] flex flex-col">
                  <div
                    className="flex-1 p-4 flex flex-col items-center justify-between gap-4"
                    style={{
                      backgroundColor: '#e5ddd5',
                      backgroundImage: `linear-gradient(180deg, rgba(233,229,220,0.92) 0%, rgba(220,214,198,0.88) 100%)`,
                    }}
                  >
                    <div className="w-full h-2 rounded-full bg-white/95 border border-slate-200/60 shadow-sm shrink-0" />
                    <div className="w-full flex-1 flex items-start justify-end min-h-0 pt-1">
                      <div className="max-w-[95%] bg-[#d9fdd3] rounded-lg rounded-tr-sm border border-emerald-200/50 shadow-sm px-3 py-2 text-sm text-slate-800">
                        {selectedTemplate ? (
                          <>
                            <p className="font-semibold text-slate-900 leading-snug">
                              {selectedTemplate.name}
                            </p>
                            <p className="text-slate-700 text-xs mt-1 leading-relaxed line-clamp-4 whitespace-pre-wrap">
                              {selectedTemplate.body}
                            </p>
                          </>
                        ) : (
                          <span className="text-slate-500">Prévia da mensagem</span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTemplateModal(true)}
                      className="px-8 py-2 rounded-full border-0 bg-violet-100 text-violet-700 text-sm font-semibold hover:bg-violet-200/80 transition-colors shadow-sm"
                    >
                      Escolher
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 max-w-xl space-y-2 text-sm">
              <div className="flex justify-between text-slate-500">
                <span>Destinatários</span>
                <span className="font-medium text-slate-800">{audienceCount}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Início do disparo</span>
                <span className="font-medium text-slate-800 text-right">
                  {startMode === 'agora'
                    ? 'Imediato'
                    : scheduledStart
                      ? scheduledStart.toLocaleString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : '—'}
                </span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Conclusão do disparo</span>
                <span className="font-medium text-slate-800">—</span>
              </div>
              <p className="text-xs text-slate-400 pt-2">
                Canal: <span className="text-slate-600">{instanceLabel}</span>
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-slate-200 bg-white/95 backdrop-blur-sm">
        <div />
        <div className="flex flex-wrap gap-2 justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 px-5 rounded-lg border border-violet-200 text-violet-700 text-sm font-semibold hover:bg-violet-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!canSave}
            className="h-10 px-5 rounded-lg bg-violet-600 text-white text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-violet-700"
            onClick={() => alert('Salvar campanha (API em desenvolvimento)')}
          >
            Salvar
          </button>
          <button
            type="button"
            disabled={!canSave}
            className="h-10 px-5 rounded-lg bg-violet-600 text-white text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-violet-700"
            onClick={() => alert('Confirmar e disparar (API em desenvolvimento)')}
          >
            Confirmar e disparar
          </button>
        </div>
      </div>

      <CampaignDispatchSettingsModal
        open={dispatchModalOpen}
        initial={dispatchSettings}
        onClose={() => setDispatchModalOpen(false)}
        onSave={(s) => {
          setDispatchSettings(s);
          setDispatchApplied(true);
          setDispatchModalOpen(false);
        }}
      />

      <CampaignMessageTemplateModal
        open={templateModal}
        onClose={() => setTemplateModal(false)}
        channelBadge={channelBadge}
        templates={messageTemplates}
        onTemplatesChange={setMessageTemplates}
        selectedId={templateId}
        onSelect={(id) => setTemplateId(id)}
      />

      <CampaignAudienceModal
        open={audienceModal}
        onClose={() => setAudienceModal(false)}
        onApply={(p) => setAudiencePayload(p)}
      />
    </div>
  );
};

const MONTHS_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

function pad2(n: number) {
  return n < 10 ? `0${n}` : `${n}`;
}

function formatMMDDYYYY(d: Date) {
  return `${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}/${d.getFullYear()}`;
}

function parse12h(d: Date) {
  let h = d.getHours();
  const m = d.getMinutes();
  const ap = h >= 12 ? 'PM' : 'AM';
  let h12 = h % 12;
  if (h12 === 0) h12 = 12;
  return { h12, m, ap: ap as 'AM' | 'PM' };
}

function setTimeOnDate(base: Date, h12: number, minute: number, ap: 'AM' | 'PM') {
  const next = new Date(base);
  let h24: number;
  if (ap === 'AM') {
    h24 = h12 === 12 ? 0 : h12;
  } else {
    h24 = h12 === 12 ? 12 : h12 + 12;
  }
  next.setHours(h24, minute, 0, 0);
  return next;
}

function buildMonthCells(year: number, month: number): (number | null)[] {
  const first = new Date(year, month, 1);
  const pad = first.getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < pad; i++) cells.push(null);
  for (let d = 1; d <= days; d++) cells.push(d);
  return cells;
}

function InicioDisparoDateTimePicker({
  value,
  onChange,
}: {
  value: Date | null;
  onChange: (d: Date | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() => (value ?? new Date()).getFullYear());
  const [viewMonth, setViewMonth] = useState(() => (value ?? new Date()).getMonth());
  const wrapRef = useRef<HTMLDivElement>(null);

  const working = value ?? new Date();
  const { h12, m, ap } = parse12h(working);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  useEffect(() => {
    if (value) {
      setViewYear(value.getFullYear());
      setViewMonth(value.getMonth());
    }
  }, [value, open]);

  const displayMain =
    value != null
      ? (() => {
          const t = parse12h(value);
          return `${formatMMDDYYYY(value)}  ${pad2(t.h12)}:${pad2(value.getMinutes())} ${t.ap}`;
        })()
      : 'mm/dd/aaaa  --:-- --';

  const pickDay = (day: number) => {
    const base = value ? new Date(value) : new Date();
    base.setFullYear(viewYear, viewMonth, day);
    onChange(setTimeOnDate(base, h12, m, ap));
  };

  const setClock = (nextH12: number, nextM: number, nextAp: 'AM' | 'PM') => {
    const base = value ? new Date(value) : new Date(viewYear, viewMonth, 1);
    if (!value) base.setDate(1);
    onChange(setTimeOnDate(base, nextH12, nextM, nextAp));
  };

  const cells = buildMonthCells(viewYear, viewMonth);
  const today = new Date();

  return (
    <div className="relative" ref={wrapRef}>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className={`flex-1 min-w-0 flex items-center gap-2 h-11 px-3 rounded-lg border text-left text-sm bg-white transition-shadow ${
            open
              ? 'border-violet-500 ring-2 ring-violet-100'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <span className={value ? 'text-slate-800' : 'text-slate-400'}>{displayMain}</span>
          <Calendar className="w-4 h-4 text-slate-400 ml-auto shrink-0" />
        </button>
        <button
          type="button"
          title="Limpar"
          onClick={() => {
            onChange(null);
            setOpen(false);
          }}
          className="w-9 h-9 rounded-full border border-slate-200 flex items-center justify-center text-slate-500 hover:bg-slate-50 shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="Confirmar"
          onClick={() => setOpen(false)}
          className="w-9 h-9 rounded-full border border-slate-200 flex items-center justify-center text-emerald-600 hover:bg-emerald-50 shrink-0"
        >
          <Check className="w-4 h-4 stroke-[2.5]" />
        </button>
      </div>

      {open && (
        <div className="absolute left-0 top-full z-[60] mt-2 flex flex-col sm:flex-row rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden max-w-[calc(100vw-2rem)]">
          <div className="p-3 border-b sm:border-b-0 sm:border-r border-slate-100 w-full sm:w-[280px]">
            <div className="flex items-center justify-between mb-2 px-1">
              <button
                type="button"
                className="p-1 rounded hover:bg-slate-100 text-slate-600"
                onClick={() => {
                  if (viewMonth === 0) {
                    setViewMonth(11);
                    setViewYear((y) => y - 1);
                  } else setViewMonth((mo) => mo - 1);
                }}
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                className="flex items-center gap-1 text-sm font-semibold text-slate-800"
                onClick={() => {}}
              >
                {MONTHS_PT[viewMonth]} {viewYear}
                <ChevronDown className="w-4 h-4 text-slate-500" />
              </button>
              <button
                type="button"
                className="p-1 rounded hover:bg-slate-100 text-slate-600"
                onClick={() => {
                  if (viewMonth === 11) {
                    setViewMonth(0);
                    setViewYear((y) => y + 1);
                  } else setViewMonth((mo) => mo + 1);
                }}
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] font-bold text-slate-400 mb-1">
              {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((d) => (
                <div key={d}>{d.slice(0, 2)}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-0.5 text-center text-xs">
              {cells.map((day, i) =>
                day == null ? (
                  <div key={`e-${i}`} className="h-8" />
                ) : (
                  <button
                    key={day}
                    type="button"
                    onClick={() => pickDay(day)}
                    className={`h-8 w-8 mx-auto rounded-md font-medium transition-colors ${
                      value &&
                      value.getDate() === day &&
                      value.getMonth() === viewMonth &&
                      value.getFullYear() === viewYear
                        ? 'bg-violet-600 text-white'
                        : 'text-slate-700 hover:bg-violet-50'
                    } ${
                      today.getDate() === day &&
                      today.getMonth() === viewMonth &&
                      today.getFullYear() === viewYear &&
                      !(value &&
                        value.getDate() === day &&
                        value.getMonth() === viewMonth &&
                        value.getFullYear() === viewYear)
                        ? 'ring-1 ring-violet-300'
                        : ''
                    }`}
                  >
                    {day}
                  </button>
                ),
              )}
            </div>
            <div className="flex justify-between mt-3 px-1 pt-2 border-t border-slate-100">
              <button
                type="button"
                className="text-xs font-semibold text-violet-600 hover:underline"
                onClick={() => onChange(null)}
              >
                Limpar
              </button>
              <button
                type="button"
                className="text-xs font-semibold text-violet-600 hover:underline"
                onClick={() => {
                  const t = new Date();
                  setViewYear(t.getFullYear());
                  setViewMonth(t.getMonth());
                  const base = value ? new Date(value) : new Date();
                  base.setFullYear(t.getFullYear(), t.getMonth(), t.getDate());
                  onChange(setTimeOnDate(base, h12, m, ap));
                }}
              >
                Hoje
              </button>
            </div>
          </div>

          <div className="flex p-2 gap-1 bg-slate-50/80 border-t sm:border-t-0 sm:border-l border-slate-100">
            <TimeColumn
              values={Array.from({ length: 12 }, (_, i) => i + 1)}
              selected={h12}
              format={(n) => pad2(n)}
              onSelect={(n) => setClock(n, m, ap)}
            />
            <TimeColumn
              values={Array.from({ length: 60 }, (_, i) => i)}
              selected={m}
              format={(n) => pad2(n)}
              onSelect={(n) => setClock(h12, n, ap)}
            />
            <TimeColumn
              values={['AM', 'PM'] as const}
              selected={ap}
              format={(x) => x}
              onSelect={(x) => setClock(h12, m, x)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function TimeColumn<T extends number | string>({
  values,
  selected,
  format,
  onSelect,
}: {
  values: readonly T[];
  selected: T;
  format: (v: T) => string;
  onSelect: (v: T) => void;
}) {
  return (
    <div className="flex flex-col w-[52px] shrink-0">
      <div className="h-44 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-inner scroll-py-8">
        {values.map((v) => (
          <button
            key={String(v)}
            type="button"
            onClick={() => onSelect(v)}
            className={`w-full py-1.5 text-sm font-medium transition-colors ${
              v === selected ? 'bg-violet-600 text-white' : 'text-slate-700 hover:bg-violet-50'
            }`}
          >
            {format(v)}
          </button>
        ))}
      </div>
    </div>
  );
}

function CampaignIllustration({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 320 360"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <rect width="320" height="360" rx="16" fill="#E8F4FC" />
      <ellipse cx="160" cy="300" rx="120" ry="24" fill="#C9E6F5" opacity="0.6" />
      <path
        d="M60 140c0-22 18-40 40-40h120c22 0 40 18 40 40v100c0 22-18 40-40 40H100c-22 0-40-18-40-40V140z"
        fill="#2563EB"
      />
      <path d="M60 140l100 72 100-72" stroke="#1E40AF" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="130" y="200" width="60" height="48" rx="8" fill="#F8FAFC" />
      <circle cx="160" cy="176" r="36" fill="#FBBF24" />
      <path
        d="M148 168c4-8 14-12 24-8s14 14 10 24"
        stroke="#1E3A5F"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <rect x="200" y="80" width="72" height="52" rx="10" fill="#F8FAFC" stroke="#1E40AF" strokeWidth="4" />
      <path d="M214 96h44M214 108h32" stroke="#94A3B8" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
