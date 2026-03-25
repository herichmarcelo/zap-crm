import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import {
  Send,
  MessageSquare,
  Paperclip,
  Smile,
  Mic,
  X,
  ChevronDown,
  Hash,
  ArrowRight,
  Archive,
  Image as ImageIcon,
  Video,
  Music2,
  FileText,
  Mail,
  MessageCircleMore,
  CalendarClock,
  Bot,
  NotebookText,
  Pencil,
  Tag,
  User,
  Lock,
  StickyNote,
  Info,
  Eye,
  LayoutGrid,
  Calendar,
  DollarSign,
  Check,
  Plus,
  ChevronLeft,
  ChevronRight,
  ListCollapse,
  Reply,
  Trash2,
} from 'lucide-react';
import EmojiPicker, { Theme, SkinTones, type EmojiClickData } from 'emoji-picker-react';
import { useCRM } from '../context/CRMContext';
import { useSettings } from '../context/SettingsContext';
import { API_URL, authHeaders, getPixReceiverDefaults } from '../config';
import { sendPixCharge } from '../api/sendPix';
import { PixModal, type PixModalSubmitPayload } from './PixModal';
import { ContactAvatar } from './ContactAvatar';
import { splitStoredPhoneToDdiAndNumber } from '../data/countryDdiOptions';
import { PhoneDdiField } from './PhoneDdiField';
import { TaskDrawer } from './TaskDrawer';
import type { PanelItemDto } from '../constants/panelFunnels';
import { FUNNEL_BOARDS, formatPanelCurrency } from '../constants/panelFunnels';
import { ScheduleMessageModal } from './ScheduleMessageModal';
import { ScheduledListModal } from './ScheduledListModal';
import { ContactInfoSidebar } from './ContactInfoSidebar';
import { ChatAudioBubble } from './ChatAudioBubble';
import {
  pickRecorderMime,
  isMediaPlaceholderBody,
  resolveChatAudioSrc,
  MIN_VOICE_BLOB_BYTES,
} from '../utils/audio';

const MONTH_NAMES_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

function formatMonthYearPt(d: Date): string {
  return `${MONTH_NAMES_PT[d.getMonth()]} ${d.getFullYear()}`;
}

/** Parse dueDate stored as dd/mm/yyyy or legacy yyyy-mm-dd */
function parseDueDateParts(s: string | null): { y: number; m: number; d: number } | null {
  if (!s) return null;
  if (s.includes('/')) {
    const [da, mo, ye] = s.split('/').map(Number);
    if (ye && mo && da) return { y: ye, m: mo - 1, d: da };
  }
  if (s.includes('-')) {
    const [ye, mo, da] = s.split('-').map(Number);
    if (ye && mo && da) return { y: ye, m: mo - 1, d: da };
  }
  return null;
}

function formatDueDateBr(y: number, mZeroBased: number, day: number): string {
  const dd = String(day).padStart(2, '0');
  const mm = String(mZeroBased + 1).padStart(2, '0');
  return `${dd}/${mm}/${y}`;
}

/** Converte valor digitado (ex.: 1.234,56) para número. */
function parseBrlToNumber(s: string): number {
  if (!s?.trim()) return 0;
  const normalized = s.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(normalized);
  return Number.isFinite(n) ? n : 0;
}

function dueDateBrToIso(br: string): string | null {
  const p = parseDueDateParts(br);
  if (!p) return null;
  return new Date(p.y, p.m, p.d, 12, 0, 0).toISOString();
}

interface Msg {
  id: number;
  body: string;
  fromMe: boolean;
  timestamp: string;
  externalId?: string | null;
  aiIntent?: string;
  aiSuggestion?: string;
  aiPriority?: string;
  isInternalNote?: boolean;
  isSystemEvent?: boolean;
  type?: string | null;
  mediaUrl?: string | null;
  senderMetadataJson?: string | null;
}

interface ChatWindowProps {
  activeChat: {
    id: number;
    contact: { id: number; name: string; phone: string; profilePicUrl?: string; email?: string; instagram?: string; notesInternal?: string; tags?: { text: string; color: string }[] };
    instanceId?: string;
    protocolNumber?: string | null;
    awaitingAgentAccept?: boolean;
    status?: string;
    closedAt?: string | null;
  } | null;
  messages: Msg[];
  onSendMessage: (
    text: string,
    opts?: { quotedStanzaId?: string; quotedPreview?: string },
  ) => void;
}

function groupByDate(msgs: Msg[]) {
  const groups: { label: string; items: Msg[] }[] = [];
  msgs.forEach(msg => {
    const d = new Date(msg.timestamp);
    const today = new Date();
    const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);

    let label: string;
    if (d.toDateString() === today.toDateString()) label = 'Hoje';
    else if (d.toDateString() === yesterday.toDateString()) label = 'Ontem';
    else label = d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });

    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(msg);
    else groups.push({ label, items: [msg] });
  });
  return groups;
}

function isEmojiOnly(text: string) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return false;

  // Se tiver letras/dígitos, não é "só emoji" (ex: "Mídia enviada", "Olá")
  if (/[0-9A-Za-zÀ-ÿ]/.test(trimmed)) return false;

  const compact = trimmed.replace(/\s+/g, '');
  if (!compact) return false;
  if (compact.length > 30) return false;

  // Preferimos uma heurística via propriedades Unicode quando disponível.
  // Se o runtime não suportar, usamos fallback por ranges.
  try {
    // Extended_Pictographic cobre praticamente todos os emojis/reactions.
    // Incluímos VS16 (FE0F) e ZWJ para sequências.
    return /^[\p{Extended_Pictographic}\uFE0F\u200D]+$/u.test(compact);
  } catch {
    // Fallback: variação, ZWJ e faixas comuns + surrogate-pairs (quase todos emojis).
    return /^(?:[\uFE0F\u200D\u20E3]|[\u2600-\u26FF]|[\u2700-\u27BF]|[\u2300-\u23FF]|[\u23BE-\u23FA]|[\u2B00-\u2BFF]|[\uD83C-\uDBFF][\uDC00-\uDFFF])+$/.test(compact);
  }
}

const REPLY_PREFIXES = ['__reply__:', '_reply_:'] as const;
// Compatibilidade com formatos que podem chegar via integrações:
// - WhatsApp Web / alguns fluxos: "_reaction_:<targetId>:<emoji>"
// - Implementação interna anterior (legado): "__reaction__:<targetId>:<emoji>"
// - Algumas integrações: "reaction:<targetId>:<emoji>"
const REACTION_SEND_PREFIX = '_reaction_:';
const REACTION_REGEX = /^(?:__reaction__|_reaction_|reaction|eaction):([^:]+):(.+)$/i;
const REACTION_RELAXED_REGEX =
  /(?:__reaction__|_reaction_|reaction|eaction)\s*[:：]\s*([^:：\s]+)\s*[:：]\s*([\s\S]+)/i;

function parseReply(body: string) {
  const normalized = String(body || '');
  let rest: string | null = null;
  for (const prefix of REPLY_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      rest = normalized.slice(prefix.length);
      break;
    }
  }
  if (rest == null) return null;
  const nl = rest.indexOf('\n');
  if (nl === -1) {
    /** Uma linha só: não exibe bloco citado (evita “quote” vazio embaixo); trata como texto normal. */
    return { quote: null as string | null, content: rest.trim() };
  }
  const quote = rest.slice(0, nl).trim();
  const content = rest.slice(nl + 1);
  return { quote: quote || null, content };
}

function parseReaction(body: string) {
  // Remove caracteres invisíveis comuns em payloads copiados/serializados
  // que podem quebrar regex de início/fim de string.
  const normalized = String(body || '')
    .replace(/[\u200B-\u200D\uFEFF\u2060]/g, '')
    .trim();

  const strictMatch = normalized.match(REACTION_REGEX);
  const match = strictMatch ?? normalized.match(REACTION_RELAXED_REGEX);
  if (!match) return null;
  const targetId = String(match[1] ?? '').trim();
  const emoji = String(match[2] ?? '')
    .replace(/[\u200B-\u200D\uFEFF\u2060]/g, '')
    .trim();
  if (!targetId || !emoji) return null;
  return { targetId, emoji };
}

function parseBodyForDisplay(body: string) {
  const parsed = parseReply(body);
  if (!parsed) return { quote: null as string | null, content: String(body || '') };
  return { quote: parsed.quote, content: parsed.content };
}

/** Quem escreveu o trecho citado: em mensagem nossa, citamos o contato; em mensagem deles, citamos a nós. */
function quotedAuthorForDisplay(msgFromMe: boolean, contactName: string, selfName: string): string {
  return msgFromMe ? contactName : selfName || 'Você';
}

/** Texto curto para preview ao responder (evita encadear `__reply__` gigante). */
function replyPreviewSnippet(m: Msg): string {
  const d = parseBodyForDisplay(String(m.body || ''));
  const sig = parseSignature(d.content);
  const core = d.quote ? `${d.quote} · ${sig.text}` : sig.text;
  const t = core.replace(/\s+/g, ' ').trim();
  return t.length > 160 ? `${t.slice(0, 160)}…` : t;
}

function parseSignature(text: string): { senderName: string | null; text: string } {
  if (!text) return { senderName: null, text: '' };
  const md = text.match(/^\*([^*]+) diz:\*\s*([\s\S]*)$/);
  if (md) return { senderName: md[1].trim(), text: md[2].trim() };
  const oneLine = text.match(/^(.+?)\s+diz:\s+([\s\S]+)$/i);
  if (oneLine) return { senderName: oneLine[1].trim(), text: oneLine[2].trim() };
  const nl = text.indexOf('\n');
  const firstLine = nl === -1 ? text : text.slice(0, nl);
  const rest = nl === -1 ? '' : text.slice(nl + 1);
  const plain = firstLine.match(/^(.+?)\s+diz:\s*$/i);
  if (plain) return { senderName: plain[1].trim(), text: rest.trim() };
  return { senderName: null, text };
}

function userAvatarUrl(user: unknown): string | null {
  if (!user || typeof user !== 'object') return null;
  const u = user as Record<string, unknown>;
  const a = u.profilePicUrl ?? u.avatarUrl;
  return typeof a === 'string' && a.trim() ? a.trim() : null;
}

/** Nome acima da bolha (texto ou áudio): assinatura no corpo ou `sender_name` no JSON do CRM. */
function senderLabelAboveBubble(msg: Msg, displayContent: string): string | null {
  const sig = parseSignature(displayContent);
  if (sig.senderName) return sig.senderName;
  const raw = msg.senderMetadataJson;
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const j = JSON.parse(raw) as { sender_name?: string };
    const n = String(j?.sender_name ?? '').trim();
    return n || null;
  } catch {
    return null;
  }
}

type ReactionBundle = { msg: Msg; reactions: string[] };

function attachReactions(items: Msg[]): ReactionBundle[] {
  const bundles: ReactionBundle[] = [];
  for (const msg of items) {
    const body = String(msg.body || '');

    // Reação sintética gerada pelo próprio CRM: "__reaction__:<targetId>:<emoji>"
    const parsedReaction = parseReaction(body);
    if (parsedReaction) {
      const targetIndex = bundles.findIndex(
        b => String(b.msg.externalId ?? b.msg.id) === String(parsedReaction.targetId),
      );
      const attachIndex = targetIndex !== -1 ? targetIndex : bundles.length - 1;
      if (attachIndex >= 0) {
        bundles[attachIndex].reactions.push(parsedReaction.emoji);
      } else {
        // Se a reação veio antes da mensagem alvo (ou a lista carregou incompleta),
        // ainda assim precisamos renderizar algo (para não "sumir" do chat).
        bundles.push({ msg, reactions: [parsedReaction.emoji] });
      }
      continue;
    }

    // Reação do WhatsApp (emoji-only) deve aparecer no rodapé da mensagem anterior.
    if (isEmojiOnly(body)) {
      if (bundles.length > 0) {
        bundles[bundles.length - 1].reactions.push(body.trim());
      } else {
        // Mesma lógica acima: chegou primeiro, então vira um bundle próprio.
        bundles.push({ msg, reactions: [body.trim()] });
      }
      continue;
    }

    bundles.push({ msg, reactions: [] });
  }
  return bundles;
}

