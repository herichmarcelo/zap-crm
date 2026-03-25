import { useCallback, useEffect, useRef, useState } from 'react';
import { Search, Plus, RefreshCw, X, ChevronDown } from 'lucide-react';
import { API_URL, authHeaders } from '../config';
import { UserListItem } from '../components/UserListItem';

type SystemUser = {
  id: number;
  name: string;
  email: string;
  role: string;
  phone?: string | null;
  attendanceNickname?: string | null;
  signatureEnabled?: boolean;
  publicProfileId?: string | null;
  createdAt?: string | null;
};

const ACCESS_PROFILES = [
  {
    id: 'admin' as const,
    label: 'Administrador',
    desc: 'Acesso completo. Permite alterar todas as configurações do sistema e visualizar todos os atendimentos, sem restrições.',
    apiRole: 'admin' as const,
  },
  {
    id: 'agent' as const,
    label: 'Atendente',
    desc: 'Acesso com limitações. Visualizar indicadores e configurações, e interagir com os atendimentos das equipes sob sua responsabilidade.',
    apiRole: 'agent' as const,
  },
  {
    id: 'agent_restricted' as const,
    label: 'Atendente restrito',
    desc: 'Acesso restrito ao módulo de atendimento. Sem visibilidade dos atendimentos de outros e sem acesso aos contatos da empresa.',
    apiRole: 'agent' as const,
  },
];

type AccessProfileId = (typeof ACCESS_PROFILES)[number]['id'];

