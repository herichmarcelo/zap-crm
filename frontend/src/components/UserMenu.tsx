import { useEffect, useRef, useState, type ComponentType } from 'react';
import {
  User as UserIcon,
  SlidersHorizontal,
  RefreshCw,
  HelpCircle,
  LogOut,
  ChevronDown,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { useCRM } from '../context/CRMContext';

type UserMenuProps = {
  onLogout?: () => void;
  /** Meu perfil (página dedicada) */
  onOpenProfile?: () => void;
  /** Configurações da empresa */
  onOpenCompanySettings?: () => void;
};

export function UserMenu({ onLogout, onOpenProfile, onOpenCompanySettings }: UserMenuProps) {
  const { currentUser } = useCRM() as { currentUser: Record<string, unknown> | null };
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const name = String(currentUser?.name ?? 'Colaborador');
  const email = String(currentUser?.email ?? '');
  const photoUrl = (currentUser?.photoUrl as string | null) ?? null;

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const clearCache = async () => {
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      /* ignore */
    }
    setOpen(false);
    alert('Cache do navegador limpo para este site.');
  };

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full hover:bg-slate-100 transition-colors border border-transparent hover:border-slate-200"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <Avatar name={name} photoUrl={photoUrl} size={36} rounded="full" />
        <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+8px)] w-[min(100vw-2rem,280px)] rounded-2xl border border-slate-200/80 bg-white shadow-xl shadow-slate-200/50 py-2 z-[120] animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="px-4 py-3 border-b border-slate-100">
            <p className="text-sm font-bold text-slate-800 truncate">{name}</p>
            <p className="text-xs text-slate-500 truncate">{email}</p>
          </div>

          <MenuBtn
            icon={UserIcon}
            label="Perfil"
            onClick={() => {
              setOpen(false);
              onOpenProfile?.();
            }}
          />
          <MenuBtn
            icon={SlidersHorizontal}
            label="Preferências"
            onClick={() => {
              setOpen(false);
              onOpenCompanySettings?.();
            }}
          />
          <MenuBtn icon={RefreshCw} label="Limpar cache" onClick={() => void clearCache()} />
          <MenuBtn
            icon={HelpCircle}
            label="Preciso de ajuda"
            onClick={() => {
              setOpen(false);
              window.open('mailto:suporte@neozap.com?subject=Suporte%20NeoZap%20CRM', '_blank', 'noopener,noreferrer');
            }}
          />

          <div className="h-px bg-slate-100 my-1" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onLogout?.();
            }}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-sm font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
          >
            <LogOut className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
            Sair
          </button>
        </div>
      )}
    </div>
  );
}

function MenuBtn({
  icon: Icon,
  label,
  onClick,
}: {
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
    >
      <Icon className="w-[18px] h-[18px] text-slate-500 shrink-0" strokeWidth={2} />
      {label}
    </button>
  );
}
