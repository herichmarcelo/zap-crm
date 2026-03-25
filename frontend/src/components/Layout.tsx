import React from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  MessagesSquare,
  LayoutGrid,
  ChartColumnIncreasing,
  Settings,
  Share2,
  Users,
  Briefcase,
  Mail,
  Building2,
  Percent,
  Star,
  Bell,
  ArrowLeftRight,
  Cloud,
  Bot,
  Rocket,
  RefreshCw,
  Boxes,
  MessageCircle,
  LineChart,
  Globe2,
} from 'lucide-react';
import { UserMenu } from './UserMenu';
import { SystemClock } from './SystemClock';
import { PATH_SETTINGS_GENERAL } from '../AppRoutes';

interface LayoutProps {
  children: React.ReactNode;
  activeView: string;
  setView: (view: any) => void;
  onLogout?: () => void;
  /** Menu usuário → Meu perfil */
  onOpenProfile?: () => void;
  /** Menu usuário → Configurações da empresa */
  onOpenCompanySettings?: () => void;
}

export const Layout = ({
  children,
  activeView,
  setView,
  onLogout,
  onOpenProfile,
  onOpenCompanySettings,
}: LayoutProps) => {
  const isChatView = activeView === 'chat';
  return (
    <div
      className={`flex flex-col h-screen ${isChatView ? 'bg-[#202c33]' : 'bg-white dark:bg-slate-900'} text-slate-900 dark:text-slate-100 font-sans overflow-hidden`}
    >
      {/* Top Nav */}
      <header className="h-[72px] bg-[#FAFAFA] dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-700 flex items-center justify-between px-6 z-50 fixed top-0 left-0 right-0">
        <div className="flex items-center gap-8">
           <div className="flex items-center gap-2 cursor-pointer" onClick={() => setView('panels')}>
             <img
               src="/neozap-logo.png"
               alt="NeoZap CRM"
               className="h-8 w-auto select-none"
               draggable={false}
             />
           </div>
           
           <nav className="hidden lg:flex items-center h-full gap-1">
              <TopNavItem
                icon={MessagesSquare}
                label="Atendimentos"
                active={activeView === 'chat'}
                onClick={() => setView('chat')}
                iconClass="text-indigo-600"
                activePillClass="bg-indigo-50"
              />

              <div className="relative group/crm h-full flex items-center">
                <TopNavItem
                  icon={Users}
                  label="CRM"
                  active={activeView === 'contacts' || activeView === 'panels'}
                  onClick={() => {}}
                  iconClass="text-teal-600"
                  activePillClass="bg-teal-50"
                />

                <div className="absolute left-0 top-[60px] w-48 bg-white border border-slate-100 rounded-xl shadow-xl opacity-0 invisible group-hover/crm:opacity-100 group-hover/crm:visible transition-all duration-200 z-50 py-2">
                  <DropdownItem
                    icon={Users}
                    label="Contatos"
                    onClick={() => setView('contacts')}
                    active={activeView === 'contacts'}
                    accent="teal"
                  />
                  <DropdownItem
                    icon={LayoutGrid}
                    label="Painéis"
                    onClick={() => setView('panels')}
                    active={activeView === 'panels'}
                    accent="cyan"
                  />
                </div>
              </div>
              
              <div className="relative group/apps h-full flex items-center">
                <TopNavItem
                  icon={Boxes}
                  label="App"
                  active={
                    activeView === 'chatbots' ||
                    activeView === 'kanban' ||
                    activeView === 'campaigns' ||
                    activeView === 'campaign_new' ||
                    activeView === 'sequences' ||
                    activeView === 'csat'
                  }
                  onClick={() => {}}
                  iconClass="text-orange-500"
                  activePillClass="bg-orange-50"
                />
                 <div className="absolute left-0 top-[60px] w-64 bg-white border border-slate-100 rounded-xl shadow-xl opacity-0 invisible group-hover/apps:opacity-100 group-hover/apps:visible transition-all duration-200 z-50 py-2">
                    <DropdownItem icon={Share2} label="Kanban" onClick={() => setView('kanban')} active={activeView === 'kanban'} accent="orange" />
                    <DropdownItem icon={Rocket} label="Campanhas" onClick={() => setView('campaigns')} active={activeView === 'campaigns' || activeView === 'campaign_new'} accent="rose" />
                    <DropdownItem icon={Bot} label="Chatbots" onClick={() => setView('chatbots')} active={activeView === 'chatbots'} accent="violet" />
                    <DropdownItem icon={RefreshCw} label="Sequências" onClick={() => setView('sequences')} active={activeView === 'sequences'} accent="amber" />
                    <DropdownItem icon={Star} label="Pesquisa CSAT" onClick={() => setView('csat')} active={activeView === 'csat'} accent="emerald" />
                    <div className="h-px bg-slate-100 my-1"></div>
                    <DropdownItem icon={LayoutGrid} label="Mais apps" onClick={() => {}} accent="slate" />
                 </div>
              </div>
              
              <div className="relative group/reports h-full flex items-center">
                <TopNavItem
                  icon={ChartColumnIncreasing}
                  label="Relatórios"
                  active={activeView === 'reports' || activeView === 'report_atendimentos'}
                  onClick={() => {}}
                  iconClass="text-emerald-600"
                  activePillClass="bg-emerald-50"
                />
                {/* Reports Dropdown */}
                 <div className="absolute left-0 top-[60px] w-64 bg-white border border-slate-100 rounded-xl shadow-xl opacity-0 invisible group-hover/reports:opacity-100 group-hover/reports:visible transition-all duration-200 z-50 py-2">
                    <DropdownItem icon={LineChart} label="Indicadores" onClick={() => setView('reports')} active={activeView === 'reports'} accent="emerald" />
                    <DropdownItem icon={MessageCircle} label="Atendimentos" onClick={() => setView('report_atendimentos')} active={activeView === 'report_atendimentos'} accent="indigo" />
                    <DropdownItem icon={Cloud} label="Consumo de infraestrutura" onClick={() => {}} accent="sky" />
                 </div>
              </div>
              
              <div className="relative group/ajustes h-full flex items-center">
                <TopNavItem
                  icon={Settings}
                  label="Ajustes"
                  active={
                    activeView === 'integrations' ||
                    activeView === 'whatsmiau' ||
                    activeView === 'telegram_config' ||
                    activeView === 'shopee_config' ||
                    activeView === 'channels' ||
                    activeView === 'users' ||
                    activeView === 'teams' ||
                    activeView === 'templates' ||
                    activeView === 'templates_edit' ||
                    activeView === 'settings_company' ||
                    activeView === 'settings_general' ||
                    activeView === 'settings_profile' ||
                    activeView === 'connections'
                  }
                  onClick={() => {}}
                  iconClass="text-violet-600"
                  activePillClass="bg-violet-50"
                />
                {/* Dropdown */}
                 <div className="absolute left-0 top-[60px] w-60 bg-white border border-slate-100 rounded-xl shadow-xl opacity-0 invisible group-hover/ajustes:opacity-100 group-hover/ajustes:visible transition-all duration-200 z-50 py-2">
                    <DropdownItem icon={Users} label="Usuários" onClick={() => setView('users')} active={activeView === 'users'} accent="violet" />
                    <DropdownItem icon={Briefcase} label="Equipes" onClick={() => setView('teams')} active={activeView === 'teams'} accent="blue" />
                    <DropdownItem
                      icon={Mail}
                      label="Modelos de mensagens"
                      onClick={() => setView('templates')}
                      active={activeView === 'templates' || activeView === 'templates_edit'}
                      accent="fuchsia"
                    />
                    <DropdownItem
                      icon={Building2}
                      label="Conta"
                      onClick={() => setView('settings_company')}
                      active={activeView === 'settings_company'}
                      accent="slate"
                    />
                    <DropdownItem icon={Percent} label="Consumo de conversas" onClick={() => {}} accent="amber" />
                    <div className="h-px bg-slate-100 my-1"></div>
                    <DropdownItem
                      icon={Share2}
                      label="Integrações"
                      onClick={() => setView('integrations')}
                      active={
                        activeView === 'integrations' ||
                        activeView === 'telegram_config' ||
                        activeView === 'shopee_config' ||
                        activeView === 'channels'
                      }
                      accent="emerald"
                    />
                    <DropdownItem
                      icon={Globe2}
                      label="Configurações Gerais"
                      onClick={() => {
                        setView('settings_general');
                        window.history.pushState({}, '', PATH_SETTINGS_GENERAL);
                      }}
                      active={activeView === 'settings_general'}
                      accent="sky"
                    />
                 </div>
              </div>
           </nav>
        </div>
        
        <div className="flex items-center gap-2">
          <SystemClock />
          <div className="flex items-center gap-3 pl-2 border-l border-slate-200/80 dark:border-slate-700">
            <button
              type="button"
              className="text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition-colors"
            >
              <Bell className="w-5 h-5" />
            </button>
            <button
              type="button"
              className="text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition-colors"
            >
              <ArrowLeftRight className="w-5 h-5" />
            </button>
            <UserMenu
              onLogout={onLogout}
              onOpenProfile={onOpenProfile}
              onOpenCompanySettings={onOpenCompanySettings}
            />
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main
        className={`flex-1 min-h-0 overflow-hidden ${
          isChatView ? 'bg-[#202c33]' : 'bg-[#F8FAFC]'
        } relative pt-[72px]`}
      >
        <div
          className={`h-full min-h-0 ${
            isChatView ? 'overflow-hidden p-0' : 'overflow-auto p-4 lg:p-6'
          }`}
        >
          {children}
        </div>
      </main>
    </div>
  );
};

