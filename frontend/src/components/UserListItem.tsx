import type { KeyboardEvent } from 'react';

export type UserListItemUser = {
  id: number;
  name: string;
  email: string;
  role: string;
  attendanceNickname?: string | null;
};

function roleLabel(role: string) {
  return role === 'admin' ? 'Administrador' : 'Atendente';
}

function initials(name: string, nickname?: string | null) {
  const s = (nickname || name || '?').trim();
  if (s.length >= 2) return s.slice(0, 2).toUpperCase();
  return s.slice(0, 1).toUpperCase() || '?';
}

type UserListItemProps = {
  user: UserListItemUser;
  /** Abre modal / edição do colaborador (área clicável total da linha). */
  onEditUser: (user: UserListItemUser) => void;
};

export function UserListItem({ user, onEditUser }: UserListItemProps) {
  const handleActivate = () => {
    onEditUser(user);
  };

  const onRowKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleActivate();
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleActivate}
      onKeyDown={onRowKeyDown}
      className="group py-4 border-t border-slate-100 flex items-center justify-between px-2 -mx-2 rounded-lg cursor-pointer hover:bg-slate-50 active:bg-slate-100 transition-all duration-200 ease-in-out outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2"
    >
      <div className="flex items-center gap-4 min-w-0 pointer-events-none">
        <div className="w-10 h-10 rounded-full bg-slate-200 text-slate-600 font-bold flex items-center justify-center text-sm shadow-inner uppercase shrink-0">
          {initials(user.name, user.attendanceNickname)}
        </div>
        <div className="flex flex-col min-w-0 text-left">
          <span className="text-sm font-bold text-slate-800 truncate group-hover:text-indigo-700 transition-colors">
            {user.name}
          </span>
          <span className="text-xs font-medium text-slate-500 truncate">
            {user.attendanceNickname || user.email}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0 pointer-events-none">
        {user.role === 'admin' && (
          <span className="bg-amber-100 text-amber-800 px-3 py-1 rounded-full text-xs font-bold shadow-sm hidden sm:inline">
            Administrador da conta
          </span>
        )}
        <span className="bg-slate-100 text-slate-700 px-4 py-1 rounded-full text-xs font-bold border border-slate-200">
          {roleLabel(user.role)}
        </span>
      </div>
    </div>
  );
}