export const ChatWindow = ({ activeChat, messages, onSendMessage }: ChatWindowProps) => {
  const { formatAppTime, formatAppDateTime } = useSettings();
  const { transferConversation, closeConversation, currentUser, setActiveChat, acceptAttendance, socket, sendVoiceMessage } =
    useCRM() as any;
  const [text, setText] = useState('');
  const [voiceSending, setVoiceSending] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordMimeRef = useRef<string>('');
  const recordStreamRef = useRef<MediaStream | null>(null);
  const stopVoiceOnceRef = useRef(false);

  // Reply / context menu
  const [replyTo, setReplyTo] = useState<Msg | null>(null);
  const replyToRef = useRef<Msg | null>(null);
  replyToRef.current = replyTo;
  const [reactionPickerOpen, setReactionPickerOpen] = useState(false);
  const [reactionTarget, setReactionTarget] = useState<Msg | null>(null);
  const [clipMenuOpen, setClipMenuOpen] = useState(false);
  const [isPixModalOpen, setIsPixModalOpen] = useState(false);
  const [pixSubmitting, setPixSubmitting] = useState(false);
  const [pixError, setPixError] = useState<string | null>(null);
  const clipMenuRef = useRef<HTMLDivElement | null>(null);
  
  // Modals state
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transferType, setTransferType] = useState<'equipe' | 'atendente'>('equipe');
  const [selectedTransferTarget, setSelectedTransferTarget] = useState<number | null>(null);
  const [agents, setAgents] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);

  const [isConcluirModalOpen, setIsConcluirModalOpen] = useState(false);
  const [includeCsatOnClose, setIncludeCsatOnClose] = useState(false);
  const [archivingConversation, setArchivingConversation] = useState(false);

  const isReadOnlyChat = useMemo(() => {
    if (!activeChat) return false;
    const s = String(activeChat.status || '').toLowerCase();
    return (
      s === 'closed' ||
      s === 'archived' ||
      s === 'finalizado' ||
      s === 'concluído' ||
      s === 'concluido'
    );
  }, [activeChat?.status, activeChat?.id]);

  const [isDetailsDrawerOpen, setIsDetailsDrawerOpen] = useState(false);
  const [isPipelineMenuOpen, setIsPipelineMenuOpen] = useState(false);
  const [isNewItemModalOpen, setIsNewItemModalOpen] = useState(false);
  const [selectedBoard, setSelectedBoard] = useState<string | null>(null);
  const [newItemForm, setNewItemForm] = useState({ title: '', description: '', value: '' });
  const [dueDate, setDueDate] = useState<string | null>(null);
  const [currentMonth, setCurrentMonth] = useState(() => new Date());
  const [assignee, setAssignee] = useState<{ id: number; name: string } | null>(null);
  const [itemTags, setItemTags] = useState<{ text: string; color: string }[]>([]);
  const [activePopover, setActivePopover] = useState<'date' | 'assignee' | 'tags' | null>(null);
  const [itemTagInput, setItemTagInput] = useState('');
  const [itemTagColor, setItemTagColor] = useState('bg-indigo-500');

  const MOCK_USERS = [
    { id: 1, name: 'Herich Marcelo' },
    { id: 2, name: 'Administrador' },
    { id: 3, name: 'Atendente 1' },
  ];

  const ITEM_TAG_COLORS = [
    'bg-red-500', 'bg-orange-500', 'bg-amber-500', 'bg-emerald-500',
    'bg-sky-500', 'bg-indigo-500', 'bg-purple-500', 'bg-pink-500',
  ];

  const [savingPanelItem, setSavingPanelItem] = useState(false);
  const [panelItems, setPanelItems] = useState<PanelItemDto[]>([]);
  const [selectedTask, setSelectedTask] = useState<PanelItemDto | null>(null);
  const [taskDrawerOpen, setTaskDrawerOpen] = useState(false);
  const [panelItemToast, setPanelItemToast] = useState<string | null>(null);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [schedulePendingCount, setSchedulePendingCount] = useState<number | null>(null);
  const [isScheduledListOpen, setIsScheduledListOpen] = useState(false);
  const [isEditContactOpen, setIsEditContactOpen] = useState(false);
  const [editForm, setEditForm] = useState({ name: '', ddi: '+55', number: '', email: '', notesInternal: '', tagsRaw: '' });
  const [editSubmitting, setEditSubmitting] = useState(false);

  const openEditContact = () => {
    if (!activeChat) return;
    const c = activeChat.contact;
    const { ddi, number } = splitStoredPhoneToDdiAndNumber(c.phone);
    setEditForm({
      name: c.name || '',
      ddi,
      number,
      email: (c as any).email || '',
      notesInternal: (c as any).notesInternal || '',
      tagsRaw: (c.tags || []).map((t: any) => typeof t === 'string' ? t : t.text).join(', '),
    });
    setIsEditContactOpen(true);
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChat) return;
    setEditSubmitting(true);
    try {
      const phone = `${editForm.ddi.replace('+', '')}${editForm.number.replace(/\D/g, '')}`;
      const tags = editForm.tagsRaw
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .map((t) => ({ text: t, color: 'bg-slate-500' }));
      const res = await fetch(`${API_URL}/chat/contacts/${activeChat.contact.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editForm.name.trim(),
          phone,
          email: editForm.email.trim(),
          notesInternal: editForm.notesInternal.trim(),
          tags,
        }),
      });
      if (res.ok) {
        setIsEditContactOpen(false);
        setIsDetailsDrawerOpen(false);
      }
    } catch (err) {
      console.error('Failed to update contact', err);
    } finally {
      setEditSubmitting(false);
    }
  };

  const [showStartModal, setShowStartModal] = useState(false);
  const [availableBots, setAvailableBots] = useState<any[]>([]);
  const [startingBotId, setStartingBotId] = useState<number | null>(null);

  const [showChatbotModal, setShowChatbotModal] = useState(false);
  const [chatbotsList, setChatbotsList] = useState<any[]>([]);
  const [loadingBots, setLoadingBots] = useState(false);

  const [isNoteMode, setIsNoteMode] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [noteAttachOpen, setNoteAttachOpen] = useState(false);

  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showNoteEmojiPicker, setShowNoteEmojiPicker] = useState(false);
  const [preferredSkinTone, setPreferredSkinTone] = useState<SkinTones>(() => {
    const saved = localStorage.getItem('emojiSkinTone');
    return (saved as SkinTones) || SkinTones.NEUTRAL;
  });

  const contactId = activeChat?.contact?.id;

  const refreshSchedulePendingCount = useCallback(async () => {
    if (contactId == null) {
      setSchedulePendingCount(null);
      return;
    }
    try {
      const res = await fetch(
        `${API_URL}/chat/scheduled-messages/pending-count?contactId=${encodeURIComponent(String(contactId))}`,
        { headers: authHeaders(false) },
      );
      const data = await res.json().catch(() => ({}));
      setSchedulePendingCount(typeof data?.count === 'number' ? data.count : 0);
    } catch {
      setSchedulePendingCount(0);
    }
  }, [contactId]);

  useEffect(() => {
    setSchedulePendingCount(null);
  }, [contactId]);

  useEffect(() => {
    if (clipMenuOpen && contactId != null) void refreshSchedulePendingCount();
  }, [clipMenuOpen, contactId, refreshSchedulePendingCount]);

  useEffect(() => {
    if (!socket) return;
    const handler = (payload: { contactId?: number }) => {
      if (contactId != null && payload?.contactId === contactId) void refreshSchedulePendingCount();
    };
    socket.on('scheduledMessagesUpdated', handler);
    return () => {
      socket.off('scheduledMessagesUpdated', handler);
    };
  }, [socket, contactId, refreshSchedulePendingCount]);

  const handleSkinToneChange = (skinTone: SkinTones) => {
    setPreferredSkinTone(skinTone);
    localStorage.setItem('emojiSkinTone', skinTone);
  };
  const noteTextareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isReadOnlyChat) return;
    setIsNoteMode(false);
    setClipMenuOpen(false);
    setShowEmojiPicker(false);
    setShowNoteEmojiPicker(false);
    setNoteAttachOpen(false);
    setIsPipelineMenuOpen(false);
  }, [isReadOnlyChat]);

  const openStartModal = async () => {
    setShowStartModal(true);
    try {
      const res = await fetch(`${API_URL}/chat/chatbots`);
      const bots = await res.json();
      const userId = currentUser?.id;
      const filtered = (Array.isArray(bots) ? bots : []).filter((b: any) => {
        if (b.archived) return false;
        if (!b.agentIds || b.agentIds.length === 0) return true;
        return b.agentIds.includes(userId);
      });
      setAvailableBots(filtered);
    } catch {
      setAvailableBots([]);
    }
  };

  const handleStartChatbot = async (chatbotId: number) => {
    if (!activeChat) return;
    setStartingBotId(chatbotId);
    try {
      await fetch(`${API_URL}/chat/conversations/${activeChat.id}/start-chatbot`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatbotId }),
      });
      setShowStartModal(false);
    } catch (err) {
      console.error('Failed to start chatbot', err);
    } finally {
      setStartingBotId(null);
    }
  };

  useEffect(() => {
    if (!showChatbotModal) return;
    setLoadingBots(true);
    fetch(`${API_URL}/chat/chatbots`)
      .then((r) => r.json())
      .then((data) => {
        const userId = currentUser?.id;
        const filtered = (Array.isArray(data) ? data : []).filter((b: any) => {
          if (b.archived) return false;
          if (!b.agentIds || b.agentIds.length === 0) return true;
          return b.agentIds.includes(userId);
        });
        setChatbotsList(filtered);
      })
      .catch(() => setChatbotsList([]))
      .finally(() => setLoadingBots(false));
  }, [showChatbotModal]);

  const handleSelectChatbot = async (chatbotId: number) => {
    if (!activeChat) return;
    try {
      await fetch(`${API_URL}/chat/conversations/${activeChat.id}/start-chatbot`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatbotId }),
      });
    } catch (err) {
      console.error('Failed to start chatbot', err);
    }
    setShowChatbotModal(false);
  };

  const handleSaveNote = async () => {
    if (!activeChat || !noteText.trim() || savingNote) return;
    setSavingNote(true);
    try {
      const res = await fetch(`${API_URL}/chat/conversations/${activeChat.id}/internal-note`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: noteText.trim() }),
      });
      if (res.ok) {
        setNoteText('');
        setIsNoteMode(false);
      }
    } catch (err) {
      console.error('Failed to save note', err);
    } finally {
      setSavingNote(false);
    }
  };

  const handleSendPixPayment = async (payload: PixModalSubmitPayload): Promise<boolean> => {
    setPixError(null);
    if (!activeChat?.id) {
      setPixError('Não foi possível identificar esta conversa.');
      return false;
    }

    const defaults = getPixReceiverDefaults();
    const name = (defaults?.name ?? payload.recipientName).trim();
    const key = (defaults?.key ?? payload.key).trim();
    const keyType = String(defaults?.keyType ?? payload.keyType ?? 'CPF')
      .toUpperCase()
      .trim();

    if (!name || !key) {
      setPixError(
        'Informe nome do beneficiário e chave PIX no modal, ou defina no .env do frontend: VITE_PIX_RECEIVER_NAME, VITE_PIX_RECEIVER_KEY e opcionalmente VITE_PIX_RECEIVER_KEY_TYPE.',
      );
      return false;
    }

    const valorFormatado = payload.amount.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });
    const title = `Cobrança ${valorFormatado}`;
    const description =
      payload.description.trim() || `Pagamento no valor de ${valorFormatado}`;

    setPixSubmitting(true);
    try {
      await sendPixCharge({
        conversationId: activeChat.id,
        title,
        description,
        name,
        key,
        keyType,
        amount: payload.amount,
      });
      return true;
    } catch (err) {
      console.error(err);
      setPixError(err instanceof Error ? err.message : 'Erro ao enviar cobrança PIX');
      return false;
    } finally {
      setPixSubmitting(false);
    }
  };

  const resetNewItemModalFields = useCallback(() => {
    setNewItemForm({ title: '', description: '', value: '' });
    setDueDate(null);
    setAssignee(null);
    setItemTags([]);
    setActivePopover(null);
    setItemTagInput('');
    setItemTagColor('bg-indigo-500');
    setCurrentMonth(new Date());
  }, []);

  const loadPanelItems = useCallback(async () => {
    const cid = activeChat?.contact?.id;
    if (!cid) {
      setPanelItems([]);
      return;
    }
    try {
      const res = await fetch(`${API_URL}/panel-items?contactId=${cid}`, {
        headers: authHeaders(false),
      });
      const data = await res.json().catch(() => []);
      setPanelItems(Array.isArray(data) ? data : []);
    } catch {
      setPanelItems([]);
    }
  }, [activeChat?.contact?.id]);

  const handleTaskDrawerUpdated = useCallback(async () => {
    const cid = activeChat?.contact?.id;
    if (!cid) return;
    try {
      const res = await fetch(`${API_URL}/panel-items?contactId=${cid}`, {
        headers: authHeaders(false),
      });
      const data = await res.json().catch(() => []);
      const list = Array.isArray(data) ? data : [];
      setPanelItems(list);
      setSelectedTask((prev) => (prev ? list.find((x) => x.id === prev.id) ?? prev : null));
    } catch {
      /* ignore */
    }
  }, [activeChat?.contact?.id]);

  const handleSaveItem = async () => {
    if (!activeChat?.contact?.id || !newItemForm.title.trim()) return;
    if (!selectedBoard) {
      alert('Selecione um funil (painel) antes de salvar.');
      return;
    }
    setSavingPanelItem(true);
    try {
      const res = await fetch(`${API_URL}/panel-items`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          title: newItemForm.title.trim(),
          description: newItemForm.description.trim() || null,
          dueDate: dueDate ? dueDateBrToIso(dueDate) : null,
          assigneeId: assignee?.id ?? null,
          contactId: activeChat.contact.id,
          value: parseBrlToNumber(newItemForm.value),
          tags: itemTags,
          panelId: selectedBoard,
          phaseKey: 'base_zero',
        }),
      });
      if (!res.ok) {
        const t = await res.text();
        throw new Error(t || 'Erro ao salvar item');
      }
      await loadPanelItems();
      setPanelItemToast('Item salvo no painel!');
      window.setTimeout(() => setPanelItemToast(null), 3500);
      resetNewItemModalFields();
      setIsNewItemModalOpen(false);
    } catch (e) {
      console.error(e);
      alert(e instanceof Error ? e.message : 'Erro ao salvar item');
    } finally {
      setSavingPanelItem(false);
    }
  };

  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!clipMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!clipMenuRef.current || !target) return;
      if (!clipMenuRef.current.contains(target)) setClipMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [clipMenuOpen]);

  useEffect(() => {
    if (isTransferModalOpen) {
      fetch(`${API_URL}/chat/agents`).then(r => r.json()).then(setAgents);
      fetch(`${API_URL}/chat/teams`).then(r => r.json()).then(setTeams);
    }
  }, [isTransferModalOpen]);

  useEffect(() => {
    void loadPanelItems();
  }, [loadPanelItems]);

  const handleScroll = useCallback(() => {
    const el = scrollAreaRef.current;
    if (!el) return;
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBtn(distFromBottom > 200);
  }, []);

  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnlyChat) return;
    if (activeChat?.awaitingAgentAccept) return;
    if (!text.trim()) return;
    const content = text.trim();
    const quoteLine = replyTo
      ? String(replyTo.body || '')
          .replace(/\r\n/g, '\n')
          .split('\n')
          .join(' ')
          .trim()
          .slice(0, 800)
      : '';
    const payload = replyTo ? `${REPLY_PREFIXES[0]}${quoteLine}\n${content}` : content;
    const qid = replyTo?.externalId != null ? String(replyTo.externalId).trim() : '';
    onSendMessage(
      payload,
      replyTo && qid ? { quotedStanzaId: qid, quotedPreview: quoteLine } : undefined,
    );
    setReplyTo(null);
    setText('');
    inputRef.current?.focus();
  };

  const sendReaction = (emoji: string) => {
    if (isReadOnlyChat) return;
    if (!reactionTarget) return;
    const trimmed = String(emoji || '').trim();
    if (!trimmed) return;
    const targetKey = reactionTarget.externalId ?? String(reactionTarget.id);
    onSendMessage(`${REACTION_SEND_PREFIX}${targetKey}:${trimmed}`);
    setReactionPickerOpen(false);
    setReactionTarget(null);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e as any);
    }
  };

  const startVoiceRecording = async () => {
    if (isRecording) return;
    if (isReadOnlyChat || activeChat?.awaitingAgentAccept || voiceSending) return;
    if (text.trim()) return;
    const mime = pickRecorderMime();
    if (!mime) {
      alert('Seu navegador não suporta gravação de áudio.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordStreamRef.current = stream;
      recordChunksRef.current = [];
      recordMimeRef.current = mime;
      const rec = new MediaRecorder(stream, { mimeType: mime });
      rec.ondataavailable = (ev) => {
        if (ev.data.size) recordChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        recordStreamRef.current = null;
      };
      rec.start(250);
      mediaRecorderRef.current = rec;
      stopVoiceOnceRef.current = false;
      setRecordingSeconds(0);
      setIsRecording(true);
    } catch (e) {
      console.error(e);
      alert('Não foi possível acessar o microfone.');
    }
  };

  const cancelVoiceRecording = () => {
    const rec = mediaRecorderRef.current;
    mediaRecorderRef.current = null;
    setIsRecording(false);
    setRecordingSeconds(0);
    recordChunksRef.current = [];
    stopVoiceOnceRef.current = false;
    if (rec && rec.state !== 'inactive') {
      rec.onstop = () => {
        recordStreamRef.current?.getTracks().forEach((t) => t.stop());
        recordStreamRef.current = null;
      };
      rec.stop();
    } else {
      recordStreamRef.current?.getTracks().forEach((t) => t.stop());
      recordStreamRef.current = null;
    }
  };

  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecordingSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [isRecording]);

  const stopVoiceRecordingAndSend = async () => {
    if (stopVoiceOnceRef.current) return;
    const rec = mediaRecorderRef.current;
    if (!rec || rec.state === 'inactive') {
      setIsRecording(false);
      mediaRecorderRef.current = null;
      return;
    }
    stopVoiceOnceRef.current = true;
    setIsRecording(false);
    setRecordingSeconds(0);
    await new Promise<void>((resolve) => {
      rec.addEventListener('stop', () => resolve(), { once: true });
      rec.stop();
    });
    mediaRecorderRef.current = null;
    const mime = recordMimeRef.current || 'audio/webm';
    const blob = new Blob(recordChunksRef.current, { type: mime });
    recordChunksRef.current = [];
    if (blob.size < MIN_VOICE_BLOB_BYTES) {
      stopVoiceOnceRef.current = false;
      alert('Gravação muito curta. Segure um pouco mais e envie de novo.');
      return;
    }

    const rt = replyToRef.current;
    const qid = rt?.externalId != null ? String(rt.externalId).trim() : '';
    const quoteLine = rt
      ? String(rt.body || '')
          .replace(/\r\n/g, '\n')
          .split('\n')
          .join(' ')
          .trim()
          .slice(0, 800)
      : '';

    setVoiceSending(true);
    try {
      await sendVoiceMessage(blob, rt && qid ? { quotedStanzaId: qid, quotedPreview: quoteLine } : undefined);
      setReplyTo(null);
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : 'Erro ao enviar áudio');
    } finally {
      setVoiceSending(false);
      stopVoiceOnceRef.current = false;
    }
  };

  const handleTransferSubmit = async () => {
    if (!activeChat || selectedTransferTarget === null) return;
    await transferConversation(activeChat.id, selectedTransferTarget, transferType === 'atendente' ? 'agent' : 'team');
    setIsTransferModalOpen(false);
  };

  /** Encerra atendimento; opcionalmente dispara CSAT nativo antes do persist (backend). */
  const handleArchiveConversation = async () => {
    if (!activeChat) return;
    setArchivingConversation(true);
    try {
      await closeConversation(activeChat.id, { sendCsat: includeCsatOnClose });
    } finally {
      setArchivingConversation(false);
      setIsConcluirModalOpen(false);
      setIncludeCsatOnClose(false);
    }
  };

  if (!activeChat) {
    return (
      <div className="flex-1 bg-[#F0F2F5] flex items-center justify-center p-8 animate-in fade-in duration-500">
        <div className="max-w-md text-center">
            <div className="w-24 h-24 bg-white/50 backdrop-blur-md rounded-full flex items-center justify-center mx-auto mb-8 shadow-2xl animate-bounce">
              <MessageSquare className="w-12 h-12 text-[#00A884]" />
            </div>
            <h1 className="text-[32px] font-light text-[#41525d] mb-4">Escolha um contato</h1>
            <p className="text-[14px] text-slate-500 leading-relaxed font-medium">
              Selecione uma conversa ao lado para visualizar o histórico de mensagens e responder seus clientes em tempo real.
            </p>
        </div>
      </div>
    );
  }

  const grouped = groupByDate(messages);

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 chat-bg relative overflow-hidden transition-all duration-300 text-[#111B21]">

      {/* Header opaco: evita "faixa branca" aparecendo por trás quando o container pai tem outro fundo. */}
      <header className="h-[64px] bg-white px-4 flex items-center justify-between border-b border-[#e5e7eb] shrink-0 z-20 translate-y-[5px]">
        <div className="flex items-center gap-3">
          <div className="relative shrink-0 cursor-pointer hover:opacity-90 transition-opacity">
            <ContactAvatar
              name={activeChat.contact.name}
              url={activeChat.contact.profilePicUrl}
              contactId={activeChat.contact.id}
              size="sm"
            />
            <img src="/whatsapp.webp" alt="WhatsApp" className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full border border-white bg-white shadow-sm object-contain" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1 flex-wrap">
              <h2 className="text-[16px] text-[#111B21] font-semibold truncate leading-tight">{activeChat.contact.name}</h2>
              {activeChat.protocolNumber && (
                <span
                  className="text-[11px] font-bold text-violet-800 bg-violet-100 px-2 py-0.5 rounded-md border border-violet-200 shrink-0"
                  title="Protocolo ativo"
                >
                  {activeChat.protocolNumber}
                </span>
              )}
              <button onClick={() => setIsDetailsDrawerOpen(true)} className="ml-1 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 p-1.5 rounded-md transition-colors" title="Ver detalhes do contato">
                <Eye className="w-4.5 h-4.5" />
              </button>
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <div className="flex items-center gap-1 px-1.5 py-0.5 bg-[#f0f2f5] rounded text-[10px] text-[#667781] font-bold uppercase tracking-wider">
                <Hash className="w-2.5 h-2.5 text-[#8696a0]" /> {activeChat.instanceId || 'Default'}
              </div>
              <p className="text-[12px] text-[#667781] font-medium truncate shrink-0">{activeChat.contact.phone}</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsDetailsDrawerOpen(true)}
            className="flex items-center gap-2 px-4 h-9 bg-[#f0f2f5] border border-[#e5e7eb] text-[#111B21] rounded-full text-[13px] font-bold hover:bg-[#e6eaee] transition-all active:scale-95"
          >
            <Pencil className="w-3.5 h-3.5" /> Detalhes
          </button>
          {!isReadOnlyChat && (
            <>
              <button
                onClick={() => setIsTransferModalOpen(true)}
                className="flex items-center gap-2 px-4 h-9 bg-[#f0f2f5] border border-[#e5e7eb] text-[#111B21] rounded-full text-[13px] font-bold hover:bg-[#e6eaee] transition-all active:scale-95"
              >
                Transferir
              </button>
              <button
                onClick={() => {
                  setIncludeCsatOnClose(false);
                  setIsConcluirModalOpen(true);
                }}
                className="flex items-center gap-2 px-4 h-9 bg-[#00A884] text-white rounded-full text-[13px] font-bold hover:bg-[#008F70] transition-all shadow-md active:scale-95"
              >
                Concluir
              </button>
            </>
          )}
        </div>
      </header>

      {activeChat.awaitingAgentAccept && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-amber-50 border-b border-amber-200 text-[13px] text-amber-950 shrink-0 z-20">
          <span className="font-medium">
            Este atendimento aguarda aceite do consultor.
          </span>
          <button
            type="button"
            onClick={() => void acceptAttendance(activeChat.id)}
            className="shrink-0 h-9 px-4 rounded-full bg-amber-600 text-white text-[13px] font-bold hover:bg-amber-700 shadow-sm"
          >
            Aceitar atendimento
          </button>
        </div>
      )}

      <div 
        ref={scrollAreaRef}
        onScroll={handleScroll}
        className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-4 custom-scrollbar z-10 scroll-smooth relative"
      >
        <div className="flex flex-col gap-2 w-full">
          {grouped.map((group) => (
            <div key={group.label} className="mt-4 first:mt-0">
              <div className="flex justify-center mb-6">
                 <span className="bg-white/70 px-4 py-1.5 rounded-lg text-[12.5px] text-[#667781] backdrop-blur-sm font-semibold uppercase tracking-wider border border-white/40">
                   {group.label}
                 </span>
              </div>
              {attachReactions(group.items).map((bundle, idx) => {
                const msg = bundle.msg;
                const rawBody = String(msg.body || '');
                const display = parseBodyForDisplay(rawBody);
                // Mensagens sintéticas de reação não devem aparecer como texto.
                // (Elas existem só para anexar os chips no bundle.)
                const isSyntheticReactionMsg = /^(?:__reaction__|_reaction_|reaction|eaction)\s*[:：]/i.test(
                  rawBody.trim(),
                );
                const displayContent = isSyntheticReactionMsg ? '' : display.content;

                if (msg.isSystemEvent) {
                  return (
                    <div
                      key={msg.id > 1000 ? msg.id : `tmp-${msg.timestamp}-${idx}`}
                      className="flex justify-center my-3 animate-in slide-in-from-bottom-2 duration-300"
                    >
                      <div className="bg-[#EDE9FE] text-violet-950 text-[13px] px-4 py-2 rounded-full border border-violet-200/80 shadow-sm max-w-[92%] text-center leading-snug">
                        {rawBody}
                      </div>
                    </div>
                  );
                }

                if (msg.isInternalNote) {
                  return (
                    <div
                      key={msg.id > 1000 ? msg.id : `tmp-${msg.timestamp}-${idx}`}
                      className="w-full flex justify-center my-4 animate-in slide-in-from-bottom-2 duration-300"
                    >
                      <div className="bg-[#fffef5] border border-amber-200 rounded-xl p-3 w-11/12 max-w-[600px] shadow-sm">
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-1.5">
                            <Lock className="w-3 h-3 text-amber-500" />
                            <span className="font-bold text-slate-800 text-sm">{(msg as any).senderName || 'Atendente'}</span>
                          </div>
                          <Info className="w-3.5 h-3.5 text-amber-300" />
                        </div>
                        <p className="text-slate-700 mt-2 text-[14px] leading-relaxed whitespace-pre-wrap">
                          {rawBody}
                        </p>
                        <div className="flex items-center justify-end mt-2">
                          <span className="text-[11px] text-slate-400 font-medium">Salvo • {formatAppTime(msg.timestamp)}</span>
                        </div>
                      </div>
                    </div>
                  );
                }

                const quotedAuthor = quotedAuthorForDisplay(
                  msg.fromMe,
                  activeChat.contact.name,
                  currentUser?.name || 'Você',
                );
                const quoteTrunc =
                  display.quote && display.quote.length > 140
                    ? `${display.quote.slice(0, 140)}…`
                    : display.quote;

                return (
                  <div
                    key={msg.id > 1000 ? msg.id : `tmp-${msg.timestamp}-${idx}`}
                    className={`flex mb-2 ${msg.fromMe ? 'justify-end' : 'justify-start'} animate-in slide-in-from-bottom-2 duration-300`}
                  >
                    <div
                      data-message-id={msg.id}
                      className={`group/msg relative max-w-[85%] min-w-0 ${
                        msg.fromMe
                          ? 'rounded-t-lg rounded-bl-lg rounded-br-none bg-emerald-600 text-white shadow-sm'
                          : 'rounded-t-lg rounded-br-lg rounded-bl-none bg-white text-[#111B21] shadow-sm border border-slate-100'
                      } pl-3 pr-2 pt-2 pb-7`}
                    >
                      {!isReadOnlyChat && (
                        <div
                          className={`absolute top-1.5 z-10 hidden group-hover/msg:flex items-start gap-0.5 ${
                            msg.fromMe
                              ? 'right-full mr-1 flex-row-reverse'
                              : 'left-full ml-1 flex-row'
                          }`}
                        >
                          <button
                            type="button"
                            title="Reagir"
                            onClick={(e) => {
                              e.stopPropagation();
                              setReactionTarget(msg);
                              setReactionPickerOpen(true);
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-md ring-1 ring-slate-200/90 transition-transform hover:scale-105 hover:bg-slate-50"
                          >
                            <span className="text-[1.15rem] leading-none select-none" role="img" aria-hidden>
                              😀
                            </span>
                          </button>
                          <button
                            type="button"
                            title="Responder"
                            onClick={(e) => {
                              e.stopPropagation();
                              setReplyTo(msg);
                              inputRef.current?.focus();
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-slate-600 shadow-md ring-1 ring-slate-200/90 transition-all hover:scale-105 hover:bg-slate-50 hover:text-emerald-600"
                          >
                            <Reply className="h-4 w-4" strokeWidth={2} />
                          </button>
                          <button
                            type="button"
                            title="Apagar"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (window.confirm('Apagar mensagem? (recurso em desenvolvimento)')) {
                                alert('Apagar mensagem ainda não está conectado ao servidor.');
                              }
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-rose-500 shadow-md ring-1 ring-slate-200/90 transition-all hover:scale-105 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={2} />
                          </button>
                        </div>
                      )}

                      <div className="flex flex-col gap-0.5">
                        {msg.aiIntent &&
                          msg.aiIntent.toLowerCase() !== 'unknown' &&
                          !isMediaPlaceholderBody(msg.body || '') && (
                            <div
                              className={`p-2 rounded-lg border mb-1 ${
                                msg.fromMe
                                  ? 'bg-white/10 border-white/25 text-white'
                                  : 'bg-rose-50/80 border-rose-100'
                              }`}
                            >
                              <p
                                className={`text-[11px] font-bold uppercase tracking-widest mb-1 ${
                                  msg.fromMe ? 'text-white/80' : 'text-rose-500'
                                }`}
                              >
                                Intenção: {msg.aiIntent}
                              </p>
                              <p
                                className={`text-[13px] italic leading-relaxed ${
                                  msg.fromMe ? 'text-white/90' : 'text-rose-700'
                                }`}
                              >
                                &ldquo;{msg.aiSuggestion}&rdquo;
                              </p>
                            </div>
                          )}

                        {display.quote && (
                          <button
                            type="button"
                            className={`mb-1.5 w-full text-left px-2.5 py-1.5 rounded-md border-l-2 cursor-pointer text-xs transition-opacity hover:opacity-95 ${
                              msg.fromMe
                                ? 'bg-white/10 border-l-white/40 text-white'
                                : 'bg-slate-100/90 border-l-slate-400 text-slate-800'
                            }`}
                          >
                            <span className="block font-bold leading-tight">{quotedAuthor}</span>
                            <span
                              className={`mt-0.5 line-clamp-2 whitespace-pre-wrap break-words opacity-90 ${
                                msg.fromMe ? 'text-white/95' : 'text-slate-600'
                              }`}
                            >
                              {quoteTrunc}
                            </span>
                          </button>
                        )}

                        {(() => {
                          const audioSrc = resolveChatAudioSrc(msg);
                          const label = senderLabelAboveBubble(msg, displayContent);
                          const labelRow =
                            label != null && label !== '' ? (
                              <div
                                className={`font-bold text-[13px] mb-1.5 leading-snug ${
                                  msg.fromMe ? 'text-white' : 'text-[#111B21]'
                                }`}
                              >
                                {label} diz:
                              </div>
                            ) : null;

                          if (audioSrc) {
                            return (
                              <>
                                {labelRow}
                                <ChatAudioBubble
                                  src={audioSrc}
                                  fromMe={msg.fromMe}
                                  waveformSeed={msg.id}
                                  avatarUrl={
                                    msg.fromMe
                                      ? userAvatarUrl(currentUser)
                                      : activeChat?.contact?.profilePicUrl ?? null
                                  }
                                  avatarName={
                                    msg.fromMe
                                      ? currentUser?.name || 'Você'
                                      : activeChat?.contact?.name || '?'
                                  }
                                />
                              </>
                            );
                          }
                          const sig = parseSignature(displayContent);
                          return (
                            <>
                              {labelRow}
                              <p
                                className={`text-[14.5px] leading-relaxed whitespace-pre-wrap break-words ${
                                  msg.fromMe ? 'text-white pr-1' : 'text-[#111B21] pr-1'
                                }`}
                              >
                                {String(msg.type || '').toLowerCase() === 'audio'
                                  ? 'Áudio (URL indisponível)'
                                  : sig.text}
                              </p>
                            </>
                          );
                        })()}

                        {bundle.reactions.length > 0 && (
                          <div
                            className={`flex flex-wrap items-center gap-1 mt-1 ${
                              msg.fromMe ? 'justify-end' : 'justify-start'
                            }`}
                          >
                            {bundle.reactions.map((r, i) => (
                              <div
                                key={`${msg.id}-r-${i}`}
                                className={`inline-flex items-center justify-center text-[16px] leading-none h-7 px-2 rounded-full border ${
                                  msg.fromMe
                                    ? 'bg-white/15 border-white/25 text-white'
                                    : 'bg-white border-[#e5e7eb]'
                                }`}
                              >
                                {r}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div
                        className={`pointer-events-none absolute bottom-1.5 right-2 flex items-center gap-1 text-[11px] font-medium ${
                          msg.fromMe ? 'text-white/70' : 'text-[#8696a0]'
                        }`}
                      >
                        <span>{formatAppTime(msg.timestamp)}</span>
                        {msg.fromMe && <Check className="h-3.5 w-3.5 text-white/90" strokeWidth={2.5} />}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {showScrollBtn && (
        <button 
          onClick={scrollToBottom}
          className="absolute bottom-24 right-8 w-10 h-10 bg-white rounded-full shadow-lg flex items-center justify-center text-slate-500 hover:text-[#00A884] hover:bg-slate-50 transition-all z-20 animate-bounce active:scale-90"
        >
          <ChevronDown className="w-5 h-5" />
        </button>
      )}

      <footer className="bg-white px-4 py-3 shrink-0 z-20 border-t border-[#e5e7eb]">
        {isReadOnlyChat ? (
          <div className="space-y-2">
            <div className="flex items-center justify-center gap-2 rounded-lg bg-slate-100 border border-slate-200 px-3 py-2 text-[12px] font-bold text-slate-600">
              <Eye className="w-4 h-4 shrink-0" />
              Modo leitura — esta conversa está encerrada
            </div>
            <p className="text-center text-[13px] text-slate-600 leading-relaxed px-1">
              Este atendimento foi encerrado em{' '}
              <span className="font-semibold text-slate-800">{activeChat.closedAt ? formatAppDateTime(activeChat.closedAt) : '—'}</span>. Para
              falar com o cliente, inicie um novo atendimento.
            </p>
          </div>
        ) : isNoteMode ? (
          <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <StickyNote className="w-4 h-4 text-amber-600" />
                <span className="text-xs font-bold uppercase tracking-wide text-amber-700">Nota Interna (Invisível para o cliente)</span>
              </div>
              <button type="button" onClick={() => { setIsNoteMode(false); setNoteText(''); setNoteAttachOpen(false); }} className="text-amber-400 hover:text-amber-600 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              ref={noteTextareaRef}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Digite uma observação..."
              rows={3}
              className="w-full bg-transparent text-sm text-slate-700 placeholder:text-amber-300 focus:outline-none resize-none"
            />
            <div className="flex items-center justify-between mt-3 pt-3 border-t border-amber-200/60">
              <div className="relative flex items-center gap-1">
                <button type="button" onClick={() => setNoteAttachOpen((v) => !v)} className="text-amber-500 hover:text-amber-700 transition-colors p-2">
                  <Paperclip className="w-5 h-5 rotate-45" />
                </button>
                <div className="relative">
                  <button type="button" onClick={() => { setShowNoteEmojiPicker(v => !v); setNoteAttachOpen(false); }} className="text-amber-700/60 hover:text-amber-700 transition-colors p-2">
                    <Smile className="w-5 h-5" />
                  </button>
                  {showNoteEmojiPicker && (
                    <div className="absolute bottom-[52px] left-0 z-[200] bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden w-[350px] animate-in slide-in-from-bottom-2 duration-200">
                      <div className="flex items-center justify-between px-4 py-2 bg-slate-50 border-b border-slate-200">
                        <span className="text-sm font-semibold text-slate-700">Emoji</span>
                        <button type="button" onClick={() => setShowNoteEmojiPicker(false)} className="text-xs text-indigo-600 hover:text-indigo-800 font-medium">
                          Fechar
                        </button>
                      </div>
                      <EmojiPicker
                        theme={Theme.DARK}
                        searchPlaceHolder="Buscar"
                        skinTonesDisabled={false}
                        defaultSkinTone={preferredSkinTone}
                        onSkinToneChange={handleSkinToneChange}
                        width="100%"
                        height={400}
                        style={{ border: 'none', borderRadius: '0 0 12px 12px' }}
                        onEmojiClick={(emojiData: EmojiClickData) => {
                          setNoteText(prev => prev + emojiData.emoji);
                          setShowNoteEmojiPicker(false);
                          noteTextareaRef.current?.focus();
                        }}
                      />
                    </div>
                  )}
                </div>
                {noteAttachOpen && (
                  <div className="absolute bottom-9 left-0 w-[180px] bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden z-30">
                    {[
                      { label: 'Imagem', icon: ImageIcon, color: 'text-blue-500' },
                      { label: 'Vídeo', icon: Video, color: 'text-purple-500' },
                      { label: 'Documento', icon: FileText, color: 'text-emerald-500' },
                    ].map((a) => {
                      const AIcon = a.icon;
                      return (
                        <button key={a.label} type="button" className="w-full px-3 py-2.5 text-left hover:bg-slate-50 flex items-center gap-2 border-b border-slate-100 last:border-b-0" onClick={() => setNoteAttachOpen(false)}>
                          <AIcon className={`w-4 h-4 ${a.color}`} />
                          <span className="text-sm text-slate-700">{a.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={handleSaveNote}
                disabled={!noteText.trim() || savingNote}
                className="bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl px-4 py-2 text-sm transition-colors disabled:opacity-50 active:scale-95"
              >
                {savingNote ? 'Salvando...' : 'Salvar Nota'}
              </button>
            </div>
          </div>
        ) : messages.length === 0 ? (
          <button
            type="button"
            onClick={openStartModal}
            className="w-full flex items-center justify-center gap-2 py-3 bg-indigo-600 text-white rounded-2xl text-[15px] font-bold hover:bg-indigo-700 shadow-lg transition-all active:scale-95"
          >
            <MessageSquare className="w-5 h-5" /> Iniciar Atendimento
          </button>
        ) : (
          <div className="flex flex-col gap-2 min-w-0 flex-1">
            {replyTo && (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/90 px-3 py-2 shadow-sm">
                <Reply className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" strokeWidth={2} />
                <div className="min-w-0 flex-1 border-l-2 border-emerald-500/50 pl-2.5">
                  <p className="text-[11px] font-bold text-emerald-700">
                    Respondendo a{' '}
                    {replyTo.fromMe ? 'você' : activeChat.contact.name}
                  </p>
                  <p className="text-[12px] text-slate-600 line-clamp-2 mt-0.5 break-words">
                    {replyPreviewSnippet(replyTo)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReplyTo(null)}
                  className="shrink-0 rounded-full p-1 text-slate-500 hover:bg-white/80 hover:text-slate-800 transition-colors"
                  aria-label="Cancelar resposta"
                >
                  <X className="w-4 h-4" strokeWidth={2} />
                </button>
              </div>
            )}
            {isRecording ? (
              <div className="flex w-full min-w-0 items-center gap-2 rounded-xl bg-[#202c33] px-3 py-2.5 text-white shadow-inner ring-1 ring-white/10">
                <button
                  type="button"
                  onClick={cancelVoiceRecording}
                  disabled={voiceSending}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#00A884] text-white transition-colors hover:bg-[#008F70] disabled:opacity-50"
                  title="Cancelar"
                >
                  <Trash2 className="h-5 w-5" strokeWidth={2} />
                </button>
                <span className="h-2 w-2 shrink-0 rounded-full bg-rose-500" aria-hidden />
                <span className="shrink-0 tabular-nums text-sm font-semibold text-white/95">
                  {Math.floor(recordingSeconds / 60)}:{String(recordingSeconds % 60).padStart(2, '0')}
                </span>
                <div className="flex min-h-[36px] min-w-0 flex-1 items-end justify-center gap-0.5 overflow-hidden px-1">
                  {Array.from({ length: 28 }).map((_, i) => (
                    <span
                      key={i}
                      className="w-[3px] shrink-0 rounded-full bg-emerald-400/70"
                      style={{
                        height: `${10 + ((i * 7 + recordingSeconds * 3) % 18)}px`,
                        opacity: 0.45 + ((i % 5) / 14),
                      }}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  disabled={voiceSending}
                  onClick={() => void stopVoiceRecordingAndSend()}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#00A884] text-[#111B21] shadow-md transition-colors hover:bg-[#00c896] disabled:opacity-50"
                  title={voiceSending ? 'Enviando…' : 'Enviar áudio'}
                >
                  {voiceSending ? (
                    <span
                      className="h-5 w-5 animate-spin rounded-full border-2 border-[#111B21]/25 border-t-[#111B21]"
                      aria-hidden
                    />
                  ) : (
                    <Send className="h-6 w-6 fill-current" />
                  )}
                </button>
              </div>
            ) : (
            <div className="flex w-full items-center gap-2">
            <form
              id="chat-compose-form"
              onSubmit={handleSubmit}
              className="flex min-w-0 flex-1 items-center gap-2 bg-[#f0f2f5] rounded-xl px-4 py-1.5 focus-within:ring-2 focus-within:ring-[#00A884]/20 transition-all shadow-sm"
            >
              <div className="relative">
                <button type="button" onClick={() => { setShowEmojiPicker(v => !v); setShowNoteEmojiPicker(false); }}>
                  <Smile className="w-6 h-6 text-[#8696a0] cursor-pointer hover:text-[#00A884] transition-colors" />
                </button>
                {showEmojiPicker && (
                  <div className="absolute bottom-[60px] left-0 z-[200] bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden w-[350px] animate-in slide-in-from-bottom-2 duration-200">
                    <div className="flex items-center justify-between px-4 py-2 bg-slate-50 border-b border-slate-200">
                      <span className="text-sm font-semibold text-slate-700">Emoji</span>
                      <button type="button" onClick={() => setShowEmojiPicker(false)} className="text-xs text-indigo-600 hover:text-indigo-800 font-medium">
                        Fechar
                      </button>
                    </div>
                    <EmojiPicker
                      theme={Theme.DARK}
                      searchPlaceHolder="Buscar"
                      skinTonesDisabled={false}
                      defaultSkinTone={preferredSkinTone}
                      onSkinToneChange={handleSkinToneChange}
                      width="100%"
                      height={400}
                      style={{ border: 'none', borderRadius: '0 0 12px 12px' }}
                      onEmojiClick={(emojiData: EmojiClickData) => {
                        setText(prev => prev + emojiData.emoji);
                        setShowEmojiPicker(false);
                        inputRef.current?.focus();
                      }}
                    />
                  </div>
                )}
              </div>
              <input
                ref={inputRef}
                type="text"
                value={text}
                onChange={e => setText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  activeChat?.awaitingAgentAccept
                    ? 'Aceite o atendimento para responder ao cliente...'
                    : 'Mensagem...'
                }
                disabled={Boolean(activeChat?.awaitingAgentAccept)}
                className="flex-1 bg-transparent py-2 px-1 text-[15px] focus:outline-none placeholder:text-[#8696a0] text-[#111B21] disabled:opacity-50 disabled:cursor-not-allowed"
              />
              <div className="relative" ref={clipMenuRef}>
                <button
                  type="button"
                  onClick={() => setClipMenuOpen(v => !v)}
                  className="text-[#8696a0] hover:text-[#00A884] transition-colors"
                  title="Anexos"
                >
                  <Paperclip className="w-6 h-6 rotate-45" />
                </button>

                {clipMenuOpen && (
                  <div className="absolute bottom-11 right-0 w-[270px] bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden z-[220]">
                    {[
                      { label: 'Imagem', icon: ImageIcon, iconBg: 'bg-sky-100', iconColor: 'text-sky-600', badge: '' },
                      { label: 'Vídeo', icon: Video, iconBg: 'bg-indigo-100', iconColor: 'text-indigo-600', badge: '' },
                      { label: 'Áudio', icon: Music2, iconBg: 'bg-violet-100', iconColor: 'text-violet-600', badge: 'NOVO' },
                      { label: 'Documento', icon: FileText, iconBg: 'bg-blue-100', iconColor: 'text-blue-600', badge: '' },
                      { label: 'Cobrança PIX', icon: FileText, iconBg: 'bg-emerald-50', iconColor: 'text-emerald-600', badge: 'NOVO', pixImage: true },
                      { label: 'Modelo de mensagem', icon: Mail, iconBg: 'bg-amber-100', iconColor: 'text-amber-700', badge: '' },
                      { label: 'Mensagens rápidas', icon: MessageCircleMore, iconBg: 'bg-pink-100', iconColor: 'text-pink-600', badge: '' },
                      { label: 'Agendar mensagem', icon: CalendarClock, iconBg: 'bg-fuchsia-100', iconColor: 'text-fuchsia-600', badge: '' },
                      { label: 'Iniciar chatbot', icon: Bot, iconBg: 'bg-violet-100', iconColor: 'text-violet-600', badge: '' },
                      { label: 'Notas da conversa', icon: NotebookText, iconBg: 'bg-slate-100', iconColor: 'text-slate-600', badge: '' },
                    ].map(item => {
                      const Icon = item.icon;
                      const isPixRow = 'pixImage' in item && item.pixImage;
                      const isScheduleRow = item.label === 'Agendar mensagem';
                      const hasSchedules = (schedulePendingCount ?? 0) > 0;

                      if (isScheduleRow) {
                        return (
                          <div
                            key={item.label}
                            className="flex items-stretch border-b border-slate-100 last:border-b-0"
                          >
                            <button
                              type="button"
                              className="flex-1 min-w-0 px-3 py-2.5 text-left hover:bg-slate-50 transition-colors flex items-center gap-2"
                              onClick={() => {
                                setClipMenuOpen(false);
                                setIsScheduleModalOpen(true);
                              }}
                            >
                              <span
                                className={`w-7 h-7 rounded-md ${item.iconBg} ${item.iconColor} flex items-center justify-center shrink-0`}
                              >
                                <Icon className="w-4 h-4" />
                              </span>
                              <span className="text-[15px] text-slate-700">{item.label}</span>
                            </button>
                            <div className="flex items-center justify-center shrink-0 pr-2 w-[52px]">
                              {schedulePendingCount === null && clipMenuOpen && contactId != null ? (
                                <span
                                  className="w-4 h-4 border-2 border-slate-200 border-t-violet-600 rounded-full animate-spin"
                                  aria-hidden
                                />
                              ) : hasSchedules ? (
                                <button
                                  type="button"
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-blue-500 transition-colors"
                                  title="Ver agendamentos"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setClipMenuOpen(false);
                                    setIsScheduledListOpen(true);
                                  }}
                                >
                                  <Eye className="w-5 h-5" />
                                </button>
                              ) : (
                                <span className="text-[10px] font-bold bg-violet-600 text-white px-2 py-0.5 rounded-full">
                                  NOVO
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      }

                      return (
                        <button
                          key={item.label}
                          type="button"
                          className="w-full px-3 py-2.5 text-left hover:bg-slate-50 transition-colors border-b border-slate-100 last:border-b-0 flex items-center gap-2"
                          onClick={() => {
                            setClipMenuOpen(false);
                            if (item.label === 'Iniciar chatbot') {
                              setShowChatbotModal(true);
                            } else if (item.label === 'Notas da conversa') {
                              setIsNoteMode(true);
                            } else if (item.label === 'Cobrança PIX') {
                              setPixError(null);
                              setIsPixModalOpen(true);
                            }
                          }}
                        >
                          {isPixRow ? (
                            <span className="w-10 h-10 rounded-full bg-emerald-50 flex items-center justify-center shrink-0">
                              <img src="/pix.png" alt="PIX" className="w-8 h-8 object-contain" />
                            </span>
                          ) : (
                            <span className={`w-7 h-7 rounded-md ${item.iconBg} ${item.iconColor} flex items-center justify-center shrink-0`}>
                              <Icon className="w-4 h-4" />
                            </span>
                          )}
                          <span className="text-[15px] text-slate-700">{item.label}</span>
                          {item.badge && (
                            <span className="ml-auto text-[10px] font-bold bg-indigo-600 text-white px-2 py-0.5 rounded-full">
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsPipelineMenuOpen(v => !v)}
                  className="text-[#8696a0] hover:text-indigo-600 transition-colors"
                  title="Painéis"
                >
                  <LayoutGrid className="w-6 h-6" />
                </button>
                {isPipelineMenuOpen && (
                  <div className="absolute bottom-full mb-2 right-0 bg-white shadow-xl rounded-lg border border-slate-200 w-[340px] max-h-[min(72vh,520px)] z-[100] animate-in fade-in slide-in-from-bottom-2 duration-150 overflow-hidden flex flex-col">
                    <div className="px-3 py-2.5 border-b border-slate-100 shrink-0">
                      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Adicionar a um funil</p>
                    </div>
                    <div className="max-h-[200px] overflow-y-auto shrink-0 border-b border-slate-100">
                      {FUNNEL_BOARDS.map((board) => (
                        <button
                          key={board.id}
                          type="button"
                          className="w-full px-3 py-2.5 text-left hover:bg-slate-50 flex items-center gap-2.5 border-b border-slate-50 last:border-b-0 transition-colors"
                          onClick={() => {
                            setSelectedBoard(board.id);
                            resetNewItemModalFields();
                            setIsNewItemModalOpen(true);
                            setIsPipelineMenuOpen(false);
                          }}
                        >
                          <span className={`w-7 h-7 rounded-md ${board.bg} ${board.color} flex items-center justify-center shrink-0`}>
                            <LayoutGrid className="w-4 h-4" />
                          </span>
                          <span className="text-[14px] font-medium text-slate-700">{board.name}</span>
                        </button>
                      ))}
                    </div>
                    <div className="px-3 py-2 bg-slate-50/80 border-b border-slate-100 shrink-0">
                      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Itens deste contato</p>
                    </div>
                    <div className="overflow-y-auto flex-1 min-h-0 p-2 space-y-3">
                      {FUNNEL_BOARDS.map((board) => {
                        const itemsHere = panelItems.filter((it) => it.panelId === board.id);
                        if (itemsHere.length === 0) return null;
                        return (
                          <div key={board.id}>
                            <div className="flex items-center gap-2 px-1 mb-1.5">
                              <span className={`text-[12px] font-bold text-slate-700 truncate`}>{board.name}</span>
                              <span className="inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-bold">
                                {itemsHere.length}
                              </span>
                            </div>
                            <ul className="space-y-1.5">
                              {itemsHere.map((it) => (
                                <li key={it.id}>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedTask(it);
                                      setTaskDrawerOpen(true);
                                      setIsPipelineMenuOpen(false);
                                    }}
                                    className="w-full text-left rounded-lg border border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/40 px-2.5 py-2 transition-colors"
                                  >
                                    <p className="text-[13px] font-semibold text-slate-800 line-clamp-2">{it.title}</p>
                                    <p className="text-[11px] text-slate-500 mt-0.5">{it.phaseName}</p>
                                    <p className="text-[12px] font-bold text-emerald-700 mt-1">{formatPanelCurrency(it.value)}</p>
                                  </button>
                                </li>
                              ))}
                            </ul>
                          </div>
                        );
                      })}
                      {panelItems.length === 0 && (
                        <p className="text-[12px] text-slate-400 text-center py-4 px-2">Nenhum item nos painéis ainda.</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </form>
            <button
              type={text.trim() ? 'submit' : 'button'}
              form={text.trim() ? 'chat-compose-form' : undefined}
              disabled={isReadOnlyChat || Boolean(activeChat?.awaitingAgentAccept) || voiceSending}
              title={text.trim() ? 'Enviar' : 'Gravar áudio'}
              onClick={(e) => {
                if (text.trim() || isReadOnlyChat || activeChat?.awaitingAgentAccept || voiceSending) return;
                e.preventDefault();
                void startVoiceRecording();
              }}
              className={`w-[48px] h-[48px] rounded-full flex items-center justify-center transition-all shadow-md active:scale-90 shrink-0 ${
                text.trim()
                  ? 'bg-[#00A884] text-white hover:bg-[#008F70]'
                  : 'bg-[#f0f2f5] text-[#8696a0] border border-[#e5e7eb]'
              }`}
            >
              {text.trim() ? <Send className="w-6 h-6 fill-current" /> : <Mic className="w-6 h-6" />}
            </button>
            </div>
            )}
          </div>
        )}
      </footer>

      {reactionPickerOpen && (
        <>
          <div
            className="fixed inset-0 bg-black/20 backdrop-blur-[2px] z-[180]"
            onClick={() => {
              setReactionPickerOpen(false);
              setReactionTarget(null);
              inputRef.current?.focus();
            }}
          />
          <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[190] w-[420px] bg-white border border-slate-100 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <div className="text-[14px] font-bold text-slate-800">Reagir</div>
              <button
                type="button"
                className="p-2 rounded-full hover:bg-slate-50 text-slate-500"
                onClick={() => {
                  setReactionPickerOpen(false);
                  setReactionTarget(null);
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3">
              <div className="grid grid-cols-7 gap-2">
                {['❤️', '👍', '👎', '😂', '😮', '😢', '🙏', '🔥', '✅', '❌', '🎉', '💚', '🫶', '🤝'].map(
                  (e) => (
                    <button
                      key={e}
                      type="button"
                      className="h-10 rounded-xl hover:bg-slate-50 text-[20px] flex items-center justify-center transition-colors"
                      onClick={() => sendReaction(e)}
                    >
                      {e}
                    </button>
                  ),
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {isTransferModalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200">
           <div className="bg-white w-full max-w-[400px] rounded-[24px] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300 border border-slate-100">
              <div className="flex items-center justify-between px-6 py-5 border-b border-slate-50">
                 <h3 className="text-[18px] font-bold text-slate-800">Transferir Atendimento</h3>
                 <button onClick={() => setIsTransferModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors bg-slate-50 p-1.5 rounded-full hover:bg-slate-100">
                   <X className="w-5 h-5" />
                 </button>
              </div>
              
              <div className="p-6">
                 <div className="grid grid-cols-2 gap-2 mb-6 p-1 bg-slate-100 rounded-full">
                    <button 
                       onClick={() => { setTransferType('equipe'); setSelectedTransferTarget(null); }}
                       className={`py-2 text-[13px] font-bold rounded-full transition-all ${transferType === 'equipe' ? 'bg-white text-[#00A884] shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                       Equipe
                    </button>
                    <button 
                       onClick={() => { setTransferType('atendente'); setSelectedTransferTarget(null); }}
                       className={`py-2 text-[13px] font-bold rounded-full transition-all ${transferType === 'atendente' ? 'bg-white text-[#00A884] shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                       Atendente
                    </button>
                 </div>

                 <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1 flex flex-col custom-scrollbar">
                    {transferType === 'equipe' ? (
                       teams.map(team => (
                          <button 
                            key={team.id}
                            onClick={() => setSelectedTransferTarget(team.id)}
                            className={`w-full flex items-center gap-4 p-3 rounded-2xl transition-all border-2 text-left group ${
                              selectedTransferTarget === team.id ? 'bg-[#00A884]/5 border-[#00A884] shadow-sm' : 'border-transparent bg-slate-50 hover:bg-slate-100'
                            }`}
                          >
                             <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${selectedTransferTarget === team.id ? 'bg-[#00A884] text-white' : 'bg-slate-200 text-slate-500 group-hover:bg-slate-300'}`}>
                                {team.name.charAt(0).toUpperCase()}
                             </div>
                             <div className="flex-1 min-w-0">
                               <p className={`text-[14px] font-bold truncate ${selectedTransferTarget === team.id ? 'text-[#00A884]' : 'text-slate-700'}`}>{team.name}</p>
                             </div>
                          </button>
                       ))
                    ) : (
                       agents.map(agent => (
                          <button 
                            key={agent.id}
                            onClick={() => setSelectedTransferTarget(agent.id)}
                            className={`w-full flex items-center gap-4 p-3 rounded-2xl transition-all border-2 text-left group ${
                              selectedTransferTarget === agent.id ? 'bg-[#00A884]/5 border-[#00A884] shadow-sm' : 'border-transparent bg-slate-50 hover:bg-slate-100'
                            }`}
                          >
                             <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm overflow-hidden ${selectedTransferTarget === agent.id ? 'bg-[#00A884]' : 'bg-slate-200'}`}>
                                <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${agent.name}`} alt="avatar" />
                             </div>
                             <p className={`text-[14px] font-bold truncate flex-1 ${selectedTransferTarget === agent.id ? 'text-[#00A884]' : 'text-slate-700'}`}>{agent.name}</p>
                          </button>
                       ))
                    )}
                 </div>
              </div>

              <div className="p-6 pt-0 flex gap-3">
                 <button onClick={() => setIsTransferModalOpen(false)} className="flex-1 py-3 text-[14px] font-bold text-slate-500 hover:text-slate-700 transition-colors">Cancelar</button>
                 <button 
                   onClick={handleTransferSubmit}
                   disabled={selectedTransferTarget === null}
                   className={`flex-[2] py-3 rounded-2xl text-[14px] font-bold transition-all flex items-center justify-center gap-2 shadow-lg active:scale-95 ${
                    selectedTransferTarget !== null ? 'bg-[#00A884] text-white hover:bg-[#008F70]' : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                   }`}
                 >
                   Transferir <ArrowRight className="w-4 h-4" />
                 </button>
              </div>
           </div>
        </div>
      )}

      {isConcluirModalOpen && (
        <div
          role="presentation"
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsConcluirModalOpen(false);
          }}
        >
          <div className="bg-white w-full max-w-[420px] rounded-[32px] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300 border border-slate-100">
             <div className="px-8 pt-8 pb-6 text-center">
                <div className="w-20 h-20 bg-[#D9FDD3] text-[#00A884] rounded-full flex items-center justify-center mx-auto mb-6 shadow-sm">
                   <Archive className="w-10 h-10" />
                </div>
                <h3 className="text-[22px] font-bold text-slate-800 mb-2">Concluir Atendimento?</h3>
                <p className="text-[14px] text-slate-500 font-medium">Você está prestes a encerrar esta conversa. Como deseja prosseguir?</p>
             </div>

             <div className="px-8 pb-8 space-y-4">
                <button
                  type="button"
                  onClick={() => setIncludeCsatOnClose((v) => !v)}
                  className={`flex items-center justify-center gap-2 p-4 rounded-2xl transition-colors w-full mb-2 border-2 ${
                    includeCsatOnClose
                      ? 'bg-emerald-50 border-emerald-500 shadow-md'
                      : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <img src="/csat.png" alt="CSAT" className="w-8 h-8 object-contain" />
                  <span className="text-sm font-semibold text-slate-700 text-left">
                    Enviar Pesquisa de Satisfação (CSAT) ao encerrar
                  </span>
                  <span
                    className={`ml-auto text-xs font-bold px-2 py-1 rounded-full ${
                      includeCsatOnClose ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {includeCsatOnClose ? 'Sim' : 'Não'}
                  </span>
                </button>
                <p className="text-[11px] text-slate-400 text-center mb-4">
                  Ao confirmar, o backend envia a lista nativa (se ativado) antes de finalizar o protocolo.
                </p>

                <div className="flex gap-3 pt-2">
                   <button
                     type="button"
                     disabled={archivingConversation}
                     onClick={() => void handleArchiveConversation()}
                     className="flex-1 flex items-center justify-center gap-2 py-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-[15px] font-bold hover:bg-emerald-100 transition-all shadow-sm active:scale-[0.98] disabled:opacity-60"
                   >
                     <Archive className="w-4 h-4 text-emerald-600" />
                     {archivingConversation ? 'Encerrando…' : 'Arquivar'}
                   </button>
                   <button
                     type="button"
                     onClick={() => setIsConcluirModalOpen(false)}
                     className="flex-1 flex items-center justify-center gap-2 py-3.5 bg-slate-50 border border-slate-200 text-slate-700 rounded-2xl text-[15px] font-bold hover:bg-slate-100 transition-all shadow-sm active:scale-[0.98]"
                   >
                     <ListCollapse className="w-4 h-4 text-slate-600" />
                     Manter na lista
                   </button>
                </div>
             </div>
          </div>
        </div>
      )}

      {showStartModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[300] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-md rounded-[24px] shadow-2xl overflow-hidden border border-slate-100 animate-in zoom-in-95">
            <div className="flex items-center justify-between px-6 py-5 border-b border-slate-50">
              <h3 className="text-[18px] font-bold text-slate-800">Iniciar Chatbot</h3>
              <button
                type="button"
                onClick={() => setShowStartModal(false)}
                className="text-slate-400 hover:text-slate-600 transition-colors bg-slate-50 p-1.5 rounded-full hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 max-h-[50vh] overflow-y-auto">
              {availableBots.length === 0 ? (
                <p className="text-center text-sm text-slate-400 py-8">Nenhum chatbot disponível para você.</p>
              ) : (
                <div className="space-y-2">
                  {availableBots.map((bot: any) => (
                    <button
                      key={bot.id}
                      type="button"
                      disabled={startingBotId === bot.id}
                      onClick={() => handleStartChatbot(bot.id)}
                      className="w-full flex items-center gap-4 p-4 rounded-2xl border-2 border-slate-100 hover:border-indigo-200 hover:bg-indigo-50/50 transition-all active:scale-[0.98] disabled:opacity-60 text-left"
                    >
                      <div className="w-12 h-12 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                        <Bot className="w-6 h-6" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[15px] font-bold text-slate-800 truncate">{bot.name}</p>
                        <p className="text-[12px] text-slate-400 mt-0.5">{bot.description || `${bot.channelType} · ${bot.team?.name || 'Geral'}`}</p>
                      </div>
                      {startingBotId === bot.id && (
                        <span className="text-[12px] text-indigo-600 font-bold shrink-0">Iniciando...</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showChatbotModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[300] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-[24px] p-6 w-full max-w-md shadow-2xl animate-in zoom-in-95 border border-slate-100">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
                  <Bot className="w-5 h-5" />
                </div>
                <h3 className="text-[18px] font-bold text-slate-800">Selecionar Assistente</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowChatbotModal(false)}
                className="text-slate-400 hover:text-slate-600 bg-slate-50 p-1.5 rounded-full hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="max-h-[50vh] overflow-y-auto">
              {loadingBots ? (
                <p className="text-center text-sm text-slate-400 py-8">Carregando assistentes...</p>
              ) : chatbotsList.length === 0 ? (
                <p className="text-center text-sm text-slate-400 py-8">Nenhum chatbot disponível.</p>
              ) : (
                chatbotsList.map((bot: any) => (
                  <button
                    key={bot.id}
                    type="button"
                    onClick={() => handleSelectChatbot(bot.id)}
                    className="w-full text-left p-4 rounded-2xl border-2 border-slate-100 hover:border-indigo-300 hover:bg-indigo-50 transition-all flex items-center gap-4 mb-3 group"
                  >
                    <div className="w-12 h-12 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0 group-hover:bg-indigo-200 transition-colors">
                      <Bot className="w-6 h-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[15px] font-bold text-slate-800 truncate">{bot.name}</p>
                      <p className="text-[12px] text-slate-400 mt-0.5">{bot.description || 'Clique para iniciar este fluxo'}</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <ContactInfoSidebar
        open={isDetailsDrawerOpen && !!activeChat?.contact?.id}
        onClose={() => setIsDetailsDrawerOpen(false)}
        contactId={activeChat?.contact?.id ?? null}
        onContactUpdated={(c) => {
          if (!activeChat) return;
          setActiveChat({
            ...activeChat,
            contact: { ...activeChat.contact, ...c },
          });
        }}
        onEdit={openEditContact}
        zClass="z-[200]"
      />

      {isEditContactOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[130] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-[520px] rounded-[24px] shadow-2xl overflow-hidden border border-slate-100 animate-in zoom-in-95">
            <div className="flex items-center justify-between px-6 py-5 border-b border-slate-50">
              <h3 className="text-[18px] font-bold text-slate-800">Editar Contato</h3>
              <button
                type="button"
                onClick={() => setIsEditContactOpen(false)}
                className="text-slate-400 hover:text-slate-600 transition-colors bg-slate-50 p-1.5 rounded-full hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveContact} className="p-6 space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                  <User className="w-4 h-4 text-slate-400" /> Nome
                </label>
                <input
                  value={editForm.name}
                  onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
                  placeholder="Ex: João da Silva"
                />
              </div>

              <PhoneDdiField
                ddi={editForm.ddi}
                onDdiChange={(next) => setEditForm((p) => ({ ...p, ddi: next }))}
                nationalDigits={String(editForm.number || '').replace(/\D/g, '')}
                onNationalDigitsChange={(digits) => setEditForm((p) => ({ ...p, number: digits }))}
                disabled={editSubmitting}
              />

              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                  <Mail className="w-4 h-4 text-emerald-500" /> E-mail
                </label>
                <input
                  value={editForm.email}
                  onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                  <NotebookText className="w-4 h-4 text-amber-500" /> Notas internas
                </label>
                <textarea
                  value={editForm.notesInternal}
                  onChange={(e) => setEditForm((p) => ({ ...p, notesInternal: e.target.value }))}
                  className="w-full min-h-[100px] px-4 py-3 rounded-xl border border-slate-200 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                  <Tag className="w-4 h-4 text-indigo-500" /> Etiquetas
                </label>
                <input
                  value={editForm.tagsRaw}
                  onChange={(e) => setEditForm((p) => ({ ...p, tagsRaw: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
                  placeholder="Ex: VIP, Prioridade, Novo (separadas por vírgula)"
                />
                <p className="text-[11px] text-slate-400">Separe as etiquetas por vírgula.</p>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditContactOpen(false)}
                  className="flex-1 py-3 text-[15px] font-bold text-slate-500 hover:text-slate-700 bg-slate-50 rounded-2xl transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting || !editForm.name.trim() || !editForm.number}
                  className="flex-[2] py-3 bg-indigo-600 text-white rounded-2xl text-[15px] font-bold hover:bg-indigo-700 shadow-lg disabled:opacity-60 transition-all"
                >
                  {editSubmitting ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isNewItemModalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[300] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-2xl rounded-[20px] shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-200 flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
              <div>
                <h3 className="text-[17px] font-bold text-slate-800">Novo item</h3>
                {selectedBoard && <p className="text-[12px] text-slate-400 mt-0.5">{selectedBoard}</p>}
              </div>
              <button type="button" onClick={() => { setActivePopover(null); setIsNewItemModalOpen(false); }} className="text-slate-400 hover:text-slate-600 bg-slate-50 p-1.5 rounded-full hover:bg-slate-100 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5" onClick={() => setActivePopover(null)}>
              <div className="flex items-center gap-3">
                {/* Vencimento */}
                <div className="relative" onClick={e => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() =>
                      setActivePopover(p => {
                        if (p === 'date') return null;
                        const parsed = parseDueDateParts(dueDate);
                        setCurrentMonth(parsed ? new Date(parsed.y, parsed.m, 1) : new Date());
                        return 'date';
                      })
                    }
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12px] font-medium transition-colors ${
                      dueDate
                        ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 text-slate-500 hover:bg-slate-50'
                    }`}
                  >
                    <Calendar className={`w-3.5 h-3.5 shrink-0 ${dueDate ? 'text-indigo-600' : 'text-slate-400'}`} />
                    {dueDate
                      ? dueDate.includes('/')
                        ? dueDate
                        : new Date(`${dueDate}T12:00:00`).toLocaleDateString('pt-BR')
                      : 'Vencimento'}
                  </button>
                  {activePopover === 'date' && (() => {
                    const cy = currentMonth.getFullYear();
                    const cm = currentMonth.getMonth();
                    const daysInMonth = new Date(cy, cm + 1, 0).getDate();
                    const firstDayOfWeek = new Date(cy, cm, 1).getDay();
                    const selectedParts = parseDueDateParts(dueDate);
                    const weekLabels = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
                    return (
                      <div className="absolute top-full left-0 mt-2 bg-white rounded-xl shadow-xl border border-slate-200 p-4 z-[200] w-72 select-none animate-in fade-in slide-in-from-top-1 duration-150">
                        <div className="flex items-center justify-between mb-3">
                          <button
                            type="button"
                            onClick={() => setCurrentMonth(d => new Date(d.getFullYear(), d.getMonth() - 1, 1))}
                            className="p-1 rounded-full text-slate-600 hover:bg-slate-100 transition-colors"
                            aria-label="Mês anterior"
                          >
                            <ChevronLeft className="w-5 h-5" />
                          </button>
                          <span className="font-bold text-slate-800 capitalize text-sm">{formatMonthYearPt(currentMonth)}</span>
                          <button
                            type="button"
                            onClick={() => setCurrentMonth(d => new Date(d.getFullYear(), d.getMonth() + 1, 1))}
                            className="p-1 rounded-full text-slate-600 hover:bg-slate-100 transition-colors"
                            aria-label="Próximo mês"
                          >
                            <ChevronRight className="w-5 h-5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-7 gap-1 text-center mb-2">
                          {weekLabels.map((L, i) => (
                            <div key={i} className="text-xs font-semibold text-slate-400 py-1">
                              {L}
                            </div>
                          ))}
                        </div>
                        <div className="grid grid-cols-7 gap-1">
                          {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                            <div key={`empty-${i}`} className="w-8 h-8" aria-hidden />
                          ))}
                          {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => {
                            const isSel =
                              selectedParts &&
                              selectedParts.y === cy &&
                              selectedParts.m === cm &&
                              selectedParts.d === day;
                            return (
                              <button
                                key={day}
                                type="button"
                                onClick={() => {
                                  const selectedDate = new Date(cy, cm, day);
                                  setDueDate(formatDueDateBr(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate()));
                                  setActivePopover(null);
                                }}
                                className={`w-8 h-8 flex items-center justify-center rounded-full text-sm transition-colors cursor-pointer ${
                                  isSel
                                    ? 'bg-indigo-600 text-white hover:bg-indigo-700 font-bold'
                                    : 'text-slate-700 hover:bg-indigo-50 hover:text-indigo-600'
                                }`}
                              >
                                {day}
                              </button>
                            );
                          })}
                        </div>
                        {dueDate && (
                          <button
                            type="button"
                            onClick={() => {
                              setDueDate(null);
                              setActivePopover(null);
                            }}
                            className="mt-3 w-full text-center text-[12px] text-rose-500 hover:text-rose-700 font-medium py-1.5 rounded-lg hover:bg-rose-50 transition-colors"
                          >
                            Remover data
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* Responsável */}
                <div className="relative" onClick={e => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => setActivePopover(p => p === 'assignee' ? null : 'assignee')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12px] font-medium transition-colors ${
                      assignee ? 'border-sky-300 bg-sky-50 text-sky-700' : 'border-slate-200 text-slate-500 hover:bg-slate-50'
                    }`}
                  >
                    <User className="w-3.5 h-3.5 text-sky-500" />
                    {assignee ? assignee.name : 'Responsável'}
                  </button>
                  {activePopover === 'assignee' && (
                    <div className="absolute top-full left-0 mt-2 bg-white rounded-xl shadow-xl border border-slate-200 z-[200] w-64 overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150">
                      <p className="px-3 py-2.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">Selecionar responsável</p>
                      {MOCK_USERS.map(u => (
                        <button
                          key={u.id}
                          type="button"
                          className="w-full px-3 py-2.5 text-left flex items-center gap-2.5 hover:bg-slate-50 transition-colors border-b border-slate-50 last:border-b-0"
                          onClick={() => { setAssignee(u); setActivePopover(null); }}
                        >
                          <span className="w-7 h-7 rounded-full bg-sky-100 text-sky-600 flex items-center justify-center text-[11px] font-bold shrink-0">
                            {u.name.charAt(0)}
                          </span>
                          <span className="text-[13px] font-medium text-slate-700 flex-1">{u.name}</span>
                          {assignee?.id === u.id && <Check className="w-4 h-4 text-sky-500" />}
                        </button>
                      ))}
                      {assignee && (
                        <button type="button" onClick={() => { setAssignee(null); setActivePopover(null); }} className="w-full text-center text-[12px] text-rose-500 hover:text-rose-700 font-medium py-2 border-t border-slate-100 hover:bg-rose-50 transition-colors">
                          Remover responsável
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Etiquetas */}
                <div className="relative" onClick={e => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => setActivePopover(p => p === 'tags' ? null : 'tags')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12px] font-medium transition-colors ${
                      itemTags.length > 0 ? 'border-indigo-300 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-500 hover:bg-slate-50'
                    }`}
                  >
                    <Tag className="w-3.5 h-3.5 text-indigo-500" />
                    {itemTags.length > 0 ? `Etiquetas (${itemTags.length})` : 'Etiquetas'}
                  </button>
                  {activePopover === 'tags' && (
                    <div className="absolute top-full left-0 mt-2 bg-white rounded-xl shadow-xl border border-slate-200 p-4 z-[200] w-80 animate-in fade-in slide-in-from-top-1 duration-150">
                      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-3">Etiquetas do item</p>
                      {itemTags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-3">
                          {itemTags.map((t, i) => (
                            <span key={i} className={`${t.color} text-white pl-2 pr-1 py-0.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1`}>
                              {t.text}
                              <button type="button" onClick={() => setItemTags(prev => prev.filter((_, idx) => idx !== i))} className="hover:bg-white/20 rounded-full p-0.5 transition-colors">
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="flex items-center gap-2 mb-2">
                        <button
                          type="button"
                          className={`w-6 h-6 rounded-full ${itemTagColor} shrink-0 ring-2 ring-offset-1 ring-slate-200 hover:ring-indigo-400 transition-all`}
                          onClick={e => { e.stopPropagation(); const idx = ITEM_TAG_COLORS.indexOf(itemTagColor); setItemTagColor(ITEM_TAG_COLORS[(idx + 1) % ITEM_TAG_COLORS.length]); }}
                          title="Trocar cor"
                        />
                        <input
                          type="text"
                          value={itemTagInput}
                          onChange={e => setItemTagInput(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter' && itemTagInput.trim()) {
                              e.preventDefault();
                              setItemTags(prev => [...prev, { text: itemTagInput.trim(), color: itemTagColor }]);
                              setItemTagInput('');
                            }
                          }}
                          placeholder="Nova etiqueta..."
                          className="flex-1 text-sm px-3 py-1.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />
                        <button
                          type="button"
                          disabled={!itemTagInput.trim()}
                          onClick={() => { setItemTags(prev => [...prev, { text: itemTagInput.trim(), color: itemTagColor }]); setItemTagInput(''); }}
                          className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center hover:bg-indigo-700 transition-colors disabled:opacity-40 shrink-0"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex gap-1.5 pt-1">
                        {ITEM_TAG_COLORS.map(c => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setItemTagColor(c)}
                            className={`w-5 h-5 rounded-full ${c} transition-all ${itemTagColor === c ? 'ring-2 ring-offset-1 ring-slate-400 scale-110' : 'hover:scale-110'}`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="text-sm font-bold text-slate-700">Título *</label>
                <input
                  value={newItemForm.title}
                  onChange={e => setNewItemForm(p => ({ ...p, title: e.target.value }))}
                  placeholder="Ex: Proposta comercial para..."
                  className="mt-2 w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm"
                />
              </div>

              <div>
                <label className="text-sm font-bold text-slate-700">Descrição</label>
                <textarea
                  value={newItemForm.description}
                  onChange={e => setNewItemForm(p => ({ ...p, description: e.target.value }))}
                  placeholder="Detalhes sobre este item..."
                  rows={3}
                  className="mt-2 w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm resize-none"
                />
              </div>

              <div>
                <label className="text-sm font-bold text-slate-700">Contato</label>
                <div className="mt-2 flex items-center gap-3 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50">
                  {activeChat && (
                    <>
                      <ContactAvatar
                        name={activeChat.contact.name}
                        url={activeChat.contact.profilePicUrl}
                        contactId={activeChat.contact.id}
                        size="xs"
                      />
                      <span className="text-sm font-medium text-slate-700">{activeChat.contact.name}</span>
                      <span className="text-[12px] text-slate-400">{activeChat.contact.phone}</span>
                    </>
                  )}
                </div>
              </div>

              <div>
                <label className="text-sm font-bold text-slate-700">Valor atribuído</label>
                <div className="mt-2 flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 focus-within:ring-2 focus-within:ring-indigo-500/20">
                  <DollarSign className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span className="text-sm text-slate-500 shrink-0">R$</span>
                  <input
                    type="text"
                    value={newItemForm.value}
                    onChange={e => setNewItemForm(p => ({ ...p, value: e.target.value.replace(/[^\d.,]/g, '') }))}
                    placeholder="0,00"
                    className="flex-1 bg-transparent text-sm focus:outline-none text-slate-700 placeholder:text-slate-400"
                  />
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-100 flex gap-3 shrink-0">
              <button type="button" onClick={() => { setActivePopover(null); setIsNewItemModalOpen(false); }} className="flex-1 py-3 text-[14px] font-bold text-slate-500 bg-slate-50 rounded-2xl hover:bg-slate-100 transition-colors">
                Cancelar
              </button>
              <button
                type="button"
                disabled={!newItemForm.title.trim() || savingPanelItem}
                onClick={handleSaveItem}
                className="flex-[2] py-3 bg-indigo-600 text-white rounded-2xl text-[14px] font-bold hover:bg-indigo-700 shadow-lg transition-all disabled:opacity-50"
              >
                {savingPanelItem ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ScheduleMessageModal
        open={isScheduleModalOpen}
        onClose={() => setIsScheduleModalOpen(false)}
        activeChat={activeChat}
        onSchedule={() => void refreshSchedulePendingCount()}
      />

      <ScheduledListModal
        open={isScheduledListOpen}
        onClose={() => setIsScheduledListOpen(false)}
        contactId={contactId}
        onChanged={() => void refreshSchedulePendingCount()}
      />

      <PixModal
        isOpen={isPixModalOpen}
        onClose={() => !pixSubmitting && setIsPixModalOpen(false)}
        isSubmitting={pixSubmitting}
        error={pixError}
        onSubmit={async (payload) => {
          const ok = await handleSendPixPayment(payload);
          if (ok) setIsPixModalOpen(false);
          return ok;
        }}
      />

      {panelItemToast && (
        <div className="fixed bottom-6 left-1/2 z-[500] -translate-x-1/2 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <div className="flex items-center gap-2 rounded-2xl bg-indigo-600 text-white px-5 py-3 shadow-2xl border border-indigo-500/30">
            <Check className="w-5 h-5 shrink-0" />
            <span className="text-sm font-semibold">{panelItemToast}</span>
          </div>
        </div>
      )}

      <TaskDrawer
        item={selectedTask}
        open={taskDrawerOpen}
        onClose={() => {
          setTaskDrawerOpen(false);
          setSelectedTask(null);
        }}
        contactName={activeChat?.contact?.name}
        onUpdated={handleTaskDrawerUpdated}
      />
    </div>
  );
};
