import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import {
  API_URL,
  authHeaders,
  CRM_USER_UPDATED_EVENT,
  getSocketIoUrl,
  notifySessionExpired,
  NEOZAP_SESSION_EXPIRED_EVENT,
} from '../config';

function getStoredToken(): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null;
  } catch {
    return null;
  }
}
import {
  normalizeApiContact,
  normalizeApiConversation,
  normalizeApiContactsList,
  normalizeApiConversationsList,
} from '../utils/apiContact';

function shouldPrefixWithSignature(text: string): boolean {
  const t = String(text || '').trim();
  if (!t) return false;
  if (t.startsWith('_reaction_:')) return false;
  if (/^(?:__reaction__|_reaction_|reaction|eaction)\s*[:：]/i.test(t)) return false;
  return true;
}

/** Assinatura no padrão WhatsApp: *Apelido diz:* em negrito, depois o texto. */
function applyOutgoingSignature(text: string, user: any, signatureNickOverride?: string): string {
  if (!user?.signatureEnabled) return text;
  const nick = String(signatureNickOverride ?? user.attendanceNickname ?? user.name ?? '').trim();
  if (!nick) return text;

  const replyRe = /^(__reply__:|_reply_:)([^\n]*)\n([\s\S]+)$/i;
  const replyMatch = String(text ?? '').match(replyRe);
  if (replyMatch) {
    const prefix = replyMatch[1];
    const quoteLine = replyMatch[2];
    let rest = replyMatch[3].trim();
    if (/^\*[^*\r\n]+ diz:\*\s*/.test(rest)) return text;
    rest = `*${nick} diz:*\n\n${rest}`;
    return `${prefix}${quoteLine}\n${rest}`;
  }

  if (!shouldPrefixWithSignature(text)) return text;
  if (/^\*[^*\r\n]+ diz:\*\s*/.test(text)) return text;
  return `*${nick} diz:*\n\n${text}`;
}

interface Contact {
  id: number;
  name: string;
  phone: string;
  profilePicUrl?: string;
  /** Alguns payloads usam snake_case; normalizado para `profilePicUrl` em runtime. */
  profile_pic_url?: string;
  pushName?: string | null;
}

interface Message {
  id: number;
  body: string;
  fromMe: boolean;
  timestamp: string;
  /** ID da mensagem no WhatsApp (stanza); necessário para reply nativo no conector. */
  externalId?: string | null;
  aiIntent?: string;
  aiSuggestion?: string;
  aiPriority?: string;
  participantJid?: string | null;
  participantPushName?: string | null;
  /** JSON string: sender_name, sender_role, source, origin_type (human|bot) */
  senderMetadataJson?: string | null;
  isSystemEvent?: boolean;
  isInternalNote?: boolean;
  type?: string | null;
  /** URL pública (MinIO / https) para mensagens de áudio no CRM. */
  mediaUrl?: string | null;
}

interface Conversation {
  id: number;
  contact: Contact;
  status: string;
  kanbanStatus: string;
  instanceId: string;
  agent?: { id: number; name: string };
  lastMessage?: Message;
  protocolNumber?: string | null;
  awaitingAgentAccept?: boolean;
  /** Preenchido quando status = closed/archived */
  closedAt?: string | null;
}

interface CRMContextType {
  conversations: Conversation[];
  activeChat: Conversation | null;
  messages: Message[];
  contacts: Contact[];
  currentUser: any;
  setActiveChat: (chat: Conversation | null) => void;
  sendMessage: (
    text: string,
    opts?: { quotedStanzaId?: string; quotedPreview?: string },
  ) => Promise<void>;
  sendVoiceMessage: (
    blob: Blob,
    opts?: { quotedStanzaId?: string; quotedPreview?: string },
  ) => Promise<void>;
  updateKanbanStatus: (id: number, status: string) => Promise<void>;
  syncContacts: () => Promise<void>;
  transferConversation: (id: number, targetId: number | string, type: 'agent' | 'team') => Promise<void>;
  closeConversation: (id: number, options?: { sendCsat?: boolean }) => Promise<void>;
  markConversationRead: (id: number) => Promise<void>;
  acceptAttendance: (conversationId: number) => Promise<void>;
  socket: Socket | null;
}

