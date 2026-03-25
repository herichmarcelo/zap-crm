import { useState, useEffect, useCallback } from 'react';
import { Layout } from './components/Layout';
import { Sidebar } from './components/Sidebar';
import { ChatWindow } from './components/ChatWindow';
import { Dashboard } from './pages/Dashboard';
import { Connections } from './pages/Connections';
import { Login } from './pages/Login';
import { Kanban } from './pages/Kanban';
import { Integrations } from './pages/Integrations';
import { Panels } from './pages/Panels';
import { Contacts } from './pages/Contacts';
import { ReportAtendimentos } from './pages/ReportAtendimentos';
import { Chatbots } from './pages/Chatbots';
import { Whatsmiau } from './pages/Whatsmiau';
import { Users } from './pages/Users';
import { Teams } from './pages/Teams';
import { MessageTemplates } from './pages/MessageTemplates';
import { MessageTemplateEditPage } from './pages/MessageTemplateEditPage';
import { SettingsProfilePage } from './pages/Settings/SettingsProfilePage';
import { SettingsCompanyPage, type CompanyTab } from './pages/Settings/SettingsCompanyPage';
import { SettingsGeneralPage } from './pages/Settings/SettingsGeneralPage';
import { Campaigns } from './pages/Campaigns';
import { CampaignNew } from './pages/CampaignNew';
import { Sequences } from './pages/Sequences';
import { Csat } from './pages/Csat';
import { TelegramConfig } from './pages/Settings/Channels/TelegramConfig';
import { ChannelsList } from './pages/Settings/Channels/ChannelsList';
import { ShopeeConfig } from './pages/Settings/Channels/ShopeeConfig';
import { useCRM } from './context/CRMContext';
import {
  type AppView,
  PATH_SETTINGS_GENERAL,
  isSettingsGeneralPath,
  viewFromPathname,
} from './AppRoutes';
import { NEOZAP_SESSION_EXPIRED_EVENT } from './config';

interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: string;
  phone?: string;
  attendanceNickname?: string;
  signatureEnabled?: boolean;
  publicProfileId?: string | null;
  photoUrl?: string | null;
  createdAt?: string | null;
}