export const Users = ({
  onOpenUserProfile,
}: {
  onOpenUserProfile?: (userId: number) => void;
}) => {
  const [users, setUsers] = useState<SystemUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const [newName, setNewName] = useState('');
  const [newAlias, setNewAlias] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newProfileId, setNewProfileId] = useState<AccessProfileId | null>(null);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createSaving, setCreateSaving] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/chat/agents`);
      const data = await res.json();
      setUsers(Array.isArray(data) ? data : []);
    } catch {
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const onDoc = (e: MouseEvent) => {
      const el = profileMenuRef.current;
      if (el && !el.contains(e.target as Node)) setProfileMenuOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [profileMenuOpen]);

  const openCreateDrawer = () => {
    setNewName('');
    setNewAlias('');
    setNewEmail('');
    setNewPhone('');
    setNewPassword('');
    setNewProfileId(null);
    setCreateError('');
    setProfileMenuOpen(false);
    setIsDrawerOpen(true);
  };

  const submitNewUser = async () => {
    setCreateError('');
    if (!newName.trim() || !newEmail.trim() || !newPassword.trim()) {
      setCreateError('Preencha nome, e-mail e senha.');
      return;
    }
    if (!newProfileId) {
      setCreateError('Selecione o perfil de acesso.');
      return;
    }
    const profile = ACCESS_PROFILES.find((p) => p.id === newProfileId);
    if (!profile) return;

    setCreateSaving(true);
    try {
      const res = await fetch(`${API_URL}/auth/users`, {
        method: 'POST',
        headers: authHeaders(true),
        body: JSON.stringify({
          name: newName.trim(),
          email: newEmail.trim(),
          password: newPassword,
          role: profile.apiRole,
          phone: newPhone.trim() || undefined,
          attendanceNickname: newAlias.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        message?: string | string[];
        error?: string;
      };
      if (!res.ok) {
        const fromApi =
          typeof data?.message === 'string'
            ? data.message
            : Array.isArray(data?.message)
              ? data.message.join(', ')
              : '';
        if (res.status === 403) {
          setCreateError(
            fromApi ||
              'Apenas usuários com perfil Administrador podem criar contas. Se você é o dono do sistema e entrou com o primeiro cadastro antigo, seu usuário pode estar como Atendente no banco — veja o README (promover para admin) ou faça logout/login após corrigir.',
          );
        } else {
          setCreateError(
            fromApi ||
              `Não foi possível criar o usuário (${res.status}).`,
          );
        }
        return;
      }
      setIsDrawerOpen(false);
      await loadUsers();
    } catch (e) {
      const hint =
        API_URL.startsWith('/')
          ? ' Verifique se o backend está rodando e se o proxy Vite (VITE_PROXY_TARGET) aponta para ele.'
          : ` Confirme se a API em ${API_URL} está acessível a partir do navegador (firewall, URL em VITE_API_URL).`;
      const msg = e instanceof Error ? e.message : String(e);
      setCreateError(
        msg.includes('Failed to fetch') || msg === 'NetworkError when attempting to fetch resource.'
          ? `Não foi possível conectar à API.${hint}`
          : `Erro ao criar usuário: ${msg}`,
      );
    } finally {
      setCreateSaving(false);
    }
  };

  const selectedProfileLabel =
    newProfileId == null
      ? null
      : ACCESS_PROFILES.find((p) => p.id === newProfileId)?.label ?? null;

  const handleOpenProfile = (u: SystemUser) => {
    onOpenUserProfile?.(u.id);
  };

  return (
    <div className="flex flex-col h-full bg-white relative animate-in fade-in duration-500">
      <div className="px-8 py-6 border-b border-slate-200 shrink-0 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black text-slate-800 tracking-tight">Usuários</h1>
          <p className="text-sm text-slate-500 font-medium">
            {users.length} usuário{users.length !== 1 ? 's' : ''} no sistema
          </p>
        </div>
      </div>

      <div className="px-8 py-4 border-b border-slate-200 shrink-0 flex items-center justify-between bg-white">
        <div className="flex items-center gap-4 flex-1">
          <div className="relative w-72">
            <input
              type="text"
              placeholder="Pesquisar"
              className="w-full h-10 pl-4 pr-10 rounded-full border border-slate-300 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all text-sm placeholder:text-slate-400"
            />
            <Search className="w-4 h-4 text-slate-400 absolute right-4 top-3" />
          </div>
          <div className="h-10 px-4 rounded-full border border-slate-300 flex items-center gap-2 text-sm text-slate-500 w-64 bg-white cursor-pointer hover:bg-slate-50 transition-colors">
            <span className="font-medium">Perfil:</span>
            <div className="flex-1" />
          </div>
        </div>

        <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={openCreateDrawer}
              className="h-10 px-6 bg-indigo-600 hover:bg-indigo-700 active:scale-95 transition-all text-white rounded-full font-bold text-sm shadow-sm flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> Novo
            </button>
          <button
            type="button"
            onClick={() => loadUsers()}
            className="w-10 h-10 flex items-center justify-center border border-slate-300 rounded-full text-slate-500 hover:bg-slate-50 hover:text-slate-800 active:scale-95 transition-all"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto bg-white p-8">
        {loading ? (
          <p className="text-sm text-slate-500">Carregando…</p>
        ) : (
          <div className="flex flex-col gap-0 border-b border-slate-100">
            {users.map((user) => (
              <UserListItem key={user.id} user={user} onEditUser={handleOpenProfile} />
            ))}
          </div>
        )}
      </div>

      {isDrawerOpen && (
        <>
          <div
            className="absolute inset-0 bg-slate-900/20 backdrop-blur-sm z-40 transition-opacity"
            onClick={() => setIsDrawerOpen(false)}
            aria-hidden
          />
          <div
            className="absolute top-0 right-0 h-full w-[450px] bg-white shadow-2xl z-50 flex flex-col animate-in slide-in-from-right duration-300"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="h-16 flex items-center justify-end px-6 relative shrink-0">
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-500 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-auto px-10 pb-10">
              <h2 className="text-xl font-bold text-slate-800 tracking-tight mb-8">
                Informações do usuário
              </h2>

              <form
                className="flex flex-col gap-6"
                onSubmit={(e) => {
                  e.preventDefault();
                  void submitNewUser();
                }}
              >
                {createError ? (
                  <div className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-100 rounded-lg px-3 py-2">
                    {createError}
                  </div>
                ) : null}

                <div className="flex flex-col gap-2">
                  <label className="text-sm font-bold text-slate-700">Nome *</label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="h-11 border border-slate-300 rounded-lg px-4 focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 outline-none transition-all text-sm"
                    autoComplete="name"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label className="text-sm font-bold text-slate-700">Apelido</label>
                  <input
                    type="text"
                    value={newAlias}
                    onChange={(e) => setNewAlias(e.target.value)}
                    className="h-11 border border-slate-300 rounded-lg px-4 focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 outline-none transition-all text-sm"
                    placeholder="Usado na assinatura das mensagens"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label className="text-sm font-bold text-slate-700">E-mail *</label>
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="h-11 border border-slate-300 rounded-lg px-4 focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 outline-none transition-all text-sm"
                    autoComplete="email"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label className="text-sm font-bold text-slate-700">Senha *</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="h-11 border border-slate-300 rounded-lg px-4 focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 outline-none transition-all text-sm"
                    autoComplete="new-password"
                    minLength={4}
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label className="text-sm font-bold text-slate-700">Telefone</label>
                  <input
                    type="tel"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="h-11 border border-slate-300 rounded-lg px-4 focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 outline-none transition-all text-sm"
                    autoComplete="tel"
                  />
                </div>

                <div className="flex flex-col gap-2 relative z-20" ref={profileMenuRef}>
                  <label className="text-sm font-bold text-slate-700">Perfil de acesso *</label>

                  <button
                    type="button"
                    onClick={() => setProfileMenuOpen((o) => !o)}
                    className={`h-11 border rounded-lg px-4 flex items-center justify-between text-left transition-colors w-full ${
                      profileMenuOpen
                        ? 'border-indigo-500 ring-2 ring-indigo-100'
                        : 'border-slate-300 hover:border-slate-400'
                    }`}
                  >
                    <span className={selectedProfileLabel ? 'text-slate-800 text-sm' : 'text-slate-400 text-sm'}>
                      {selectedProfileLabel || 'Selecione o perfil de acesso'}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${profileMenuOpen ? 'rotate-180' : ''}`}
                    />
                  </button>

                  {profileMenuOpen && (
                    <div className="absolute left-0 top-full mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-xl z-[60] flex flex-col py-1 max-h-[min(70vh,320px)] overflow-y-auto">
                      {ACCESS_PROFILES.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setNewProfileId(p.id);
                            setProfileMenuOpen(false);
                          }}
                          className={`text-left px-4 py-3 border-b border-slate-100 last:border-0 transition-colors ${
                            newProfileId === p.id ? 'bg-indigo-50' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="font-bold text-slate-800 text-sm mb-1 flex items-center gap-2">
                            {p.label}
                            {newProfileId === p.id ? (
                              <span className="text-[10px] font-bold text-indigo-600 uppercase">Selecionado</span>
                            ) : null}
                          </div>
                          <div className="text-xs text-slate-500 leading-relaxed">{p.desc}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </form>
            </div>

            <div className="p-6 border-t border-slate-100 flex justify-end gap-2 bg-white shrink-0">
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                className="px-5 py-2.5 rounded-full font-bold text-sm border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={createSaving}
                onClick={() => void submitNewUser()}
                className="px-8 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-full font-bold text-sm transition-all focus:ring-4 focus:ring-indigo-100 active:scale-95 shadow-sm"
              >
                {createSaving ? 'Salvando…' : 'Salvar'}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