export const CRMContext = createContext<CRMContextType | undefined>(undefined);

export const CRMProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeChat, setActiveChatState] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    const load = () => {
      const saved = localStorage.getItem('user');
      if (saved) setCurrentUser(JSON.parse(saved));
    };
    load();
    window.addEventListener(CRM_USER_UPDATED_EVENT, load);
    return () => window.removeEventListener(CRM_USER_UPDATED_EVENT, load);
  }, []);

  /** Sincroniza perfil com o servidor quando há token; repete após login (`neozap-token-changed`). */
  useEffect(() => {
    let reqId = 0;

    const loadUserFromStorage = () => {
      try {
        const saved = localStorage.getItem('user');
        if (saved) setCurrentUser(JSON.parse(saved));
      } catch {
        /* ignore */
      }
    };

    const syncProfileFromServer = () => {
      const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null;
      if (!token) return;
      const id = ++reqId;
      fetch(`${API_URL}/auth/me`, { headers: authHeaders(false) })
        .then(async (r) => {
          if (id !== reqId) return null;
          if (r.status === 401) {
            notifySessionExpired();
            return null;
          }
          if (!r.ok) return null;
          return r.json();
        })
        .then((data) => {
          if (id !== reqId || !data) return;
          localStorage.setItem('user', JSON.stringify(data));
          setCurrentUser(data);
        })
        .catch(() => undefined);
    };

    const onTokenChanged = () => {
      loadUserFromStorage();
      syncProfileFromServer();
    };

    syncProfileFromServer();
    window.addEventListener('neozap-token-changed', onTokenChanged);
    return () => {
      reqId++;
      window.removeEventListener('neozap-token-changed', onTokenChanged);
    };
  }, []);

  const activeChatRef = useRef<Conversation | null>(null);

  const setActiveChat = (chat: Conversation | null) => {
    activeChatRef.current = chat;
    setActiveChatState(chat);
  };

  useEffect(() => {
    let cancelled = false;
    let s: Socket | null = null;

    const ioOpts = {
      transports: ['websocket', 'polling'] as string[],
      /** Com API parada, reconexão infinita deixa o browser lento; na tela de login nem ligamos o socket. */
      reconnectionAttempts: 20,
      reconnectionDelayMax: 10000,
    };

    const teardown = () => {
      if (s) {
        s.removeAllListeners();
        s.disconnect();
        s = null;
      }
      if (!cancelled) setSocket(null);
    };

    const connectAndSubscribe = () => {
      teardown();
      if (!getStoredToken()) {
        return;
      }

      const socketUrl = getSocketIoUrl();
      const sock = socketUrl ? io(socketUrl, ioOpts) : io(ioOpts);
      s = sock;
      if (cancelled) {
        sock.disconnect();
        return;
      }
      setSocket(sock);

      const loadData = async () => {
        try {
          const convRes = await fetch(`${API_URL}/chat/conversations`, {
            headers: authHeaders(false),
          });
          if (convRes.ok) {
            setConversations(normalizeApiConversationsList(await convRes.json()) as Conversation[]);
          }

          const contactRes = await fetch(`${API_URL}/chat/contacts`, {
            headers: authHeaders(false),
          });
          if (contactRes.ok) {
            setContacts(normalizeApiContactsList(await contactRes.json()) as Contact[]);
          }
        } catch (e) {
          console.error(e);
        }
      };
      void loadData();

    sock.on('newMessage', (msg: Message & { conversationId: number; instanceId?: string }) => {
      const currentChat = activeChatRef.current;

      if (currentChat && msg.conversationId === currentChat.id) {
        setMessages(prev => {
          if (prev.find(m => m.id === msg.id)) return prev;
          if (msg.fromMe) {
            const idx = prev.findIndex(m => m.fromMe && m.id > 1_000_000_000_000 && m.body === msg.body);
            if (idx !== -1) {
              const next = [...prev];
              next[idx] = msg;
              return next;
            }
          }
          return [...prev, msg];
        });
      }

      setConversations(prev => {
        const idx = prev.findIndex((c) => c.id === msg.conversationId);

        if (idx === -1) {
          fetch(`${API_URL}/chat/conversations`, { headers: authHeaders(false) })
            .then((res) => res.json())
            .then((data) => setConversations(normalizeApiConversationsList(data) as Conversation[]));
          return prev;
        }

        const existing = prev[idx];
        const updated = {
          ...existing,
          lastMessage: msg,
          updatedAt: msg.timestamp,
          lastInteraction: msg.timestamp,
        };

        if (idx === 0) {
          return [updated, ...prev.slice(1)];
        }

        const next = prev.slice();
        next.splice(idx, 1);
        next.unshift(updated);
        return next;
      });
    });

    sock.on('newConversation', (conv: Conversation) => {
      const n = normalizeApiConversation(conv as unknown as Record<string, unknown>) as unknown as Conversation;
      setConversations((prev) => [n, ...prev.filter((c) => c.id !== n.id)]);
    });

    sock.on('kanbanStatusUpdated', ({ id, kanbanStatus }: { id: number; kanbanStatus: string }) => {
      setConversations(prev => prev.map(c => c.id === id ? { ...c, kanbanStatus } : c));
    });

    sock.on('conversationUpdated', (conv: Conversation) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conv.id
            ? (normalizeApiConversation({ ...c, ...conv } as unknown as Record<string, unknown>) as unknown as Conversation)
            : c,
        ),
      );
      setActiveChatState((prev) => {
        if (!prev || prev.id !== conv.id) return prev;
        const next = normalizeApiConversation({ ...prev, ...conv } as unknown as Record<string, unknown>) as unknown as Conversation;
        activeChatRef.current = next;
        return next;
      });
    });

    const onContactEnriched = (payload: {
      contactId: number;
      profilePicUrl?: string;
      name?: string;
      tags?: { text: string; color: string }[];
    }) => {
      const { contactId, profilePicUrl, name, tags } = payload;
      const contactPatch = {
        ...(profilePicUrl != null ? { profilePicUrl } : {}),
        ...(name != null ? { name } : {}),
        ...(tags !== undefined ? { tags } : {}),
      };
      setConversations((prev) =>
        prev.map((c) =>
          c.contact?.id === contactId
            ? {
                ...c,
                contact: normalizeApiContact({
                  ...(c.contact as unknown as Record<string, unknown>),
                  ...contactPatch,
                } as Record<string, unknown>) as unknown as Contact,
              }
            : c,
        ),
      );
      setContacts((prev) =>
        prev.map((c) =>
          c.id === contactId
            ? (normalizeApiContact({ ...(c as unknown as Record<string, unknown>), ...contactPatch } as Record<
                string,
                unknown
              >) as unknown as Contact)
            : c,
        ),
      );
      setActiveChatState((prev) => {
        if (prev?.contact?.id !== contactId) return prev;
        const next = {
          ...prev,
          contact: normalizeApiContact({
            ...(prev.contact as unknown as Record<string, unknown>),
            ...contactPatch,
          } as Record<string, unknown>) as unknown as Contact,
        };
        activeChatRef.current = next;
        return next;
      });
    };

    sock.on('contactUpdated', onContactEnriched);

    sock.on('conversationsRemoved', ({ conversationIds }: { conversationIds: number[] }) => {
      const rm = new Set(conversationIds);
      setConversations((prev) => prev.filter((c) => !rm.has(c.id)));
      setActiveChatState((prev) => {
        if (!prev || !rm.has(prev.id)) return prev;
        activeChatRef.current = null;
        return null;
      });
      setMessages([]);
    });

    sock.on('contactsRemoved', ({ contactIds }: { contactIds: number[] }) => {
      const rm = new Set(contactIds);
      setContacts((prev) => prev.filter((c) => !rm.has(c.id)));
      setConversations((prev) => prev.filter((c) => !rm.has(c.contact?.id)));
      setActiveChatState((prev) => {
        if (!prev || !rm.has(prev.contact?.id)) return prev;
        activeChatRef.current = null;
        return null;
      });
      setMessages([]);
    });
    };

    connectAndSubscribe();
    const onToken = () => connectAndSubscribe();
    const onExpired = () => teardown();
    window.addEventListener('neozap-token-changed', onToken);
    window.addEventListener(NEOZAP_SESSION_EXPIRED_EVENT, onExpired);

    return () => {
      cancelled = true;
      window.removeEventListener('neozap-token-changed', onToken);
      window.removeEventListener(NEOZAP_SESSION_EXPIRED_EVENT, onExpired);
      teardown();
    };
  }, []);

  useEffect(() => {
    if (!socket) return;
    if (activeChat && activeChat.id > 0) {
      fetch(`${API_URL}/chat/conversations/${activeChat.id}/messages`, {
        headers: authHeaders(false),
      })
        .then((r) => r.json())
        .then((data) => setMessages(Array.isArray(data) ? data : []))
        .catch(console.error);
      socket.emit('joinRoom', `conv_${activeChat.id}`);
    } else {
      setMessages([]);
    }
  }, [activeChat?.id, socket]);

  const sendMessage = async (
    text: string,
    opts?: { quotedStanzaId?: string; quotedPreview?: string },
  ) => {
    if (!activeChat || !text.trim()) return;
    const st = String(activeChat.status || '').toLowerCase();
    if (st === 'closed' || st === 'archived' || st === 'finalizado' || st === 'concluído' || st === 'concluido') {
      return;
    }

    const rawUser =
      currentUser ||
      (() => {
        try {
          return JSON.parse(localStorage.getItem('user') || 'null');
        } catch {
          return null;
        }
      })();

    const finalTextToSend = applyOutgoingSignature(
      text,
      rawUser,
      undefined,
    );

    const displayName = String(
      rawUser?.attendanceNickname || rawUser?.name || '',
    ).trim();
    const senderRole =
      rawUser?.role === 'admin' ? 'Administrador' : 'Atendente';
    const outboundMetadata = {
      ...(displayName ? { sender_name: displayName } : {}),
      sender_role: senderRole,
      source: 'CRM_Manual',
      origin_type: 'human' as const,
    };
    const optimisticMetaJson = JSON.stringify(outboundMetadata);

    const tempId = Date.now();
    const optimistic: Message = {
      id: tempId,
      body: finalTextToSend,
      fromMe: true,
      timestamp: new Date().toISOString(),
      senderMetadataJson: optimisticMetaJson,
    };
    setMessages(prev => [...prev, optimistic]);

    try {
      const res = await fetch(`${API_URL}/chat/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId: activeChat.id > 0 ? activeChat.id : 0,
          phone: activeChat.contact.phone,
          text: finalTextToSend,
          instanceId: activeChat.instanceId || 'main',
          metadata: outboundMetadata,
          ...(opts?.quotedStanzaId
            ? {
                quotedStanzaId: opts.quotedStanzaId,
                quotedPreview: opts.quotedPreview ?? '',
              }
            : {}),
        }),
      });
      const confirmed = await res.json();
      setMessages(prev => prev.map(m => m.id === tempId ? confirmed : m));

      if (activeChat.id <= 0) {
        const convRes = await fetch(`${API_URL}/chat/conversations`);
        const convs = normalizeApiConversationsList(await convRes.json()) as Conversation[];
        setConversations(convs);
        const newActive = convs.find((c: any) => c.contact.phone === activeChat.contact.phone);
        if (newActive) setActiveChat(newActive);
      }
    } catch (err) {
      console.error('sendMessage failed:', err);
      setMessages(prev => prev.filter(m => m.id !== tempId));
    }
  };

  const sendVoiceMessage = async (
    blob: Blob,
    opts?: { quotedStanzaId?: string; quotedPreview?: string },
  ) => {
    if (!activeChat || activeChat.id <= 0) {
      return;
    }
    const st = String(activeChat.status || '').toLowerCase();
    if (st === 'closed' || st === 'archived' || st === 'finalizado' || st === 'concluído' || st === 'concluido') {
      return;
    }

    const rawUser =
      currentUser ||
      (() => {
        try {
          return JSON.parse(localStorage.getItem('user') || 'null');
        } catch {
          return null;
        }
      })();

    const displayName = String(
      rawUser?.attendanceNickname || rawUser?.name || '',
    ).trim();
    const senderRole =
      rawUser?.role === 'admin' ? 'Administrador' : 'Atendente';
    const outboundMetadata = {
      ...(displayName ? { sender_name: displayName } : {}),
      sender_role: senderRole,
      source: 'CRM_Manual',
      origin_type: 'human' as const,
    };
    const optimisticMetaJson = JSON.stringify(outboundMetadata);

    const tempId = Date.now();
    const previewObjectUrl = URL.createObjectURL(blob);
    const optimistic: Message = {
      id: tempId,
      body: 'Mídia enviada (áudio)',
      fromMe: true,
      timestamp: new Date().toISOString(),
      senderMetadataJson: optimisticMetaJson,
      type: 'audio',
      mediaUrl: previewObjectUrl,
    };
    setMessages((prev) => [...prev, optimistic]);

    try {
      const form = new FormData();
      const t = blob.type || '';
      const ext = t.includes('ogg') ? 'ogg' : t.includes('mp4') ? 'm4a' : 'webm';
      form.append('file', blob, `voice.${ext}`);
      form.append('metadata', JSON.stringify(outboundMetadata));
      if (opts?.quotedStanzaId) {
        form.append('quotedStanzaId', opts.quotedStanzaId);
        form.append('quotedPreview', opts.quotedPreview ?? '');
      }

      const res = await fetch(`${API_URL}/chat/conversations/${activeChat.id}/voice-message`, {
        method: 'POST',
        body: form,
      });
      if (!res.ok) {
        const tErr = await res.text();
        throw new Error(tErr || 'Falha ao enviar áudio');
      }
      const confirmed = await res.json();
      URL.revokeObjectURL(previewObjectUrl);
      setMessages((prev) => prev.map((m) => (m.id === tempId ? confirmed : m)));
    } catch (err) {
      URL.revokeObjectURL(previewObjectUrl);
      console.error('sendVoiceMessage failed:', err);
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      throw err instanceof Error ? err : new Error(String(err));
    }
  };

  const updateKanbanStatus = async (id: number, status: string) => {
    setConversations(prev => prev.map(c => c.id === id ? { ...c, kanbanStatus: status } : c));
    try {
      await fetch(`${API_URL}/chat/conversations/${id}/kanban`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kanbanStatus: status }),
      });
    } catch (err) { console.error(err); }
  };

  const syncContacts = async () => {
    try {
      const activeInstance = activeChat?.instanceId || 'main';
      await fetch(`${API_URL}/chat/sync/${activeInstance}`, { method: 'POST' });
      const [convRes, contactRes] = await Promise.all([
        fetch(`${API_URL}/chat/conversations`),
        fetch(`${API_URL}/chat/contacts`),
      ]);
      setConversations(normalizeApiConversationsList(await convRes.json()) as Conversation[]);
      setContacts(normalizeApiContactsList(await contactRes.json()) as Contact[]);
    } catch (err) { console.error(err); }
  };

  const transferConversation = async (id: number, targetId: number | string, type: 'agent' | 'team') => {
    try {
      const endpoint = type === 'agent' ? 'transfer/agent' : 'transfer/team';
      const body = type === 'agent' ? { agentId: targetId } : { teamId: targetId };
      
      await fetch(`${API_URL}/chat/conversations/${id}/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      
      const res = await fetch(`${API_URL}/chat/conversations`);
      setConversations(normalizeApiConversationsList(await res.json()) as Conversation[]);
      setActiveChatState(null);
    } catch (err) { console.error(err); }
  };

  const closeConversation = async (id: number, options?: { sendCsat?: boolean }) => {
    try {
      const resPost = await fetch(`${API_URL}/chat/conversations/${id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketId: id,
          status: 'finalizado',
          sendCsat: options?.sendCsat === true,
        }),
      });
      const updatedConv = (await resPost.json().catch(() => null)) as Conversation | null;
      const res = await fetch(`${API_URL}/chat/conversations`);
      const list = await res.json();
      setConversations(
        Array.isArray(list) ? (normalizeApiConversationsList(list) as Conversation[]) : [],
      );
      setActiveChatState((prev) => {
        if (!prev || prev.id !== id) return prev;
        if (updatedConv?.id) {
          const next = normalizeApiConversation({
            ...prev,
            ...updatedConv,
          } as unknown as Record<string, unknown>) as unknown as Conversation;
          activeChatRef.current = next;
          return next;
        }
        const fromList = (Array.isArray(list) ? (normalizeApiConversationsList(list) as Conversation[]) : []).find(
          (c: Conversation) => c.id === id,
        );
        if (fromList) {
          const merged = normalizeApiConversation({ ...prev, ...fromList } as unknown as Record<string, unknown>) as unknown as Conversation;
          activeChatRef.current = merged;
          return merged;
        }
        return prev;
      });
    } catch (err) {
      console.error(err);
    }
  };

  const acceptAttendance = async (conversationId: number) => {
    const rawUser =
      currentUser ||
      (() => {
        try {
          return JSON.parse(localStorage.getItem('user') || 'null');
        } catch {
          return null;
        }
      })();
    const agentId = rawUser?.id;
    if (!agentId) return;
    try {
      const res = await fetch(`${API_URL}/chat/conversations/${conversationId}/accept-attendance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId }),
      });
      if (!res.ok) return;
      const conv = await res.json().catch(() => null);
      if (conv?.id) {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === conv.id
              ? (normalizeApiConversation({ ...c, ...conv } as unknown as Record<string, unknown>) as unknown as Conversation)
              : c,
          ),
        );
        setActiveChatState((prev) => {
          if (!prev || prev.id !== conv.id) return prev;
          const merged = normalizeApiConversation({ ...prev, ...conv } as unknown as Record<string, unknown>) as unknown as Conversation;
          activeChatRef.current = merged;
          return merged;
        });
      }
    } catch (e) {
      console.error('acceptAttendance failed', e);
    }
  };

  const markConversationRead = async (id: number) => {
    try {
      const res = await fetch(`${API_URL}/chat/conversations/${id}/read`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!res.ok) return;

      const data = await res.json().catch(() => null);
      setConversations((prev) =>
        prev.map((c: any) =>
          c.id === id
            ? {
                ...c,
                lastReadInteraction: data?.lastReadInteraction ?? c.lastReadInteraction,
              }
            : c,
        ),
      );
    } catch (err) {
      console.error('markConversationRead failed:', err);
    }
  };

  return (
    <CRMContext.Provider value={{ 
      conversations, activeChat, messages, contacts, currentUser, 
      setActiveChat, sendMessage, sendVoiceMessage, updateKanbanStatus, syncContacts, 
      transferConversation, closeConversation, markConversationRead, acceptAttendance, socket 
    }}>
      {children}
    </CRMContext.Provider>
  );
};

export const useCRM = () => {
  const ctx = useContext(CRMContext);
  if (!ctx) throw new Error('useCRM must be used within CRMProvider');
  return ctx;
};