function App() {
  const [view, setViewState] = useState<AppView>('panels');

  const setViewSyncUrl = useCallback((v: AppView) => {
    setViewState(v);
    if (v !== 'settings_general' && typeof window !== 'undefined') {
      const p = window.location.pathname.replace(/\/+$/, '') || '/';
      if (p === PATH_SETTINGS_GENERAL) window.history.replaceState({}, '', '/');
    }
  }, []);

  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [toast, setToast] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<'all' | 'unread' | 'contacts'>('all');
  const [settingsProfileUserId, setSettingsProfileUserId] = useState<number | null>(null);
  const [settingsProfileReturnView, setSettingsProfileReturnView] = useState<'users' | 'panels'>('panels');
  const [settingsCompanyTab, setSettingsCompanyTab] = useState<CompanyTab>('account');
  const [shopeeReturnView, setShopeeReturnView] = useState<'integrations' | 'settings_company'>('integrations');
  const [editingTemplateId, setEditingTemplateId] = useState<number | null>(null);

  const { conversations, activeChat, messages, contacts, setActiveChat, sendMessage, syncContacts, markConversationRead } = useCRM() as any;

  const openMyProfile = useCallback(() => {
    setSettingsProfileReturnView('panels');
    setSettingsProfileUserId(null);
    setViewSyncUrl('settings_profile');
  }, []);

  const openCompanySettings = useCallback((tab: CompanyTab = 'account') => {
    setSettingsCompanyTab(tab);
    setViewSyncUrl('settings_company');
  }, []);

  const navigateFromIntegrations = useCallback((target: string) => {
    if (target === 'shopee_config') setShopeeReturnView('integrations');
    setViewSyncUrl(target as any);
  }, []);

  const handleLogin = (token: string, user: AuthUser) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    setToken(token);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
  };

  useEffect(() => {
    if (token) {
      window.dispatchEvent(new CustomEvent('neozap-token-changed'));
    }
  }, [token]);

  /** Token expirou no servidor — volta ao login (evita 401 cru em Configurações etc.). */
  useEffect(() => {
    const onExpired = () => setToken(null);
    window.addEventListener(NEOZAP_SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(NEOZAP_SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  /** Retorno OAuth Shopee (redirect do backend para ?shopee=connected|error). */
  useEffect(() => {
    if (!token) return;
    const params = new URLSearchParams(window.location.search);
    const shopee = params.get('shopee');
    if (shopee === 'connected') {
      setShopeeReturnView('integrations');
      setViewSyncUrl('shopee_config');
      setToast('Loja Shopee conectada com sucesso!');
      window.history.replaceState({}, '', window.location.pathname);
      return;
    }
    if (shopee === 'error') {
      setShopeeReturnView('integrations');
      setViewSyncUrl('shopee_config');
      const reason = params.get('reason') || 'Não foi possível completar a autorização na Shopee.';
      setToast(decodeURIComponent(reason));
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [token]);

  /** URL /settings/general ↔ tela central de preferências globais */
  useEffect(() => {
    if (!token) return;
    const path = window.location.pathname || '/';
    if (isSettingsGeneralPath(path)) {
      setViewSyncUrl('settings_general');
    }
  }, [token, setViewSyncUrl]);

  /** Voltar/avançar no navegador quando a URL for /settings/general */
  useEffect(() => {
    if (!token) return;
    const onPop = () => {
      const mapped = viewFromPathname(window.location.pathname || '/');
      if (mapped === 'settings_general') {
        setViewState('settings_general');
        return;
      }
      setViewState((prev) => (prev === 'settings_general' ? 'panels' : prev));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [token]);

  if (!token) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <Layout
      activeView={view}
      setView={setViewSyncUrl}
      onLogout={handleLogout}
      onOpenProfile={openMyProfile}
      onOpenCompanySettings={() => openCompanySettings('account')}
    >
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-[500] px-5 py-3 rounded-xl bg-emerald-600 text-white text-sm font-bold shadow-lg animate-in slide-in-from-bottom-2"
        >
          {toast}
        </div>
      )}
      {view === 'kanban' && (
        <Kanban
          onOpenConversation={(conv: any) => {
            setActiveChat(conv);
            setViewSyncUrl('chat');
          }}
        />
      )}
      {view === 'chat' && (
        <div className="flex h-full min-h-0 overflow-hidden">
          <Sidebar 
            conversations={conversations} 
            contacts={contacts}
            activeId={activeChat?.id} 
            onSelect={(selected: any) => {
              if (selected.contact && selected.id === -1) {
                const existing = conversations.find((c: any) => c.contact.phone === selected.contact.phone);
                const next = existing || { id: -selected.contact.id, contact: selected.contact, status: 'active', kanbanStatus: 'new' } as any;
                setActiveChat(next);
                if (next?.id > 0) void markConversationRead(next.id);
              } else {
                setActiveChat(selected);
                if (selected?.id > 0) void markConversationRead(selected.id);
              }
            }}
            activeFilter={activeFilter}
            onFilterChange={setActiveFilter}
            onSync={syncContacts}
          />
          <ChatWindow 
            activeChat={activeChat} 
            messages={messages} 
            onSendMessage={sendMessage} 
          />
        </div>
      )}
      {view === 'connections' && (
        <div className="flex h-full bg-white border border-slate-100 rounded-2xl shadow-xl overflow-hidden animate-in zoom-in-95 duration-300 items-center justify-center p-8">
           <Connections />
        </div>
      )}
      {view === 'integrations' && <Integrations onNavigate={navigateFromIntegrations} />}
      {view === 'telegram_config' && (
        <TelegramConfig
          onBack={() => setViewSyncUrl('integrations')}
          onSaved={() => {
            setToast('Integração Telegram salva com sucesso.');
            setViewSyncUrl('channels');
          }}
        />
      )}
      {view === 'shopee_config' && (
        <ShopeeConfig onBack={() => setViewSyncUrl(shopeeReturnView)} />
      )}
      {view === 'channels' && (
        <ChannelsList
          onBack={() => setViewSyncUrl('integrations')}
          onAddTelegram={() => setViewSyncUrl('telegram_config')}
        />
      )}
      {view === 'panels' && <Panels onOpenKanban={() => setViewSyncUrl('kanban')} />}
      {view === 'contacts' && <Contacts />}
      {view === 'reports' && (
        <Dashboard
          onConnect={() => setViewSyncUrl('connections')}
          onOpenCampaigns={() => setViewSyncUrl('campaigns')}
          onNewCampaign={() => setViewSyncUrl('campaign_new')}
          onOpenKanban={() => setViewSyncUrl('kanban')}
        />
      )}
      {view === 'report_atendimentos' && <ReportAtendimentos />}
      {view === 'campaigns' && (
        <Campaigns onNew={() => setViewSyncUrl('campaign_new')} />
      )}
      {view === 'campaign_new' && (
        <CampaignNew onCancel={() => setViewSyncUrl('campaigns')} />
      )}
      {view === 'sequences' && <Sequences />}
      {view === 'csat' && <Csat />}
      {view === 'chatbots' && <Chatbots />}
      {view === 'whatsmiau' && <Whatsmiau />}
      {view === 'users' && (
        <Users
          onOpenUserProfile={(userId) => {
            setSettingsProfileReturnView('users');
            setSettingsProfileUserId(userId);
            setViewSyncUrl('settings_profile');
          }}
        />
      )}
      {view === 'settings_profile' && (
        <SettingsProfilePage
          targetUserId={settingsProfileUserId}
          onBack={() => {
            setSettingsProfileUserId(null);
            setViewSyncUrl(settingsProfileReturnView);
          }}
        />
      )}
      {view === 'settings_company' && (
        <SettingsCompanyPage
          initialTab={settingsCompanyTab}
          onBack={() => setViewSyncUrl('panels')}
          onOpenWhatsApp={() => setViewSyncUrl('whatsmiau')}
          onOpenTelegram={() => setViewSyncUrl('telegram_config')}
          onOpenShopee={() => {
            setShopeeReturnView('settings_company');
            setSettingsCompanyTab('channels');
            setViewSyncUrl('shopee_config');
          }}
          onOpenGeneralSettings={() => {
            setViewSyncUrl('settings_general');
            window.history.pushState({}, '', PATH_SETTINGS_GENERAL);
          }}
        />
      )}
      {view === 'settings_general' && (
        <SettingsGeneralPage
          onBack={() => {
            setViewSyncUrl('panels');
            window.history.replaceState({}, '', '/');
          }}
        />
      )}
      {view === 'teams' && <Teams />}
      {view === 'templates' && (
        <MessageTemplates
          onEditTemplate={(id) => {
            setEditingTemplateId(id);
            setViewSyncUrl('templates_edit');
          }}
        />
      )}
      {view === 'templates_edit' && editingTemplateId != null && (
        <MessageTemplateEditPage
          templateId={editingTemplateId}
          onBack={() => {
            setEditingTemplateId(null);
            setViewSyncUrl('templates');
          }}
          onSaved={() => {
            setToast('Modelo atualizado com sucesso!');
            setEditingTemplateId(null);
            setViewSyncUrl('templates');
          }}
        />
      )}
    </Layout>
  );
}

export default App;
