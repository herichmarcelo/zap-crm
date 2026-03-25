import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Info,
  MessageSquare,
  Plus,
  Save,
  Search,
  Trash2,
  UserCircle2,
  Bot,
  X,
} from 'lucide-react';
import { API_URL } from '../config';

const STORAGE_KEY = 'neozap_sequences_v1';

export type SequenceStep = {
  id: string;
  contentType: 'template' | 'chatbot';
  templateName?: string;
  chatbotId?: number;
  chatbotName?: string;
  channelInstanceId: string;
  hiddenSession: boolean;
  delayValue: number;
  delayUnit: 'minutos' | 'horas' | 'dias';
  sendImmediately: boolean;
  timeStart: string;
  timeEnd: string;
  anyTime: boolean;
  anyDay: boolean;
};

export type Sequence = {
  id: string;
  name: string;
  enabled: boolean;
  steps: SequenceStep[];
  contactsCount: number;
  sendsCount: number;
  views: number | null;
  engagement: number | null;
  createdAt: string;
};

function loadSequences(): Sequence[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveSequences(list: Sequence[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

function newId() {
  return `seq_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function Toggle({
  checked,
  onChange,
  label,
  className = '',
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  className?: string;
}) {
  return (
    <label className={`flex items-center gap-2 cursor-pointer select-none text-sm text-slate-700 ${className}`}>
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

export const Sequences = () => {
  const [sequences, setSequences] = useState<Sequence[]>(loadSequences);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [screen, setScreen] = useState<'list' | 'detail'>('list');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'sequencia' | 'contatos'>('sequencia');
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [stepModalOpen, setStepModalOpen] = useState(false);
  const [dirty, setDirty] = useState(false);

  const activeSequence = useMemo(
    () => sequences.find((s) => s.id === activeId) ?? null,
    [sequences, activeId],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sequences.filter((s) => !q || s.name.toLowerCase().includes(q));
  }, [sequences, search]);

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openDetail = (id: string) => {
    setActiveId(id);
    setScreen('detail');
    setDetailTab('sequencia');
    setDirty(false);
  };

  const handleNewContinue = () => {
    const name = newName.trim();
    if (!name) return;
    const seq: Sequence = {
      id: newId(),
      name,
      enabled: true,
      steps: [],
      contactsCount: 0,
      sendsCount: 0,
      views: null,
      engagement: null,
      createdAt: new Date().toISOString(),
    };
    setSequences((prev) => {
      const next = [seq, ...prev];
      saveSequences(next);
      return next;
    });
    setNewModalOpen(false);
    setNewName('');
    openDetail(seq.id);
  };

  const updateActive = useCallback(
    (patch: Partial<Sequence>) => {
      if (!activeId) return;
      setSequences((prev) => {
        const next = prev.map((s) => (s.id === activeId ? { ...s, ...patch } : s));
        saveSequences(next);
        return next;
      });
      setDirty(true);
    },
    [activeId],
  );

  const addStep = (step: SequenceStep) => {
    if (!activeId) return;
    setSequences((prev) => {
      const next = prev.map((s) =>
        s.id === activeId ? { ...s, steps: [...s.steps, step] } : s,
      );
      saveSequences(next);
      return next;
    });
    setDirty(true);
    setStepModalOpen(false);
  };

  const deleteSequence = () => {
    if (!activeId) return;
    if (!confirm('Excluir esta sequência?')) return;
    setSequences((prev) => {
      const next = prev.filter((s) => s.id !== activeId);
      saveSequences(next);
      return next;
    });
    setActiveId(null);
    setScreen('list');
  };

  const saveChanges = () => {
    setDirty(false);
    // já persistido a cada alteração; aqui só feedback
  };

  return (
    <div className="h-full min-h-[520px] flex flex-col animate-in fade-in duration-500">
      {screen === 'list' && (
        <div className="flex flex-col h-full bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 lg:px-8 pt-6 pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Sequências</h1>
              <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-violet-600 text-white">
                beta
              </span>
            </div>
            <button
              type="button"
              onClick={() => setNewModalOpen(true)}
              className="h-10 px-5 rounded-full bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold shadow-sm flex items-center gap-2 self-start sm:self-auto"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              Nova
            </button>
          </div>

          <div className="px-6 lg:px-8 py-4 border-b border-slate-100 bg-slate-50/40">
            <div className="relative max-w-xl">
              <input
                type="search"
                placeholder="Pesquisar"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="w-full h-10 pl-4 pr-10 rounded-full border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-200 focus:border-violet-400"
              />
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50/90 text-left text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100">
                  <th className="px-6 py-3">Nome</th>
                  <th className="px-3 py-3 w-24">Etapas</th>
                  <th className="px-3 py-3 w-28">Contatos</th>
                  <th className="px-3 py-3 w-28">Disparos</th>
                  <th className="px-3 py-3 w-32">Visualização</th>
                  <th className="px-3 py-3 w-32">Engajamento</th>
                  <th className="px-6 py-3 w-36">Status</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-16 text-center text-slate-500 text-sm">
                      Nenhuma sequência encontrada. Clique em <strong>Nova</strong> para criar.
                    </td>
                  </tr>
                ) : (
                  pageRows.map((row) => (
                    <tr
                      key={row.id}
                      className="border-b border-slate-100 hover:bg-slate-50/80 cursor-pointer"
                      onClick={() => openDetail(row.id)}
                    >
                      <td className="px-6 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-sky-100 text-sky-700 font-bold text-sm flex items-center justify-center shrink-0">
                            {row.name.slice(0, 1).toUpperCase()}
                          </div>
                          <span className="font-medium text-slate-800 truncate max-w-[200px]">
                            {row.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-slate-600">{row.steps.length}</td>
                      <td className="px-3 py-3 text-slate-600">{row.contactsCount}</td>
                      <td className="px-3 py-3 text-slate-600">{row.sendsCount}</td>
                      <td className="px-3 py-3 text-slate-400">
                        {row.views == null ? '—' : row.views}
                      </td>
                      <td className="px-3 py-3 text-slate-400">
                        {row.engagement == null ? '—' : `${row.engagement}%`}
                      </td>
                      <td className="px-6 py-3">
                        <span
                          className={
                            row.enabled ? 'text-slate-800 font-medium' : 'text-slate-400'
                          }
                        >
                          {row.enabled ? 'Habilitada' : 'Desabilitada'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="px-6 py-3 border-t border-slate-100 flex items-center justify-center gap-6 text-sm text-slate-500 shrink-0">
            <button
              type="button"
              disabled={page <= 1}
              className="p-1 rounded hover:bg-slate-100 disabled:opacity-30"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <span>
              {total === 0
                ? '0-0 de 0'
                : `${(page - 1) * pageSize + 1}-${Math.min(page * pageSize, total)} de ${total}`}
            </span>
            <button
              type="button"
              disabled={page >= totalPages || total === 0}
              className="p-1 rounded hover:bg-slate-100 disabled:opacity-30"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {screen === 'detail' && activeSequence && (
        <SequenceDetailView
          sequence={activeSequence}
          tab={detailTab}
          onTabChange={setDetailTab}
          dirty={dirty}
          onBack={() => {
            setScreen('list');
            setActiveId(null);
          }}
          onToggleEnabled={(v) => updateActive({ enabled: v })}
          onAddStep={() => setStepModalOpen(true)}
          onDelete={deleteSequence}
          onSave={saveChanges}
        />
      )}

      {newModalOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/45">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold text-slate-800">Nova sequência</h2>
              <button
                type="button"
                onClick={() => {
                  setNewModalOpen(false);
                  setNewName('');
                }}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Nome <span className="text-rose-500">*</span>
            </label>
            <input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-200 focus:border-violet-400"
            />
            <div className="flex justify-end gap-2 mt-6">
              <button
                type="button"
                onClick={() => {
                  setNewModalOpen(false);
                  setNewName('');
                }}
                className="h-10 px-5 rounded-xl border border-slate-200 text-violet-700 text-sm font-semibold hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!newName.trim()}
                onClick={handleNewContinue}
                className="h-10 px-5 rounded-xl bg-violet-600 text-white text-sm font-semibold disabled:opacity-40 hover:bg-violet-700"
              >
                Continuar
              </button>
            </div>
          </div>
        </div>
      )}

      {stepModalOpen && activeSequence && (
        <CreateStepModal
          onClose={() => setStepModalOpen(false)}
          onSave={addStep}
          defaultChannelId={activeSequence.steps[0]?.channelInstanceId ?? ''}
        />
      )}

    </div>
  );
};

function SequenceDetailView({
  sequence,
  tab,
  onTabChange,
  dirty,
  onBack,
  onToggleEnabled,
  onAddStep,
  onDelete,
  onSave,
}: {
  sequence: Sequence;
  tab: 'sequencia' | 'contatos';
  onTabChange: (t: 'sequencia' | 'contatos') => void;
  dirty: boolean;
  onBack: () => void;
  onToggleEnabled: (v: boolean) => void;
  onAddStep: () => void;
  onDelete: () => void;
  onSave: () => void;
}) {
  return (
    <div className="flex flex-col h-full min-h-0 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-4 py-4 border-b border-slate-100 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-full hover:bg-slate-100 text-slate-600 shrink-0"
            title="Voltar"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 font-medium">Sequência</p>
            <div className="flex items-center gap-4 flex-wrap">
              <h2 className="text-2xl font-extrabold text-slate-800 tracking-tight truncate">
                {sequence.name}
              </h2>
              <Toggle checked={sequence.enabled} onChange={onToggleEnabled} label="Habilitada" />
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-center pt-4 pb-2 gap-2 border-b border-slate-50 shrink-0">
        <button
          type="button"
          onClick={() => onTabChange('sequencia')}
          className={`flex items-center gap-2 px-5 py-2 rounded-full text-sm font-semibold transition-colors ${
            tab === 'sequencia'
              ? 'bg-sky-100 text-sky-800'
              : 'text-slate-500 hover:bg-slate-50'
          }`}
        >
          <GitBranch className="w-4 h-4" />
          Sequência
        </button>
        <button
          type="button"
          onClick={() => onTabChange('contatos')}
          className={`flex items-center gap-2 px-5 py-2 rounded-full text-sm font-semibold transition-colors ${
            tab === 'contatos'
              ? 'bg-sky-100 text-sky-800'
              : 'text-slate-500 hover:bg-slate-50'
          }`}
        >
          <UserCircle2 className="w-4 h-4" />
          Contatos
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-auto">
        {tab === 'sequencia' ? (
          <div className="flex flex-col items-center py-8 px-4 pb-24 gap-4">
            {sequence.steps.map((st, i) => (
              <div
                key={st.id}
                className="w-full max-w-lg rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-sm"
              >
                <div className="font-semibold text-slate-800 mb-1">
                  Etapa {i + 1}
                </div>
                <p className="text-slate-600">
                  {st.contentType === 'template'
                    ? `Modelo: ${st.templateName || '—'}`
                    : `Chatbot: ${st.chatbotName || '—'}`}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Atraso: {st.sendImmediately ? 'imediato' : `${st.delayValue} ${st.delayUnit}`} · Janela:{' '}
                  {st.anyTime ? 'qualquer horário' : `${st.timeStart} – ${st.timeEnd}`}
                </p>
              </div>
            ))}
            <div className="py-6 flex justify-center">
              <button
                type="button"
                onClick={onAddStep}
                className="w-14 h-14 rounded-full bg-white border border-slate-200 shadow-md flex items-center justify-center text-slate-500 hover:text-violet-600 hover:border-violet-200 transition-colors"
              >
                <Plus className="w-7 h-7" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-slate-500 text-sm px-6">
            <p className="font-medium text-slate-600 mb-1">Contatos da sequência</p>
            <p className="text-center max-w-sm">
              Lista de contatos inscritos (integração com públicos e CRM em desenvolvimento).
            </p>
          </div>
        )}
      </div>

      <div className="sticky bottom-0 z-10 px-5 py-4 border-t border-slate-100 bg-white flex justify-center gap-3">
        <button
          type="button"
          onClick={onDelete}
          className="h-10 px-4 rounded-xl border border-rose-200 text-rose-600 text-sm font-semibold hover:bg-rose-50 flex items-center gap-2"
        >
          <Trash2 className="w-4 h-4" />
          Excluir
        </button>
        <button
          type="button"
          disabled={!dirty}
          onClick={onSave}
          className="h-10 px-4 rounded-xl bg-slate-200 text-slate-600 text-sm font-semibold flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-300"
        >
          <Save className="w-4 h-4" />
          Salvar alterações
        </button>
      </div>
    </div>
  );
}

function CreateStepModal({
  onClose,
  onSave,
  defaultChannelId,
}: {
  onClose: () => void;
  onSave: (s: SequenceStep) => void;
  defaultChannelId: string;
}) {
  const [instances, setInstances] = useState<any[]>([]);
  const [contentType, setContentType] = useState<'template' | 'chatbot'>('template');
  const [hiddenSession, setHiddenSession] = useState(true);
  const [channelId, setChannelId] = useState(defaultChannelId);
  const [templateName, setTemplateName] = useState<string | undefined>();
  const [chatbotId, setChatbotId] = useState<number | undefined>();
  const [chatbotName, setChatbotName] = useState<string | undefined>();
  const [delayValue, setDelayValue] = useState(1);
  const [delayUnit, setDelayUnit] = useState<'minutos' | 'horas' | 'dias'>('dias');
  const [sendImmediately, setSendImmediately] = useState(false);
  const [timeStart, setTimeStart] = useState('08:00');
  const [timeEnd, setTimeEnd] = useState('18:00');
  const [anyTime, setAnyTime] = useState(false);
  const [anyDay, setAnyDay] = useState(true);

  const [templateModal, setTemplateModal] = useState(false);
  const [chatbotModal, setChatbotModal] = useState(false);

  useEffect(() => {
    fetch(`${API_URL}/chat/instances`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setInstances(data);
          setChannelId((prev) => {
            if (prev) return prev;
            const f = data[0];
            return f ? String(f.instanceId || f.instanceName || f.id || '') : '';
          });
        }
      })
      .catch(() => {});
  }, []);

  const channelLabel = useMemo(() => {
    const i = instances.find(
      (x) =>
        String(x.instanceId) === channelId || String(x.instanceName) === channelId,
    );
    if (!i) return '(31) — canal';
    return String(i.ownerJid || i.number || i.instanceName || channelId);
  }, [instances, channelId]);

  const handleSubmit = () => {
    if (!channelId) {
      alert('Selecione o canal de atendimento.');
      return;
    }
    if (contentType === 'template' && !templateName) {
      alert('Selecione um modelo de mensagem.');
      return;
    }
    if (contentType === 'chatbot' && chatbotId == null) {
      alert('Selecione um chatbot.');
      return;
    }
    onSave({
      id: newId(),
      contentType,
      templateName: contentType === 'template' ? templateName : undefined,
      chatbotId: contentType === 'chatbot' ? chatbotId : undefined,
      chatbotName: contentType === 'chatbot' ? chatbotName : undefined,
      channelInstanceId: channelId,
      hiddenSession,
      delayValue,
      delayUnit,
      sendImmediately,
      timeStart,
      timeEnd,
      anyTime,
      anyDay,
    });
  };

  return (
    <>
      <div className="fixed inset-0 z-[210] flex items-center justify-center p-4 bg-black/50 overflow-y-auto">
        <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto my-4">
          <div className="sticky top-0 bg-white z-10 flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="text-xl font-bold text-slate-800">Criar etapa</h2>
            <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="px-5 py-5 space-y-8">
            <section>
              <h3 className="font-bold text-lg text-slate-800 mb-4">Conteúdo</h3>
              <div className="flex flex-col md:flex-row gap-6">
                <div className="flex flex-col gap-2 min-w-[240px]">
                  <button
                    type="button"
                    onClick={() => setContentType('template')}
                    className={`flex items-center gap-3 border rounded-xl p-3 text-left text-sm font-medium transition-colors ${
                      contentType === 'template'
                        ? 'border-violet-500 bg-violet-50 text-violet-900'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <MessageSquare className="w-6 h-6 text-amber-500 shrink-0" />
                    Enviar modelo de mensagem
                  </button>
                  <button
                    type="button"
                    onClick={() => setContentType('chatbot')}
                    className={`flex items-center gap-3 border rounded-xl p-3 text-left text-sm font-medium transition-colors ${
                      contentType === 'chatbot'
                        ? 'border-violet-500 bg-violet-50 text-violet-900'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <Bot className="w-6 h-6 text-violet-600 shrink-0" />
                    Enviar chatbot
                  </button>
                  <div className="flex items-center gap-2 mt-2">
                    <Toggle checked={hiddenSession} onChange={setHiddenSession} label="Atendimento oculto" />
                    <Info className="w-4 h-4 text-slate-400" />
                  </div>
                </div>

                <div className="flex-1 flex flex-col gap-3 min-w-0">
                  <label className="text-xs font-semibold text-slate-600">Canal de atendimento</label>
                  <select
                    value={channelId}
                    onChange={(e) => setChannelId(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm bg-white focus:ring-2 focus:ring-violet-200 focus:border-violet-400 outline-none"
                  >
                    <option value="">Selecione…</option>
                    {instances.map((i) => {
                      const id = String(i.instanceId || i.instanceName || i.id);
                      return (
                        <option key={id} value={id}>
                          {i.instanceName || id}
                        </option>
                      );
                    })}
                  </select>
                  <div className="rounded-lg bg-slate-100 px-4 py-3 text-sm">
                    <div className="flex items-center gap-2 text-slate-600 mb-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-200 text-xs font-medium">
                        📱 {channelLabel}
                      </span>
                    </div>
                    {contentType === 'template' ? (
                      <>
                        <p className="text-slate-500 truncate">
                          {templateName || 'Nenhum modelo selecionado'}
                        </p>
                        <button
                          type="button"
                          onClick={() => setTemplateModal(true)}
                          className="text-violet-600 font-medium hover:underline mt-1"
                        >
                          Selecionar modelo
                        </button>
                      </>
                    ) : (
                      <>
                        <p className="text-slate-500 truncate">
                          {chatbotName || 'Nenhum chatbot selecionado'}
                        </p>
                        <button
                          type="button"
                          onClick={() => setChatbotModal(true)}
                          className="text-violet-600 font-medium hover:underline mt-1"
                        >
                          Selecionar chatbot
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </section>

            <section className="border-t border-slate-100 pt-6">
              <h3 className="font-bold text-lg text-slate-800 mb-3">Programação</h3>
              <p className="text-sm font-medium text-slate-700 mb-3">
                Atraso no envio em relação à etapa anterior
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={1}
                  value={delayValue}
                  disabled={sendImmediately}
                  onChange={(e) => setDelayValue(Number(e.target.value) || 1)}
                  className="w-20 h-10 px-2 rounded-lg border border-slate-200 text-sm disabled:opacity-50"
                />
                <select
                  value={delayUnit}
                  disabled={sendImmediately}
                  onChange={(e) => setDelayUnit(e.target.value as any)}
                  className="h-10 px-2 rounded-lg border border-slate-200 text-sm disabled:opacity-50"
                >
                  <option value="minutos">minutos</option>
                  <option value="horas">horas</option>
                  <option value="dias">dias</option>
                </select>
                <Toggle checked={sendImmediately} onChange={setSendImmediately} label="Enviar imediatamente" />
              </div>
            </section>

            <section className="border-t border-slate-100 pt-6">
              <h3 className="font-bold text-lg text-slate-800 mb-4">Horários limites para envio</h3>
              <div className="flex flex-wrap items-center gap-2 mb-4">
                <span className="text-sm text-slate-600">De</span>
                <input
                  type="time"
                  value={timeStart}
                  disabled={anyTime}
                  onChange={(e) => setTimeStart(e.target.value)}
                  className="h-10 px-2 rounded-lg border border-slate-200 text-sm disabled:opacity-50"
                />
                <span className="text-sm text-slate-600">às</span>
                <input
                  type="time"
                  value={timeEnd}
                  disabled={anyTime}
                  onChange={(e) => setTimeEnd(e.target.value)}
                  className="h-10 px-2 rounded-lg border border-slate-200 text-sm disabled:opacity-50"
                />
                <Toggle checked={anyTime} onChange={setAnyTime} label="Em qualquer horário" />
              </div>
              <p className="text-sm font-medium text-slate-700 mb-2">Dias da semana permitidos</p>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  disabled={anyDay}
                  className="flex-1 min-w-[200px] h-10 px-2 rounded-lg border border-slate-200 text-sm text-slate-500 disabled:bg-slate-50"
                >
                  <option>Em qualquer dia</option>
                </select>
                <Toggle checked={anyDay} onChange={setAnyDay} label="Em qualquer dia" />
              </div>
            </section>
          </div>

          <div className="sticky bottom-0 flex justify-end gap-2 px-5 py-4 border-t border-slate-100 bg-white">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-5 rounded-xl border border-slate-200 text-violet-700 text-sm font-semibold hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className="h-10 px-5 rounded-xl bg-violet-600 text-white text-sm font-semibold hover:bg-violet-700"
            >
              Salvar
            </button>
          </div>
        </div>
      </div>

      {templateModal && (
        <TemplatePickerModal
          channelLabel={channelLabel}
          onClose={() => setTemplateModal(false)}
          onPick={(name) => {
            setTemplateName(name);
            setTemplateModal(false);
          }}
        />
      )}

      {chatbotModal && (
        <ChatbotPickerModal
          channelLabel={channelLabel}
          instanceId={channelId}
          onClose={() => setChatbotModal(false)}
          onPick={(id, name) => {
            setChatbotId(id);
            setChatbotName(name);
            setChatbotModal(false);
          }}
        />
      )}
    </>
  );
}

const MOCK_TEMPLATES = ['Boas-vindas', 'Follow-up pós-venda', 'Lembrete agendamento'];

function TemplatePickerModal({
  onClose,
  onPick,
  channelLabel,
}: {
  onClose: () => void;
  onPick: (name: string) => void;
  channelLabel: string;
}) {
  const [q, setQ] = useState('');
  const list = MOCK_TEMPLATES.filter((t) => t.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="fixed inset-0 z-[220] flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[85vh] flex flex-col">
        <div className="flex items-start gap-3 p-5 border-b border-slate-100">
          <div className="w-12 h-12 rounded-xl bg-pink-100 flex items-center justify-center shrink-0">
            <MessageSquare className="w-6 h-6 text-pink-500" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-lg font-semibold text-slate-800">Modelo de mensagem</h3>
            <p className="text-sm text-slate-500">Selecione ou crie um novo modelo de mensagem</p>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-5 py-3 flex items-center gap-2 text-sm">
          <span className="text-slate-600">Canal:</span>
          <span className="px-2 py-1 rounded-lg bg-slate-600 text-white text-xs font-medium truncate max-w-[200px]">
            {channelLabel}
          </span>
        </div>
        <div className="px-5 pb-3 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Pesquisar modelo de mensagem"
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 text-sm"
            />
          </div>
          <select className="h-10 px-2 rounded-lg border border-slate-200 text-sm text-slate-600">
            <option>Sequências</option>
          </select>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pb-5">
          <p className="text-xs text-slate-500 flex items-center gap-1 mb-3">
            <Info className="w-3.5 h-3.5 shrink-0" />
            Modelos publicados para o canal aparecem aqui (MVP: lista fixa).
          </p>
          {list.length === 0 ? (
            <p className="text-center text-slate-500 py-8 text-sm font-medium">
              Nenhum modelo de mensagem foi encontrado.
            </p>
          ) : (
            <ul className="space-y-1">
              {list.map((t) => (
                <li key={t}>
                  <button
                    type="button"
                    className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-violet-50 text-sm font-medium text-slate-800"
                    onClick={() => onPick(t)}
                  >
                    {t}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function ChatbotPickerModal({
  onClose,
  onPick,
  channelLabel,
  instanceId,
}: {
  onClose: () => void;
  onPick: (id: number, name: string) => void;
  channelLabel: string;
  instanceId: string;
}) {
  const [q, setQ] = useState('');
  const [bots, setBots] = useState<{ id: number; name: string }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/chat/chatbots`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setBots(
            data
              .filter((b: any) => b.active && !b.archived)
              .map((b: any) => ({ id: b.id, name: b.name })),
          );
        }
      })
      .catch(() => setBots([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = bots.filter((b) => b.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="fixed inset-0 z-[220] flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[85vh] flex flex-col">
        <div className="flex items-start gap-3 p-5 border-b border-slate-100">
          <div className="w-12 h-12 rounded-xl bg-violet-100 flex items-center justify-center shrink-0">
            <Bot className="w-6 h-6 text-violet-600" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-lg font-semibold text-slate-800">Chatbot</h3>
            <p className="text-sm text-slate-500">Selecione um chatbot abaixo</p>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-5 py-3 flex items-center gap-2 text-sm flex-wrap">
          <span className="text-slate-600">Canal:</span>
          <span className="px-2 py-1 rounded-lg bg-slate-700 text-white text-xs font-medium">
            {channelLabel}
          </span>
          {!instanceId && (
            <span className="text-amber-600 text-xs">Selecione um canal na etapa primeiro.</span>
          )}
        </div>
        <div className="px-5 pb-3 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Pesquisar"
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 text-sm"
            />
          </div>
          <select className="h-10 px-2 rounded-lg border border-slate-200 text-sm">
            <option>Sequência</option>
          </select>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pb-5">
          <p className="text-xs text-slate-500 flex items-center gap-1 mb-3">
            <Info className="w-3.5 h-3.5 shrink-0" />
            Apenas chatbots ativos são listados (filtro por canal no backend pode ser adicionado).
          </p>
          {loading ? (
            <p className="text-center text-slate-400 py-8 text-sm">Carregando…</p>
          ) : filtered.length === 0 ? (
            <p className="text-center text-slate-500 py-8 text-sm font-medium">
              Nenhum chatbot encontrado para o canal atual.
            </p>
          ) : (
            <ul className="space-y-1">
              {filtered.map((b) => (
                <li key={b.id}>
                  <button
                    type="button"
                    className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-violet-50 text-sm font-medium text-slate-800 flex items-center gap-2"
                    onClick={() => onPick(b.id, b.name)}
                  >
                    <Bot className="w-4 h-4 text-violet-500" />
                    {b.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