interface NavItemProps {
  icon: LucideIcon;
  label: string;
  active: boolean;
  onClick: () => void;
  /** Tailwind classes for icon stroke color (e.g. text-indigo-600) */
  iconClass: string;
  /** Tailwind classes for active pill background (e.g. bg-indigo-50) */
  activePillClass: string;
}

const TopNavItem = ({ icon: Icon, label, active, onClick, iconClass, activePillClass }: NavItemProps) => (
  <button
    type="button"
    onClick={onClick}
    className={`h-9 px-3.5 flex items-center gap-2 rounded-full transition-all duration-200 text-sm font-medium border border-transparent ${
      active
        ? `${activePillClass} text-slate-800 shadow-sm ring-1 ring-black/[0.04]`
        : 'text-slate-600 hover:bg-white/70 hover:shadow-sm'
    }`}
  >
    <Icon strokeWidth={2} className={`w-[18px] h-[18px] shrink-0 ${iconClass}`} aria-hidden />
    <span className="text-slate-700">{label}</span>
  </button>
);

type DropdownAccent =
  | 'teal'
  | 'cyan'
  | 'orange'
  | 'rose'
  | 'violet'
  | 'amber'
  | 'slate'
  | 'emerald'
  | 'indigo'
  | 'sky'
  | 'blue'
  | 'fuchsia';

