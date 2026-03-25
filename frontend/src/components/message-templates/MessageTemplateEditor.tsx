import { useMemo, useState, useEffect, useCallback } from 'react';
import { Plus, X, Image as ImageIcon, Video, LayoutGrid, Save } from 'lucide-react';
import whatsappChatBg from '../../assets/images/pages/templates/whatsapp-chat-background.png';
import { API_URL, authHeaders } from '../../config';

export type MediaKind = 'none' | 'image' | 'video';

export type TemplateButton = {
  id: string;
  label: string;
  /** reply | url — esqueleto para integração futura */
  actionType: 'reply' | 'url';
  value?: string;
};

/** Extrai placeholders únicos no formato [NOME], [protocolo], etc. */
export function extractBracketParams(text: string): string[] {
  const re = /\[([^\]]+)\]/g;
  const seen = new Set<string>();
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const key = m[1].trim();
    if (key && !seen.has(key)) {
      seen.add(key);
      out.push(key);
    }
  }
  return out;
}

const PARAM_TYPE_OPTIONS = [
  { value: 'texto', label: 'Texto' },
  { value: 'numero', label: 'Número' },
  { value: 'data', label: 'Data' },
  { value: 'moeda', label: 'Moeda' },
  { value: 'lista', label: 'Lista' },
] as const;

const CHANNEL_OPTIONS = [
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'messenger', label: 'Messenger' },
  { value: 'email', label: 'E-mail' },
];

const FALLBACK_TEAMS = [
  { id: 1, name: 'Geral' },
  { id: 2, name: 'Orçamentos' },
  { id: 3, name: 'Suporte' },
  { id: 4, name: 'Comercial' },
];

type TeamRow = { id: number; name: string };

type MessageTemplateEditorProps = {
  /** Tipo ao criar novo modelo (fluxo drawer). Na edição, o valor vem da API. */
  templateType?: string;
  /** Se definido, carrega e atualiza via PUT. */
  templateId?: number | null;
  onBack?: () => void;
  onSaved?: () => void;
};

