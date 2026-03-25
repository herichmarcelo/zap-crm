import { useCallback, useEffect, useState } from 'react';
import {
  X,
  AlignLeft,
  Clock,
  Folder,
  MessageSquare,
  Inbox,
  Ban,
  Trash2,
  Pencil,
  Mail,
  Copy,
  Tag,
  Bot,
  StickyNote,
  ChevronDown,
  ChevronUp,
  Calendar,
} from 'lucide-react';
import { ContactAvatar } from './ContactAvatar';
import { TaskDrawer } from './TaskDrawer';
import { API_URL, authHeaders } from '../config';
import { normalizeApiContact } from '../utils/apiContact';
import { FUNNEL_BOARDS, formatPanelCurrency, panelPublicId, type PanelItemDto } from '../constants/panelFunnels';
import { useCRM } from '../context/CRMContext';
import { useSettings } from '../context/SettingsContext';

export type ContactDetail = {
  id: number;
  name: string;
  phone: string;
  profilePicUrl?: string | null;
  pushName?: string | null;
  email?: string | null;
  instagram?: string | null;
  notesInternal?: string | null;
  tags?: { text: string; color: string }[] | null;
};

type DetailsTab = 'details' | 'scheduled' | 'files' | 'chats' | 'panels';

type ScheduledApiRow = {
  id: number;
  scheduledAt: string;
  targetType: string;
  targetId: number;
};

type ConversationApiRow = {
  id: number;
  instanceId: string;
  status: string;
  kanbanStatus: string;
  updatedAt: string;
  lastInteraction?: string | null;
  protocolNumber?: string | null;
  agentName?: string | null;
  teamName?: string | null;
  closedAt?: string | null;
};

const TAG_COLORS = [
  'bg-red-500',
  'bg-orange-500',
  'bg-amber-500',
  'bg-emerald-500',
  'bg-sky-500',
  'bg-blue-600',
  'bg-indigo-500',
  'bg-purple-500',
  'bg-pink-500',
  'bg-slate-500',
];

export type ContactInfoSidebarProps = {
  open: boolean;
  onClose: () => void;
  contactId: number | null;
  /** Após salvar tags / refresh de contato */
  onContactUpdated?: (contact: ContactDetail) => void;
  onEdit?: () => void;
  onDelete?: () => void;
  /** Largura do painel (Tailwind), ex: w-[400px] */
  widthClass?: string;
  /** z-index do painel (fixo à direita) */
  zClass?: string;
  /** z-index do backdrop (deve ser menor que o painel) */
  overlayZClass?: string;
};