const DROPDOWN_ACCENT: Record<
  DropdownAccent,
  { halo: string; icon: string; activeBg: string; activeText: string; activeIcon: string }
> = {
  teal: {
    halo: 'bg-teal-500/15',
    icon: 'text-teal-600',
    activeBg: 'bg-teal-50',
    activeText: 'text-teal-900',
    activeIcon: 'text-teal-700',
  },
  cyan: {
    halo: 'bg-cyan-500/15',
    icon: 'text-cyan-600',
    activeBg: 'bg-cyan-50',
    activeText: 'text-cyan-900',
    activeIcon: 'text-cyan-700',
  },
  orange: {
    halo: 'bg-orange-500/15',
    icon: 'text-orange-600',
    activeBg: 'bg-orange-50',
    activeText: 'text-orange-950',
    activeIcon: 'text-orange-700',
  },
  rose: {
    halo: 'bg-rose-500/15',
    icon: 'text-rose-600',
    activeBg: 'bg-rose-50',
    activeText: 'text-rose-900',
    activeIcon: 'text-rose-700',
  },
  violet: {
    halo: 'bg-violet-500/15',
    icon: 'text-violet-600',
    activeBg: 'bg-violet-50',
    activeText: 'text-violet-900',
    activeIcon: 'text-violet-700',
  },
  amber: {
    halo: 'bg-amber-500/15',
    icon: 'text-amber-700',
    activeBg: 'bg-amber-50',
    activeText: 'text-amber-950',
    activeIcon: 'text-amber-800',
  },
  slate: {
    halo: 'bg-slate-500/12',
    icon: 'text-slate-600',
    activeBg: 'bg-slate-100',
    activeText: 'text-slate-900',
    activeIcon: 'text-slate-700',
  },
  emerald: {
    halo: 'bg-emerald-500/15',
    icon: 'text-emerald-600',
    activeBg: 'bg-emerald-50',
    activeText: 'text-emerald-900',
    activeIcon: 'text-emerald-700',
  },
  indigo: {
    halo: 'bg-indigo-500/15',
    icon: 'text-indigo-600',
    activeBg: 'bg-indigo-50',
    activeText: 'text-indigo-900',
    activeIcon: 'text-indigo-700',
  },
  sky: {
    halo: 'bg-sky-500/15',
    icon: 'text-sky-600',
    activeBg: 'bg-sky-50',
    activeText: 'text-sky-900',
    activeIcon: 'text-sky-700',
  },
  blue: {
    halo: 'bg-blue-500/15',
    icon: 'text-blue-600',
    activeBg: 'bg-blue-50',
    activeText: 'text-blue-900',
    activeIcon: 'text-blue-700',
  },
  fuchsia: {
    halo: 'bg-fuchsia-500/15',
    icon: 'text-fuchsia-600',
    activeBg: 'bg-fuchsia-50',
    activeText: 'text-fuchsia-900',
    activeIcon: 'text-fuchsia-700',
  },
};

const DropdownItem = ({
  icon: Icon,
  label,
  onClick,
  active,
  accent,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  active?: boolean;
  accent: DropdownAccent;
}) => {
  const a = DROPDOWN_ACCENT[accent];
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors text-left ${
        active
          ? `${a.activeBg} ${a.activeText} font-semibold`
          : 'text-slate-700 hover:bg-slate-50'
      }`}
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${a.halo} ${
          active ? a.activeIcon : a.icon
        }`}
      >
        <Icon strokeWidth={2} className="w-[18px] h-[18px]" aria-hidden />
      </span>
      <span>{label}</span>
    </button>
  );
};
