import { useState } from 'react';
import { Search, Plus, ArrowLeft, X, CheckCheck, Hash, MoreVertical, CheckCircle2, Trash2, MessageSquare } from 'lucide-react';
import { useCRM } from '../context/CRMContext';
import { useSettings } from '../context/SettingsContext';
import { ContactAvatar } from './ContactAvatar';
import { formatConversationLastMessagePreview } from '../utils/chatPreviewText';
import { SystemModal } from './SystemModal';
import { API_URL } from '../config';
import {
  formatGroupParticipantCaption,
  isGroupStoredPhone,
                            } from '../utils/groupWhatsApp';

                            interface SidebarProps {
                              conversations: Array<any>;
                              contacts: Array<any>;
                              activeId: number | undefined;
                              onSelect: (chat: any) => void;
  // Legacy/compat props used by `App.tsx`. This component currently manages its own tab filters,
  // but we keep the types to avoid TS build failures.
  activeFilter?: 'all' | 'unread' | 'contacts';
  onFilterChange?: (filter: 'all' | 'unread' | 'contacts') => void;
  onSync?: () => void;
}

export const Sidebar = ({ 
  conversations, 
  contacts,
  activeId, 
  onSelect,
}: SidebarProps) => {
  const { currentUser, markConversationRead } = useCRM();
  const { formatAppTime } = useSettings();
  const [searchTerm, setSearchTerm] = useState('');
  
  const [viewMode, setViewMode] = useState<'chats' | 'contacts'>('chats');
  const [chatTab, setChatTab] = useState<
    'conversas' | 'atribuidas' | 'finalizadas' | 'grupos' | 'canais'
  >('conversas');
  const [menuOpen, setMenuOpen] = useState(false);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [selectingForDelete, setSelectingForDelete] = useState(false);
  const [selectedConversationIds, setSelectedConversationIds] = useState<number[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [locallyDeletedIds, setLocallyDeletedIds] = useState<number[]>([]);
  const [bulkDeleteModalOpen, setBulkDeleteModalOpen] = useState(false);
  const [alertModal, setAlertModal] = useState<{ title: string; message: string } | null>(null);

  const filteredConversations = conversations
    .filter((c) => !locallyDeletedIds.includes(c.id))
    .filter(c => {
      // 1. Filter by tab principal
      const isChannel = String(c.contact?.phone ?? '').endsWith('@newsletter');
      if (chatTab === 'canais') {
        return isChannel;
      }
      if (isChannel) return false;

      if (chatTab === 'finalizadas') {
        if (c.status !== 'closed' && c.status !== 'archived') return false;
      } else {
        if (c.status === 'closed' || c.status === 'archived') return false;
        if (chatTab === 'atribuidas' && c.agent?.id !== currentUser?.id) return false;
        const group = isGroupStoredPhone(c.contact?.phone);
        if (chatTab === 'conversas' && group) return false;
        if (chatTab === 'atribuidas' && group) return false;
        if (chatTab === 'grupos' && !group) return false;
      }

      // 2. Unread filter
      if (onlyUnread) {
        const isUnread =
          c.lastMessage &&
          !c.lastMessage.fromMe &&
          (!c.lastReadInteraction ||
            (c.lastInteraction &&
              new Date(c.lastReadInteraction).getTime() < new Date(c.lastInteraction).getTime()));
        if (!isUnread) return false;
      }

      // 3. Search Term
      if (!searchTerm) return true;
      const term = searchTerm.toLowerCase();
      return (
        (c.contact?.name ?? '').toLowerCase().includes(term) ||
        String(c.contact?.phone ?? '').toLowerCase().includes(term)
      );
    });

  const toggleSelectConversation = (id: number) => {
    setSelectedConversationIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const selectAllVisible = () => {
    setSelectedConversationIds(filteredConversations.map((c) => c.id));
  };

  const cancelDeleteSelection = () => {
    setSelectingForDelete(false);
    setSelectedConversationIds([]);
  };

  const openBulkDeleteConfirm = () => {
    if (selectedConversationIds.length === 0) return;
    setBulkDeleteModalOpen(true);
  };

  const executeBulkDelete = async () => {
    if (selectedConversationIds.length === 0) return;
    setBulkDeleteModalOpen(false);
    setDeleting(true);
    const ids = selectedConversationIds.map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0);
    try {
      const res = await fetch(`${API_URL}/chat/conversations/bulk-delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        const msg =
          (data && (data.message || data.error || data.statusMessage)) ||
          `Não foi possível concluir a exclusão (HTTP ${res.status}).`;
        setAlertModal({
          title: 'Não foi possível excluir',
          message: String(msg),
        });
        return;
      }
      setLocallyDeletedIds((prev) => [...prev, ...ids]);
      setSelectedConversationIds([]);
      setSelectingForDelete(false);
    } catch (e) {
      console.error(e);
      setAlertModal({
        title: 'Erro de conexão',
        message:
          'Não foi possível excluir as conversas. Verifique se o servidor está no ar e tente novamente.',
      });
    } finally {
      setDeleting(false);
    }
  };

  const filteredContacts = contacts.filter(c => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return c.name.toLowerCase().includes(term) || c.phone.includes(term);
  });

  if (viewMode === 'contacts') {
    return (
      <div className="w-[380px] border-r border-slate-200 h-full flex flex-col bg-[#F0F2F5]">
        <div className="h-[108px] bg-[#00A884] text-white flex flex-col justify-end px-4 pb-4 shrink-0 transition-all">
           <div className="flex items-center gap-4">
             <button onClick={() => setViewMode('chats')} className="hover:bg-white/10 p-1 rounded-full transition-colors">
               <ArrowLeft className="w-[22px] h-[22px]" />
             </button>
             <h1 className="font-semibold text-[19px]">Contatos</h1>
           </div>
        </div>

        <div className="px-3 py-2 bg-white border-b border-black/5">
           <div className="bg-[#F0F2F5] rounded-lg flex items-center px-3 py-1.5 focus-within:bg-white focus-within:shadow-[0_2px_5px_0_rgba(11,20,26,0.1)] transition-all">
             <Search className="w-4 h-4 text-slate-500 mr-3 shrink-0" />
             <input 
               type="text" 
               placeholder="Pesquisar..." 
               value={searchTerm}
               onChange={(e) => setSearchTerm(e.target.value)}
               className="bg-transparent text-[14px] w-full focus:outline-none placeholder:text-slate-500 text-slate-700"
             />
             {searchTerm && <button onClick={() => setSearchTerm('')}><X className="w-4 h-4 text-slate-500" /></button>}
           </div>
        </div>

        <div className="flex-1 overflow-y-auto bg-white custom-scrollbar">
          {filteredContacts.map(contact => (
            <div 
              key={contact.id} 
              onClick={() => { setViewMode('chats'); onSelect({ id: -1, contact }); }}
              className="flex items-center gap-4 px-4 py-3 cursor-pointer hover:bg-[#F5F6F6] transition-colors border-b border-slate-50 relative"
            >
              <div className="relative inline-block">
                <ContactAvatar name={contact.name} url={contact.profilePicUrl} contactId={contact.id} size="md" />
                <img src="/whatsapp.webp" alt="WhatsApp" className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full border border-white bg-white shadow-sm object-contain" />
              </div>
              <div className="flex-1 min-w-0 pr-2">
                <h3 className="text-[16px] text-[#111B21] truncate">{contact.name}</h3>
                <p className="text-[13px] text-slate-500 truncate">{contact.phone}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
    <div className="w-[380px] border-r border-slate-200 h-full flex flex-col bg-white">
      <div className="px-3 py-2 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <div className="flex-1 h-9 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 flex items-center gap-2">
            <Search className="w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="flex-1 bg-transparent text-[13px] focus:outline-none placeholder:text-slate-400"
            />
            {searchTerm && (
              <button onClick={() => setSearchTerm('')} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="relative">
            <button
              onClick={() => setMenuOpen((v) => !v)}
              className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors ${
                menuOpen
                  ? 'border-[#22C55E] text-slate-700 bg-white'
                  : 'border-slate-200 text-slate-500 hover:bg-slate-50'
              }`}
              title="Mais opções"
            >
              <MoreVertical className="w-4 h-4" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-11 z-40 w-[230px] rounded-xl border border-slate-200 bg-white shadow-lg py-1.5 px-1">
                <button
                  type="button"
                  onClick={async () => {
                    setMenuOpen(false);
                    const ids = conversations.map((c) => c?.id).filter((id) => typeof id === 'number' && id > 0);
                    await Promise.all(ids.map((id) => markConversationRead(id).catch(() => undefined)));
                  }}
                  className="group w-full h-10 px-3 text-left text-[14px] rounded-lg text-slate-600 flex items-center gap-2 transition-colors hover:bg-emerald-50 hover:text-emerald-800 focus:outline-none focus-visible:bg-emerald-50 focus-visible:text-emerald-800"
                >
                  <CheckCircle2 className="w-4 h-4 text-slate-500 shrink-0 transition-colors group-hover:text-emerald-600 group-focus-visible:text-emerald-600" />
                  Marcar tudo como lido
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectingForDelete(true);
                    setSelectedConversationIds([]);
                    setOnlyUnread(false);
                    setSearchTerm('');
                    setChatTab('conversas');
                    setMenuOpen(false);
                  }}
                  className="group w-full h-10 px-3 text-left text-[14px] rounded-lg text-slate-600 flex items-center gap-2 transition-colors hover:bg-emerald-50 hover:text-emerald-800 focus:outline-none focus-visible:bg-emerald-50 focus-visible:text-emerald-800"
                >
                  <Trash2 className="w-4 h-4 text-slate-500 shrink-0 transition-colors group-hover:text-emerald-600 group-focus-visible:text-emerald-600" />
                  Selecionar para excluir
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOnlyUnread((v) => !v);
                    setMenuOpen(false);
                  }}
                  className="group w-full h-10 px-3 text-left text-[14px] rounded-lg text-slate-600 flex items-center gap-2 transition-colors hover:bg-emerald-50 hover:text-emerald-800 focus:outline-none focus-visible:bg-emerald-50 focus-visible:text-emerald-800"
                >
                  <MessageSquare className="w-4 h-4 text-slate-500 shrink-0 transition-colors group-hover:text-emerald-600 group-focus-visible:text-emerald-600" />
                  Apenas não lidas
                </button>
              </div>
            )}
          </div>
          <button
            onClick={() => setViewMode('contacts')}
            className="w-9 h-9 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-white flex items-center justify-center"
            title="Novo atendimento"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="px-3 py-2 border-b border-slate-200 bg-[#f8fafc]">
        {selectingForDelete && (
          <div className="mb-3 space-y-2">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={openBulkDeleteConfirm}
                disabled={deleting || selectedConversationIds.length === 0}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#f5a8a8] text-white text-[14px] font-semibold shadow-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[#f09090]"
              >
                <Trash2 className="w-4 h-4" />
                {deleting ? 'Excluindo...' : `Excluir (${selectedConversationIds.length})`}
              </button>
              <button
                type="button"
                onClick={cancelDeleteSelection}
                className="h-10 px-2 text-[15px] font-medium text-slate-800 hover:text-slate-600"
              >
                Cancelar
              </button>
            </div>
            <button
              type="button"
              onClick={selectAllVisible}
              className="inline-flex items-center gap-2 text-[14px] text-slate-500"
            >
              <span
                className={`w-5 h-5 rounded-full border-2 border-emerald-500 inline-flex items-center justify-center text-[10px] font-bold ${
                  filteredConversations.length > 0 &&
                  selectedConversationIds.length === filteredConversations.length
                    ? 'text-emerald-600'
                    : 'text-transparent'
                }`}
              >
                ✓
              </span>
              Selecionar todos ({selectedConversationIds.length})
            </button>
          </div>
        )}
        {onlyUnread && !selectingForDelete && (
          <div className="mb-2">
            <button
              type="button"
              onClick={() => setOnlyUnread(false)}
              className="inline-flex items-center gap-1 rounded-full bg-slate-100 text-slate-700 text-[12px] px-2.5 h-6"
            >
              Não lidas <X className="w-3 h-3" />
            </button>
          </div>
        )}
        <div className="inline-flex flex-wrap gap-0.5 rounded-lg border border-slate-200/80 p-0.5 bg-slate-100/80 text-[12px] font-medium text-slate-500">
          <button
            className={`px-2.5 sm:px-3 h-8 rounded-md transition-shadow ${
              chatTab === 'conversas'
                ? 'bg-white text-slate-800 shadow-sm font-semibold'
                : 'hover:text-slate-700'
            }`}
            onClick={() => {
              setChatTab('conversas');
              if (selectingForDelete) setSelectedConversationIds([]);
            }}
          >
            Conversas
          </button>
          <button
            className={`px-2.5 sm:px-3 h-8 rounded-md transition-shadow ${
              chatTab === 'atribuidas'
                ? 'bg-white text-slate-800 shadow-sm font-semibold'
                : 'hover:text-slate-700'
            }`}
            onClick={() => {
              setChatTab('atribuidas');
              if (selectingForDelete) setSelectedConversationIds([]);
            }}
          >
            Atribuídas
          </button>
          <button
            className={`px-2.5 sm:px-3 h-8 rounded-md transition-shadow ${
              chatTab === 'finalizadas'
                ? 'bg-white text-slate-800 shadow-sm font-semibold'
                : 'hover:text-slate-700'
            }`}
            onClick={() => {
              setChatTab('finalizadas');
              if (selectingForDelete) setSelectedConversationIds([]);
            }}
          >
            Finalizadas
          </button>
          <button
            className={`px-2.5 sm:px-3 h-8 rounded-md transition-shadow ${
              chatTab === 'grupos'
                ? 'bg-white text-slate-800 shadow-sm font-semibold'
                : 'hover:text-slate-700'
            }`}
            onClick={() => {
              setChatTab('grupos');
              if (selectingForDelete) setSelectedConversationIds([]);
            }}
          >
            Grupos
          </button>
          <button
            className={`px-2.5 sm:px-3 h-8 rounded-md transition-shadow ${
              chatTab === 'canais'
                ? 'bg-white text-slate-800 shadow-sm font-semibold'
                : 'hover:text-slate-700'
            }`}
            onClick={() => {
              setChatTab('canais');
              if (selectingForDelete) setSelectedConversationIds([]);
            }}
          >
            Canais
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar relative bg-white">
        {filteredConversations.map((chat) => {
          const lm = chat.lastMessage;
          let lastPreview = lm?.body
            ? formatConversationLastMessagePreview(lm.body, lm.fromMe)
            : '';
          if (!lastPreview && lm?.body) lastPreview = lm.body;
          if (!lm?.body) lastPreview = 'Inicie uma conversa...';

          if (
            lm &&
            !lm.fromMe &&
            isGroupStoredPhone(chat.contact?.phone) &&
            (lm.participantJid || lm.participantPushName)
          ) {
            const cap = formatGroupParticipantCaption(lm.participantJid, lm.participantPushName);
            if (cap) lastPreview = `${cap}: ${lastPreview}`;
          }
          return (
          <div 
            key={chat.id} 
            onClick={() => {
              if (selectingForDelete) {
                toggleSelectConversation(chat.id);
              } else {
                onSelect(chat);
              }
            }}
            className={`flex items-center gap-3 px-3 py-3 cursor-pointer transition-all border-b border-slate-100 group relative ${
              activeId === chat.id 
                ? 'bg-[#F0F2F5]' 
                : 'hover:bg-[#F5F6F6]'
            }`}
          >
            {selectingForDelete && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleSelectConversation(chat.id);
                }}
                className={`w-5 h-5 rounded-full border-2 inline-flex items-center justify-center text-[10px] ${
                  selectedConversationIds.includes(chat.id)
                    ? 'border-emerald-500 text-emerald-600'
                    : 'border-slate-300 text-transparent'
                }`}
              >
                ✓
              </button>
            )}
            <div className="relative inline-block">
              <ContactAvatar
                name={chat.contact.name}
                url={chat.contact.profilePicUrl}
                contactId={chat.contact.id}
                size="md"
              />
              <img src="/whatsapp.webp" alt="WhatsApp" className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full border border-white bg-white shadow-sm object-contain" />
            </div>
            
            <div className="flex-1 min-w-0 border-b-transparent">
              <div className="flex justify-between items-baseline mb-0.5">
                <div className="flex flex-col min-w-0">
                  <h3 className="text-[16px] text-[#111B21] truncate flex items-center gap-2 min-w-0">
                    <span className="truncate">{chat.contact.name}</span>
                    {isGroupStoredPhone(chat.contact?.phone) && (
                      <span className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 shrink-0 border border-emerald-200/80">
                        Grupo
                      </span>
                    )}
                    {String(chat.contact?.phone ?? '').endsWith('@newsletter') && (
                      <span className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-md bg-indigo-100 text-indigo-700 shrink-0 border border-indigo-200/80">
                        Canal
                      </span>
                    )}
                    {chat.lastMessage?.aiPriority === 'high' && (
                      <span className="w-1.5 h-1.5 bg-rose-500 rounded-full animate-pulse shadow-sm shrink-0"></span>
                    )}
                  </h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest flex items-center gap-1">
                    <Hash className="w-2.5 h-2.5" /> {chat.instanceId}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 pl-2">
                  <span
                    className={`text-[12px] font-medium leading-none ${
                      chat.lastMessage &&
                      !chat.lastMessage.fromMe &&
                      (!chat.lastReadInteraction ||
                        (chat.lastInteraction &&
                          new Date(chat.lastReadInteraction).getTime() <
                            new Date(chat.lastInteraction).getTime()))
                        ? 'text-[#00A884]'
                        : 'text-slate-400'
                    }`}
                  >
                    {chat.lastMessage ? formatAppTime(chat.lastMessage.timestamp) : ''}
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 overflow-hidden mt-0.5">
                 <div className="flex items-center gap-1 flex-1 min-w-0">
                    {chat.lastMessage?.fromMe && <CheckCheck className="w-[18px] h-[18px] text-sky-500 shrink-0" />}
                    <p className={`text-[13.5px] truncate leading-5 ${
                      chat.lastMessage &&
                      !chat.lastMessage.fromMe &&
                      (!chat.lastReadInteraction ||
                        (chat.lastInteraction &&
                          new Date(chat.lastReadInteraction).getTime() <
                            new Date(chat.lastInteraction).getTime()))
                        ? 'text-[#111B21] font-medium'
                        : 'text-slate-500'
                    }`}>
                      {lastPreview}
                    </p>
                 </div>
                 {chat.lastMessage &&
                   !chat.lastMessage.fromMe &&
                   (!chat.lastReadInteraction ||
                     (chat.lastInteraction &&
                       new Date(chat.lastReadInteraction).getTime() <
                         new Date(chat.lastInteraction).getTime())) && (
                   <span className="shrink-0 w-[22px] h-[22px] bg-[#00A884] rounded-full flex items-center justify-center text-white text-[11px] font-bold shadow-sm">1</span>
                 )}
              </div>
              {chat.contact?.tags && chat.contact.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {chat.contact.tags.slice(0, 4).map((tag: any, i: number) => {
                    const t = typeof tag === 'string' ? { text: tag, color: 'bg-slate-500' } : tag;
                    return (
                      <span key={i} className={`${t.color} text-white px-1.5 py-0.5 rounded-md text-[10px] font-medium shadow-sm`}>{t.text}</span>
                    );
                  })}
                  {chat.contact.tags.length > 4 && (
                    <span className="text-[10px] text-slate-400 font-medium">+{chat.contact.tags.length - 4}</span>
                  )}
                </div>
              )}
            </div>
            {activeId === chat.id && <div className="absolute left-0 top-0 bottom-0 w-[3px] bg-[#00A884]"></div>}
          </div>
          );
        })}

        {filteredConversations.length === 0 && (
          <div className="flex flex-col items-center justify-center min-h-[200px] text-center px-8 py-10">
             <p className="text-[14px] text-sky-600">
               {selectingForDelete && chatTab === 'atribuidas'
                 ? 'Nenhuma conversa atribuída a você nesta aba. Use "Conversas" para ver todas.'
                 : chatTab === 'grupos'
                   ? 'Nenhum grupo nesta instância. Grupos aparecem quando o WhatsApp sincroniza conversas @g.us.'
                   : chatTab === 'canais'
                     ? 'Nenhum canal encontrado. Canais do WhatsApp (newsletters) aparecerão aqui automaticamente.'
                     : 'Nenhum contato encontrado'}
             </p>
          </div>
        )}
      </div>
    </div>

    <SystemModal
      open={bulkDeleteModalOpen}
      variant="confirm"
      title="Excluir conversas?"
      message={`Deseja excluir ${selectedConversationIds.length} conversa(s)? Essa ação remove o histórico da base de dados.`}
      confirmLabel="Excluir"
      cancelLabel="Cancelar"
      danger
      onClose={() => setBulkDeleteModalOpen(false)}
      onConfirm={executeBulkDelete}
    />
    <SystemModal
      open={Boolean(alertModal)}
      variant="alert"
      title={alertModal?.title ?? ''}
      message={alertModal?.message ?? ''}
      confirmLabel="Entendi"
      onClose={() => setAlertModal(null)}
    />
    </>
  );
};