export function ContactInfoSidebar({
  open,
  onClose,
  contactId,
  onContactUpdated,
  onEdit,
  onDelete,
  widthClass = 'w-full max-w-[400px] sm:w-[400px]',
  zClass = 'z-[200]',
  overlayZClass = 'z-[189]',
}: ContactInfoSidebarProps) {
  const { formatAppDateTime } = useSettings();
  const { socket } = useCRM() as { socket: import('socket.io-client').Socket | null };

  const [detailsTab, setDetailsTab] = useState<DetailsTab>('details');
  const [contact, setContact] = useState<ContactDetail | null>(null);
  const [loadingContact, setLoadingContact] = useState(false);
  const [notesAccordionOpen, setNotesAccordionOpen] = useState(false);

  const [isEditingTags, setIsEditingTags] = useState(false);
  const [localTags, setLocalTags] = useState<{ text: string; color: string }[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [tagColor, setTagColor] = useState('bg-slate-500');
  const [tagColorPickerOpen, setTagColorPickerOpen] = useState(false);
  const [savingTags, setSavingTags] = useState(false);

  const [scheduledRows, setScheduledRows] = useState<ScheduledApiRow[]>([]);
  const [loadingScheduled, setLoadingScheduled] = useState(false);

  const [conversations, setConversations] = useState<ConversationApiRow[]>([]);
  const [loadingConversations, setLoadingConversations] = useState(false);

  const [panelItems, setPanelItems] = useState<PanelItemDto[]>([]);
  const [loadingPanels, setLoadingPanels] = useState(false);
  const [selectedTask, setSelectedTask] = useState<PanelItemDto | null>(null);
  const [taskDrawerOpen, setTaskDrawerOpen] = useState(false);

  const loadContact = useCallback(async () => {
    if (!contactId) {
      setContact(null);
      return;
    }
    setLoadingContact(true);
    try {
      const res = await fetch(`${API_URL}/chat/contacts/${contactId}`, { headers: authHeaders(false) });
      if (!res.ok) throw new Error('fail');
      const data = normalizeApiContact((await res.json()) as Record<string, unknown>) as Record<string, unknown>;
      setContact({
        id: Number(data.id),
        name: String(data.name ?? ''),
        phone: String(data.phone ?? ''),
        profilePicUrl: (data.profilePicUrl as string | undefined) ?? null,
        pushName: data.pushName as string | null | undefined,
        email: data.email as string | null | undefined,
        instagram: data.instagram as string | null | undefined,
        notesInternal: data.notesInternal as string | null | undefined,
        tags: Array.isArray(data.tags) ? data.tags : [],
      });
    } catch {
      setContact(null);
    } finally {
      setLoadingContact(false);
    }
  }, [contactId]);

  const loadScheduled = useCallback(async () => {
    if (!contactId) return;
    setLoadingScheduled(true);
    try {
      const res = await fetch(
        `${API_URL}/chat/scheduled-messages?contactId=${encodeURIComponent(String(contactId))}`,
        { headers: authHeaders(false) },
      );
      const data = await res.json().catch(() => []);
      setScheduledRows(Array.isArray(data) ? data : []);
    } catch {
      setScheduledRows([]);
    } finally {
      setLoadingScheduled(false);
    }
  }, [contactId]);

  const loadConversations = useCallback(async () => {
    if (!contactId) return;
    setLoadingConversations(true);
    try {
      const res = await fetch(`${API_URL}/chat/contacts/${contactId}/conversations`, {
        headers: authHeaders(false),
      });
      const data = await res.json().catch(() => []);
      setConversations(Array.isArray(data) ? data : []);
    } catch {
      setConversations([]);
    } finally {
      setLoadingConversations(false);
    }
  }, [contactId]);

  const loadPanelItems = useCallback(async () => {
    if (!contactId) return;
    setLoadingPanels(true);
    try {
      const res = await fetch(`${API_URL}/panel-items?contactId=${contactId}`, {
        headers: authHeaders(false),
      });
      const data = await res.json().catch(() => []);
      setPanelItems(Array.isArray(data) ? data : []);
    } catch {
      setPanelItems([]);
    } finally {
      setLoadingPanels(false);
    }
  }, [contactId]);

  useEffect(() => {
    if (!open || !contactId) return;
    setDetailsTab('details');
    void loadContact();
  }, [open, contactId, loadContact]);

  useEffect(() => {
    if (!open || !contactId) return;
    if (detailsTab === 'scheduled') void loadScheduled();
    if (detailsTab === 'chats') void loadConversations();
    if (detailsTab === 'panels') void loadPanelItems();
  }, [open, contactId, detailsTab, loadScheduled, loadConversations, loadPanelItems]);

  useEffect(() => {
    if (!socket || !contactId) return;
    const onSched = (p: { contactId?: number }) => {
      if (p?.contactId === contactId) void loadScheduled();
    };
    socket.on('scheduledMessagesUpdated', onSched);
    return () => {
      socket.off('scheduledMessagesUpdated', onSched);
    };
  }, [socket, contactId, loadScheduled]);

  const handleAddTag = () => {
    const trimmed = tagInput.trim();
    if (!trimmed || localTags.some((t) => t.text === trimmed)) return;
    setLocalTags((prev) => [...prev, { text: trimmed, color: tagColor }]);
    setTagInput('');
  };

  const handleRemoveTag = (idx: number) => {
    setLocalTags((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveTags = async () => {
    if (!contact) return;
    setSavingTags(true);
    try {
      const res = await fetch(`${API_URL}/chat/contacts/${contact.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tags: localTags }),
      });
      if (!res.ok) throw new Error('fail');
      const updated = await res.json();
      const next: ContactDetail = {
        ...contact,
        tags: Array.isArray(updated.tags) ? updated.tags : localTags,
      };
      setContact(next);
      setIsEditingTags(false);
      onContactUpdated?.(next);
    } catch {
      /* ignore */
    } finally {
      setSavingTags(false);
    }
  };

  const handleTaskDrawerUpdated = useCallback(async () => {
    if (!contactId) return;
    try {
      const res = await fetch(`${API_URL}/panel-items?contactId=${contactId}`, {
        headers: authHeaders(false),
      });
      const data = await res.json().catch(() => []);
      const list = Array.isArray(data) ? data : [];
      setPanelItems(list);
      setSelectedTask((prev) => (prev ? list.find((x) => x.id === prev.id) ?? prev : null));
    } catch {
      /* ignore */
    }
  }, [contactId]);

  if (!open || contactId == null) return null;

  const panelItemsCount = panelItems.length;

  return (
    <>
      <button
        type="button"
        className={`fixed inset-0 bg-black/20 backdrop-blur-[2px] animate-in fade-in duration-200 ${overlayZClass}`}
        aria-label="Fechar painel"
        onClick={onClose}
      />
      <div
        className={`fixed inset-y-0 right-0 ${widthClass} bg-white shadow-[-10px_0_30px_rgba(0,0,0,0.05)] flex flex-col animate-in slide-in-from-right duration-300 border-l border-slate-200 ${zClass}`}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 p-1 rounded-md hover:bg-slate-100 transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
            <span className="text-[15px] font-bold text-slate-800 truncate">Dados do contato</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              className="p-1.5 rounded-md text-rose-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
              title="Bloquear"
            >
              <Ban className="w-4 h-4" />
            </button>
            {onDelete && (
              <button
                type="button"
                onClick={onDelete}
                className="p-1.5 rounded-md text-rose-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                title="Excluir"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            {onEdit && (
              <button
                type="button"
                onClick={onEdit}
                className="p-1.5 rounded-md text-indigo-500 hover:text-indigo-700 hover:bg-indigo-50 transition-colors"
                title="Editar"
              >
                <Pencil className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex border-b border-slate-100 shrink-0 overflow-x-auto">
          {(
            [
              { key: 'details' as const, icon: AlignLeft, label: 'Detalhes', iconColor: 'text-violet-600' },
              { key: 'scheduled' as const, icon: Clock, label: 'Agendadas', iconColor: 'text-amber-500' },
              { key: 'files' as const, icon: Folder, label: 'Arquivos', iconColor: 'text-sky-500' },
              { key: 'chats' as const, icon: MessageSquare, label: 'Conversas', iconColor: 'text-emerald-500' },
              { key: 'panels' as const, icon: Inbox, label: 'Painéis', iconColor: 'text-purple-500' },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = detailsTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setDetailsTab(tab.key)}
                className={`flex-1 min-w-[72px] flex flex-col items-center gap-1 py-3 px-1 text-[9px] font-bold uppercase tracking-wider transition-colors ${
                  active ? 'border-b-2 border-violet-600' : 'border-b-2 border-transparent'
                }`}
                title={tab.label}
              >
                <Icon className={`w-4 h-4 ${tab.iconColor}`} />
                <span className={active ? 'text-violet-600' : 'text-slate-400'}>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto min-h-0">
          {loadingContact && !contact ? (
            <div className="p-8 text-center text-sm text-slate-500">Carregando contato…</div>
          ) : !contact ? (
            <div className="p-8 text-center text-sm text-slate-500">Contato não encontrado.</div>
          ) : detailsTab === 'details' ? (
            <div>
              <div className="bg-slate-50 py-8 flex flex-col items-center border-b border-slate-100">
                <div className="relative">
                  <div className="rounded-full border-4 border-white shadow-md bg-slate-100 overflow-hidden">
                    <ContactAvatar name={contact.name} url={contact.profilePicUrl} contactId={contact.id} size="lg" />
                  </div>
                  <img
                    src="/whatsapp.webp"
                    alt="WhatsApp"
                    className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full border-2 border-white bg-white shadow-sm object-contain"
                  />
                </div>
                <h2 className="text-[18px] font-black text-slate-800 mt-3 text-center px-4">{contact.name}</h2>
                <p className="text-[13px] text-slate-500 mt-0.5">{contact.phone}</p>
              </div>

              <div className="p-5 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-emerald-50 flex items-center justify-center shrink-0">
                    <img src="/whatsapp.webp" alt="" className="w-5 h-5 object-contain" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Telefone</p>
                    <p className="text-[14px] font-semibold text-slate-800">{contact.phone}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-sky-50 text-sky-500 flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">E-mail</p>
                    <p className="text-[14px] font-semibold text-slate-800 truncate">{contact.email || '—'}</p>
                  </div>
                  {contact.email ? (
                    <button
                      type="button"
                      onClick={() => navigator.clipboard.writeText(contact.email || '')}
                      className="px-2.5 py-1.5 text-[11px] font-bold text-slate-400 bg-slate-50 hover:bg-slate-100 rounded-lg flex items-center gap-1 transition-colors shrink-0"
                    >
                      <Copy className="w-3 h-3" /> Copiar
                    </button>
                  ) : null}
                </div>

                <div className="border-t border-slate-100 pt-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Tag className="w-4 h-4 text-indigo-500" />
                      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Etiquetas</p>
                    </div>
                    {!isEditingTags && (
                      <button
                        type="button"
                        onClick={() => {
                          setLocalTags(contact.tags || []);
                          setIsEditingTags(true);
                          setTagInput('');
                          setTagColorPickerOpen(false);
                        }}
                        className="text-slate-400 hover:text-indigo-600 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {!isEditingTags ? (
                    <div className="flex flex-wrap gap-1.5">
                      {contact.tags && contact.tags.length > 0 ? (
                        contact.tags.map((tag, i) => {
                          const t = typeof tag === 'string' ? { text: tag, color: 'bg-slate-500' } : tag;
                          return (
                            <span
                              key={i}
                              className={`${t.color} text-white px-2.5 py-1 rounded-full text-[11px] font-bold shadow-sm`}
                            >
                              {t.text}
                            </span>
                          );
                        })
                      ) : (
                        <span className="text-[13px] text-slate-400 italic">Nenhuma etiqueta</span>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {localTags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {localTags.map((t, i) => (
                            <span
                              key={i}
                              className={`${t.color} text-white pl-2.5 pr-1.5 py-1 rounded-full text-[11px] font-bold shadow-sm inline-flex items-center gap-1`}
                            >
                              {t.text}
                              <button
                                type="button"
                                onClick={() => handleRemoveTag(i)}
                                className="hover:bg-white/20 rounded-full p-0.5 transition-colors"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="flex items-center gap-2 bg-slate-50 rounded-xl p-2 border border-slate-200">
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setTagColorPickerOpen((v) => !v)}
                            className={`w-6 h-6 rounded-full ${tagColor} shrink-0 border-2 border-white shadow-sm`}
                          />
                          {tagColorPickerOpen && (
                            <div className="absolute top-8 left-0 z-[250] bg-white rounded-xl shadow-xl border border-slate-200 p-2 grid grid-cols-5 gap-1.5 w-[160px] animate-in fade-in zoom-in-95 duration-150">
                              {TAG_COLORS.map((c) => (
                                <button
                                  key={c}
                                  type="button"
                                  onClick={() => {
                                    setTagColor(c);
                                    setTagColorPickerOpen(false);
                                  }}
                                  className={`w-6 h-6 rounded-full ${c} hover:scale-110 transition-transform ${tagColor === c ? 'ring-2 ring-offset-1 ring-indigo-400' : ''}`}
                                />
                              ))}
                            </div>
                          )}
                        </div>
                        <input
                          value={tagInput}
                          onChange={(e) => setTagInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddTag();
                            }
                          }}
                          placeholder="Buscar ou criar tag..."
                          className="flex-1 bg-transparent text-sm text-slate-700 focus:outline-none placeholder:text-slate-400"
                        />
                      </div>
                      {tagInput.trim() && !localTags.some((t) => t.text === tagInput.trim()) && (
                        <button
                          type="button"
                          onClick={handleAddTag}
                          className="text-[12px] text-indigo-600 font-bold hover:text-indigo-800 transition-colors"
                        >
                          + Criar &quot;{tagInput.trim()}&quot;
                        </button>
                      )}
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setIsEditingTags(false)}
                          className="flex-1 py-2 text-[12px] font-bold text-slate-500 bg-slate-100 rounded-xl hover:bg-slate-200 transition-colors"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveTags()}
                          disabled={savingTags}
                          className="flex-1 py-2 text-[12px] font-bold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition-colors disabled:opacity-50"
                        >
                          {savingTags ? 'Salvando...' : 'Salvar'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="border-t border-slate-100 pt-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Bot className="w-4 h-4 text-violet-500" />
                      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Sequências</p>
                    </div>
                    <button type="button" className="text-slate-400 hover:text-indigo-600 transition-colors">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <span className="text-[13px] text-slate-400 italic">Nenhuma sequência</span>
                </div>

                <div className="border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setNotesAccordionOpen((v) => !v)}
                    className="w-full flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <StickyNote className="w-4 h-4 text-amber-500" />
                      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Notas Internas</p>
                    </div>
                    {notesAccordionOpen ? (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </button>
                  {notesAccordionOpen && (
                    <div className="mt-3 bg-amber-50/60 border border-amber-100 rounded-xl p-3.5">
                      <p className="text-[13px] text-slate-600 whitespace-pre-wrap leading-relaxed">
                        {contact.notesInternal || 'Nenhuma nota registrada.'}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : detailsTab === 'scheduled' ? (
            <div className="p-4">
              {loadingScheduled ? (
                <p className="text-center text-sm text-slate-400 py-12">Carregando…</p>
              ) : scheduledRows.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
                  <Clock className="w-10 h-10 text-slate-200 mb-4" />
                  <p className="text-[14px] font-semibold text-slate-500">Nenhuma mensagem agendada</p>
                  <p className="text-[12px] text-slate-400 mt-1">Agendamentos pendentes aparecem aqui.</p>
                </div>
              ) : (
                <ul className="space-y-2">
                  {scheduledRows.map((r) => (
                    <li
                      key={r.id}
                      className="rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2.5 flex items-start gap-2"
                    >
                      <Calendar className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-500">
                          {r.targetType === 'chatbot' ? 'Chatbot' : 'Modelo'} #{r.targetId}
                        </p>
                        <p className="text-sm font-medium text-slate-800">{formatAppDateTime(r.scheduledAt)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : detailsTab === 'files' ? (
            <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
              <Folder className="w-10 h-10 text-slate-200 mb-4" />
              <p className="text-[14px] font-semibold text-slate-500">Nenhum arquivo encontrado</p>
              <p className="text-[12px] text-slate-400 mt-1">Mídias e documentos trocados aparecerão aqui.</p>
            </div>
          ) : detailsTab === 'chats' ? (
            <div className="p-4 space-y-3">
              {loadingConversations ? (
                <p className="text-center text-sm text-slate-400 py-8">Carregando…</p>
              ) : conversations.length === 0 ? (
                <p className="text-center text-sm text-slate-400 py-8">Nenhuma conversa encontrada.</p>
              ) : (
                conversations.map((conv) => (
                  <div
                    key={conv.id}
                    className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 hover:bg-slate-50 transition-colors"
                  >
                    <div className="relative shrink-0">
                      <ContactAvatar name={contact.name} url={contact.profilePicUrl} contactId={contact.id} size="sm" />
                      <img
                        src="/whatsapp.webp"
                        alt=""
                        className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full border border-white bg-white shadow-sm object-contain"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[14px] font-semibold text-slate-800 truncate">{contact.name}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {conv.instanceId} · {conv.status}
                        {conv.protocolNumber ? ` · ${conv.protocolNumber}` : ''}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {formatAppDateTime(conv.lastInteraction || conv.updatedAt)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md">
                        {conv.teamName || conv.agentName || 'Geral'}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="flex flex-col py-6 px-4 overflow-y-auto min-h-0">
              <div className="flex items-center justify-between gap-2 mb-4">
                <p className="text-[13px] font-semibold text-slate-700">Itens do painel</p>
                <span className="inline-flex items-center justify-center min-w-[26px] h-7 px-2 rounded-full bg-indigo-100 text-indigo-700 text-[12px] font-bold">
                  {loadingPanels ? '…' : panelItemsCount}
                </span>
              </div>
              {loadingPanels ? (
                <p className="text-sm text-slate-400 text-center py-8">Carregando…</p>
              ) : panelItemsCount === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <Inbox className="w-10 h-10 text-slate-200 mb-4" />
                  <p className="text-[14px] font-semibold text-slate-500">Nenhum item encontrado</p>
                  <p className="text-[12px] text-slate-400 mt-1 max-w-[260px]">
                    Itens de funil vinculados a este contato aparecem aqui.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {FUNNEL_BOARDS.map((board) => {
                    const itemsHere = panelItems.filter((it) => it.panelId === board.id);
                    if (itemsHere.length === 0) return null;
                    return (
                      <div key={board.id}>
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-[12px] font-bold text-slate-800">{board.name}</span>
                          <span className="inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-bold">
                            {itemsHere.length}
                          </span>
                        </div>
                        <ul className="space-y-2">
                          {itemsHere.map((it) => (
                            <li key={it.id}>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedTask(it);
                                  setTaskDrawerOpen(true);
                                }}
                                className="w-full text-left rounded-xl border border-slate-200 bg-white hover:border-indigo-300 hover:shadow-sm px-3 py-2.5 transition-all"
                              >
                                <p className="text-[11px] font-mono text-slate-400">{panelPublicId(it)}</p>
                                <p className="text-[14px] font-semibold text-slate-800 mt-0.5">{it.title}</p>
                                <p className="text-[12px] text-slate-500 mt-1">{it.phaseName}</p>
                                <p className="text-[13px] font-bold text-emerald-700 mt-1">{formatPanelCurrency(it.value)}</p>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <TaskDrawer
        item={selectedTask}
        open={taskDrawerOpen}
        onClose={() => {
          setTaskDrawerOpen(false);
          setSelectedTask(null);
        }}
        contactName={contact?.name}
        onUpdated={() => void handleTaskDrawerUpdated()}
      />
    </>
  );
}