export function MessageTemplateEditor({
  templateType: templateTypeProp = 'atendimento',
  templateId,
  onBack,
  onSaved,
}: MessageTemplateEditorProps) {
  const [templateType, setTemplateType] = useState(templateTypeProp);
  const [name, setName] = useState('');
  const [channelType, setChannelType] = useState('whatsapp');
  const [teamIds, setTeamIds] = useState<number[]>([]);
  const [teamsList, setTeamsList] = useState<TeamRow[]>(FALLBACK_TEAMS);
  const [messageBody, setMessageBody] = useState(
    'Olá [NOME], tudo bem?\n\nSeu protocolo é [PROTOCOLO].',
  );
  const [mediaKind, setMediaKind] = useState<MediaKind>('none');
  const [paramTypes, setParamTypes] = useState<Record<string, string>>({});
  const [buttons, setButtons] = useState<TemplateButton[]>([]);
  const [buttonModalOpen, setButtonModalOpen] = useState(false);
  const [btnDraft, setBtnDraft] = useState({ label: '', actionType: 'reply' as 'reply' | 'url', value: '' });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [loadingTemplate, setLoadingTemplate] = useState(false);

  const isEditMode = templateId != null && templateId > 0;

  useEffect(() => {
    if (isEditMode) return;
    setTemplateType(templateTypeProp);
  }, [templateTypeProp, isEditMode]);

  useEffect(() => {
    if (!isEditMode) return;
    let cancelled = false;
    setLoadingTemplate(true);
    setSaveError(null);
    fetch(`${API_URL}/chat/message-templates/${templateId}`, { headers: authHeaders(false) })
      .then(async (res) => {
        if (!res.ok) throw new Error('Falha ao carregar');
        return res.json() as Promise<{
          name?: string;
          content?: string;
          parameters?: Record<string, string>;
          teams?: Array<{ id: number; name: string }>;
          mediaType?: string;
          channelType?: string;
          templateType?: string;
          buttons?: unknown[];
        }>;
      })
      .then((data) => {
        if (cancelled) return;
        setName(String(data.name ?? ''));
        setChannelType(String(data.channelType ?? 'whatsapp'));
        setMessageBody(String(data.content ?? ''));
        const p = data.parameters && typeof data.parameters === 'object' ? data.parameters : {};
        setParamTypes({ ...p });
        const teams = Array.isArray(data.teams) ? data.teams : [];
        const ids = teams
          .map((x) => Number(x.id))
          .filter((n) => Number.isFinite(n));
        setTeamIds(ids.length ? ids : []);
        const mt = String(data.mediaType ?? 'text').toLowerCase();
        setMediaKind(mt === 'image' ? 'image' : mt === 'video' ? 'video' : 'none');
        setTemplateType(String(data.templateType ?? 'atendimento'));
        const rawBtns = Array.isArray(data.buttons) ? data.buttons : [];
        setButtons(
          rawBtns.map((b: any, i: number) => ({
            id: String(b?.id ?? `btn-${i}`),
            label: String(b?.label ?? ''),
            actionType: b?.actionType === 'url' ? 'url' : 'reply',
            value: b?.value != null ? String(b.value) : undefined,
          })),
        );
      })
      .catch(() => {
        if (!cancelled) setSaveError('Não foi possível carregar o modelo.');
      })
      .finally(() => {
        if (!cancelled) setLoadingTemplate(false);
      });
    return () => {
      cancelled = true;
    };
  }, [templateId, isEditMode]);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_URL}/chat/teams`, { headers: authHeaders(false) })
      .then((r) => r.json())
      .then((data: unknown) => {
        if (cancelled || !Array.isArray(data) || data.length === 0) return;
        const mapped: TeamRow[] = data
          .map((t: any) => ({ id: Number(t.id), name: String(t.name ?? '') }))
          .filter((t) => Number.isFinite(t.id) && t.name);
        if (mapped.length) setTeamsList(mapped);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const detectedParams = useMemo(() => extractBracketParams(messageBody), [messageBody]);

  useEffect(() => {
    setParamTypes((prev) => {
      const next = { ...prev };
      for (const p of detectedParams) {
        if (next[p] == null) next[p] = 'texto';
      }
      for (const key of Object.keys(next)) {
        if (!detectedParams.includes(key)) delete next[key];
      }
      return next;
    });
  }, [detectedParams]);

  useEffect(() => {
    if (teamIds.length === 0 && teamsList.length > 0) {
      setTeamIds([teamsList[0].id]);
    }
  }, [teamsList, teamIds.length]);

  const toggleTeam = (id: number) => {
    setTeamIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const addButton = () => {
    const label = btnDraft.label.trim();
    if (!label) return;
    setButtons((prev) => [
      ...prev,
      {
        id: `btn-${Date.now()}`,
        label,
        actionType: btnDraft.actionType,
        value: btnDraft.value.trim() || undefined,
      },
    ]);
    setBtnDraft({ label: '', actionType: 'reply', value: '' });
    setButtonModalOpen(false);
  };

  const handleSaveTemplate = useCallback(async () => {
    setSaveError(null);
    const trimmedName = name.trim();
    if (!trimmedName) {
      setSaveError('Informe o nome do modelo.');
      return;
    }
    const content = messageBody.trim();
    if (!content) {
      setSaveError('Informe o texto da mensagem.');
      return;
    }
    if (teamIds.length === 0) {
      setSaveError('Selecione pelo menos uma equipe.');
      return;
    }

    const teams = teamIds.map((id) => {
      const t = teamsList.find((x) => x.id === id);
      return { id, name: t?.name ?? `Equipe ${id}` };
    });

    const mediaType =
      mediaKind === 'none' ? 'text' : mediaKind === 'image' ? 'image' : 'video';

    const payload = {
      name: trimmedName,
      content,
      parameters: paramTypes,
      teams,
      mediaType,
      channelType,
      templateType,
      buttons,
    };

    setSaving(true);
    try {
      const url = isEditMode
        ? `${API_URL}/chat/message-templates/${templateId}`
        : `${API_URL}/chat/message-templates`;
      const method = isEditMode ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const t = await res.text().catch(() => '');
        throw new Error(t || `Erro HTTP ${res.status}`);
      }
      onSaved?.();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Falha ao salvar.');
    } finally {
      setSaving(false);
    }
  }, [
    name,
    messageBody,
    teamIds,
    teamsList,
    mediaKind,
    paramTypes,
    channelType,
    templateType,
    buttons,
    onSaved,
    isEditMode,
    templateId,
  ]);

  if (loadingTemplate) {
    return (
      <div className="flex flex-1 items-center justify-center min-h-[320px] text-slate-500 text-sm font-medium">
        Carregando modelo…
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row min-h-0 flex-1 gap-0 lg:gap-6">
      {/* Coluna esquerda — prévia WhatsApp */}
      <div className="w-full lg:w-[min(28rem,100%)] shrink-0 flex flex-col gap-4">
        <div className="rounded-2xl border border-slate-200 overflow-hidden shadow-sm bg-slate-100">
          <div
            className="relative min-h-[320px] max-h-[min(520px,55vh)] overflow-y-auto p-4 flex flex-col justify-end"
            style={{
              backgroundImage: `url(${whatsappChatBg})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          >
            <div className="flex justify-end">
              <div className="max-w-[92%] rounded-lg rounded-tr-sm bg-white shadow-md text-[14px] text-[#111B21] overflow-hidden">
                {mediaKind !== 'none' && (
                  <div className="w-full h-36 bg-slate-200 flex items-center justify-center border-b border-slate-100">
                    {mediaKind === 'image' ? (
                      <ImageIcon className="w-10 h-10 text-slate-400" />
                    ) : (
                      <Video className="w-10 h-10 text-slate-400" />
                    )}
                  </div>
                )}
                <div className="px-3 py-2 whitespace-pre-wrap break-words leading-relaxed">
                  {messageBody.trim() ? messageBody : (
                    <span className="text-slate-400 italic">Digite a mensagem ao lado para ver a prévia…</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Mídia (prévia)</span>
          <div className="flex gap-2">
            {(['none', 'image', 'video'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setMediaKind(k)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                  mediaKind === k
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {k === 'none' ? 'Só texto' : k === 'image' ? 'Foto' : 'Vídeo'}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setButtonModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-md transition-colors"
        >
          <Plus className="w-4 h-4" />
          Adicionar botão
        </button>

        {buttons.length > 0 && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
            <p className="text-xs font-bold text-slate-600 uppercase tracking-wide">Botões configurados</p>
            <ul className="space-y-1.5">
              {buttons.map((b) => (
                <li
                  key={b.id}
                  className="flex items-center justify-between gap-2 text-sm text-slate-700 bg-white rounded-lg px-3 py-2 border border-slate-100"
                >
                  <span className="truncate">{b.label}</span>
                  <button
                    type="button"
                    className="text-rose-500 hover:text-rose-700 p-1"
                    onClick={() => setButtons((prev) => prev.filter((x) => x.id !== b.id))}
                    aria-label="Remover"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Coluna direita — formulário */}
      <div className="flex-1 min-w-0 flex flex-col min-h-0 border-t lg:border-t-0 lg:border-l border-slate-200 lg:pl-6 pt-6 lg:pt-0">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg font-medium transition-all"
              >
                Voltar
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleSaveTemplate()}
              disabled={saving}
              className="px-6 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 disabled:cursor-not-allowed text-white rounded-lg font-bold shadow-md transition-all flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Salvando...' : 'Salvar modelo'}
            </button>
          </div>
          <div className="flex items-center gap-2 text-slate-500 text-xs">
            <LayoutGrid className="w-4 h-4" />
            Editor de modelo
          </div>
        </div>

        {saveError && (
          <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
            {saveError}
          </div>
        )}

        <div className="flex-1 overflow-y-auto pr-1 space-y-6 pb-8">
          <section className="rounded-xl bg-slate-50 border border-slate-100 p-4 space-y-4">
            <h3 className="text-sm font-bold text-slate-800">Campos básicos</h3>
            {isEditMode && (
              <p className="text-xs text-slate-500">
                Tipo do modelo:{' '}
                <span className="font-semibold text-slate-700">{templateType}</span>
              </p>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Nome</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Boas-vindas padrão"
                className="w-full h-11 rounded-lg border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-500 bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Tipo do canal</label>
              <select
                value={channelType}
                onChange={(e) => setChannelType(e.target.value)}
                className="w-full h-11 rounded-lg border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-500 bg-white"
              >
                {CHANNEL_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Disponível para equipes
              </label>
              <div className="flex flex-wrap gap-2">
                {teamsList.map((t) => {
                  const on = teamIds.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleTeam(t.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                        on
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {t.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="rounded-xl bg-slate-50 border border-slate-100 p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-800">Mensagem</h3>
            <p className="text-xs text-slate-500">
              Use colchetes para variáveis, ex.: <code className="bg-white px-1 rounded">[NOME]</code>,{' '}
              <code className="bg-white px-1 rounded">[PROTOCOLO]</code>. A prévia atualiza em tempo real.
            </p>
            <textarea
              value={messageBody}
              onChange={(e) => setMessageBody(e.target.value)}
              rows={8}
              className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-500 bg-white resize-y min-h-[160px]"
              placeholder="Digite o texto do modelo..."
            />
          </section>

          {detectedParams.length > 0 && (
            <section className="rounded-xl bg-slate-50 border border-slate-100 p-4 space-y-3">
              <h3 className="text-sm font-bold text-slate-800">Parâmetros detectados</h3>
              <p className="text-xs text-slate-500">
                Defina o tipo de cada variável encontrada no texto.
              </p>
              <div className="space-y-3">
                {detectedParams.map((param) => (
                  <div
                    key={param}
                    className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 bg-white rounded-lg border border-slate-200 p-3"
                  >
                    <code className="text-sm font-mono text-emerald-800 shrink-0">[{param}]</code>
                    <select
                      value={paramTypes[param] ?? 'texto'}
                      onChange={(e) =>
                        setParamTypes((prev) => ({ ...prev, [param]: e.target.value }))
                      }
                      className="flex-1 h-10 rounded-lg border border-slate-200 px-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-500"
                    >
                      {PARAM_TYPE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Mini-modal: botão interativo */}
      {buttonModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-[2px]">
          <div
            role="dialog"
            className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-200"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50">
              <h4 className="text-sm font-bold text-slate-800">Botão interativo (WhatsApp)</h4>
              <button
                type="button"
                onClick={() => setButtonModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-600">Texto do botão</label>
                <input
                  value={btnDraft.label}
                  onChange={(e) => setBtnDraft((d) => ({ ...d, label: e.target.value }))}
                  className="mt-1 w-full h-10 rounded-lg border border-slate-200 px-3 text-sm"
                  placeholder="Ex.: Ver orçamento"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Tipo de ação</label>
                <select
                  value={btnDraft.actionType}
                  onChange={(e) =>
                    setBtnDraft((d) => ({
                      ...d,
                      actionType: e.target.value as 'reply' | 'url',
                    }))
                  }
                  className="mt-1 w-full h-10 rounded-lg border border-slate-200 px-3 text-sm"
                >
                  <option value="reply">Resposta rápida (payload)</option>
                  <option value="url">Link externo</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  {btnDraft.actionType === 'url' ? 'URL' : 'ID / payload'}
                </label>
                <input
                  value={btnDraft.value}
                  onChange={(e) => setBtnDraft((d) => ({ ...d, value: e.target.value }))}
                  className="mt-1 w-full h-10 rounded-lg border border-slate-200 px-3 text-sm"
                  placeholder={btnDraft.actionType === 'url' ? 'https://...' : 'orcamento_123'}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 px-4 py-3 border-t border-slate-100 bg-slate-50">
              <button
                type="button"
                onClick={() => setButtonModalOpen(false)}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-200/80"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={addButton}
                className="px-5 py-2 rounded-lg text-sm font-bold bg-emerald-600 text-white hover:bg-emerald-700"
              >
                Salvar botão
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
