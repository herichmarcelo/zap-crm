import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { API_URL, authHeaders, CRM_USER_UPDATED_EVENT, publicAssetUrl } from '../../config';
import { useCRM } from '../../context/CRMContext';
import { Avatar } from '../../components/Avatar';

type TeamRow = { id: number; name: string; isDefault?: boolean };

type ProfilePayload = {
  id: number;
  name: string;
  email: string;
  role: string;
  phone?: string;
  attendanceNickname?: string;
  signatureEnabled?: boolean;
  photoUrl?: string | null;
  publicProfileId?: string | null;
  createdAt?: string | null;
  /** Equipes N:N (fonte de verdade no backend). */
  teams?: { id: number; name: string }[];
  /** Primeira equipe (compatibilidade). */
  team?: { id: number; name: string } | null;
};

function teamIdsFromProfile(data: ProfilePayload): number[] {
  if (Array.isArray(data.teams) && data.teams.length) {
    return [...new Set(data.teams.map((t) => t.id).filter((id) => Number.isFinite(id)))];
  }
  if (data.team?.id != null) return [data.team.id];
  return [];
}

function getStoredUserId(): number | undefined {
  try {
    return JSON.parse(localStorage.getItem('user') || '{}')?.id as number | undefined;
  } catch {
    return undefined;
  }
}

type SettingsProfilePageProps = {
  /** null = usuário logado; caso contrário, edição por admin */
  targetUserId: number | null;
  onBack: () => void;
};

export function SettingsProfilePage({ targetUserId, onBack }: SettingsProfilePageProps) {
  const { currentUser } = useCRM() as { currentUser: Record<string, unknown> | null };
  const selfId = getStoredUserId();
  const isSelf = targetUserId == null || targetUserId === selfId;
  const isAdmin = String(currentUser?.role ?? '') === 'admin';

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [profile, setProfile] = useState<ProfilePayload | null>(null);
  const [teams, setTeams] = useState<TeamRow[]>([]);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [attendanceNickname, setAttendanceNickname] = useState('');
  const [signatureEnabled, setSignatureEnabled] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  /** IDs das equipes selecionadas (N:N). */
  const [selectedTeamIds, setSelectedTeamIds] = useState<number[]>([]);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const loadTeams = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/chat/teams`, { headers: authHeaders(false) });
      if (!res.ok) return;
      const data = (await res.json()) as TeamRow[];
      setTeams(Array.isArray(data) ? data : []);
    } catch {
      setTeams([]);
    }
  }, []);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const id = targetUserId ?? selfId;
      if (id == null) throw new Error('Sessão inválida');

      if (targetUserId != null && targetUserId !== selfId && !isAdmin) {
        throw new Error('Sem permissão para visualizar este perfil.');
      }

      const url =
        isSelf || targetUserId === selfId
          ? `${API_URL}/auth/me`
          : `${API_URL}/auth/users/${targetUserId}`;

      const res = await fetch(url, { headers: authHeaders(false) });
      if (!res.ok) throw new Error('Não foi possível carregar o perfil.');
      const data = (await res.json()) as ProfilePayload;
      setProfile(data);
      setSelectedTeamIds(teamIdsFromProfile(data));
      setName(data.name ?? '');
      setEmail(data.email ?? '');
      setPhone(String(data.phone ?? ''));
      setAttendanceNickname(String(data.attendanceNickname ?? ''));
      setSignatureEnabled(Boolean(data.signatureEnabled));
      setPhotoUrl(data.photoUrl ?? null);
      setPreview(null);
      setFile(null);
      setRemovePhoto(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await loadTeams();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao carregar');
    } finally {
      setLoading(false);
    }
  }, [targetUserId, selfId, isAdmin, isSelf, loadTeams]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const persistUser = (data: Record<string, unknown>) => {
    if (!isSelf) return;
    const merged = { ...JSON.parse(localStorage.getItem('user') || '{}'), ...data };
    localStorage.setItem('user', JSON.stringify(merged));
    window.dispatchEvent(new CustomEvent(CRM_USER_UPDATED_EVENT));
  };

  const displayPhoto = preview ?? publicAssetUrl(photoUrl);

  const handlePickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!/^image\/(jpeg|png|gif|webp)$/i.test(f.type)) {
      setError('Use JPEG, PNG, GIF ou WebP.');
      return;
    }
    setFile(f);
    setRemovePhoto(false);
    setPreview(URL.createObjectURL(f));
    setError(null);
  };

  const handleRemovePhoto = () => {
    setFile(null);
    setPreview(null);
    setRemovePhoto(true);
    setPhotoUrl(null);
  };

  const canEditTeams = isSelf || isAdmin;

  const toggleTeamId = (id: number) => {
    setSelectedTeamIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].sort((a, b) => a - b),
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      if (isSelf) {
        const wantsMultipart = Boolean(file) || removePhoto;
        if (wantsMultipart) {
          const fd = new FormData();
          fd.append('name', name.trim());
          fd.append('phone', phone.trim());
          fd.append('attendanceNickname', attendanceNickname.trim());
          fd.append('signatureEnabled', signatureEnabled ? 'true' : 'false');
          fd.append('teamIds', JSON.stringify(selectedTeamIds));
          if (file) fd.append('photo', file);
          if (removePhoto) fd.append('removePhoto', 'true');
          const res = await fetch(`${API_URL}/profile`, {
            method: 'PATCH',
            headers: authHeaders(false),
            body: fd,
          });
          if (!res.ok) {
            const t = await res.text().catch(() => '');
            throw new Error(t || `Erro ${res.status}`);
          }
          const data = (await res.json()) as ProfilePayload;
          setProfile((p) => (p ? { ...p, ...data } : p));
          setSelectedTeamIds(teamIdsFromProfile(data));
          persistUser(data);
          setPhotoUrl((data.photoUrl as string | null) ?? null);
          setRemovePhoto(false);
        } else {
          const res = await fetch(`${API_URL}/profile`, {
            method: 'PATCH',
            headers: authHeaders(),
            body: JSON.stringify({
              name: name.trim(),
              phone: phone.trim(),
              attendanceNickname: attendanceNickname.trim(),
              signatureEnabled,
              teamIds: selectedTeamIds,
            }),
          });
          if (!res.ok) {
            const t = await res.text().catch(() => '');
            throw new Error(t || `Erro ${res.status}`);
          }
          const data = (await res.json()) as ProfilePayload;
          setProfile((p) => (p ? { ...p, ...data } : p));
          setSelectedTeamIds(teamIdsFromProfile(data));
          persistUser(data);
          setPhotoUrl((data.photoUrl as string | null) ?? null);
        }

        const wantsPwd = Boolean(newPassword || currentPassword);
        if (wantsPwd) {
          if (!currentPassword) throw new Error('Informe a senha atual para alterar a senha.');
          if (newPassword.length < 4) throw new Error('A nova senha deve ter pelo menos 4 caracteres.');
          if (newPassword !== confirmPassword) throw new Error('A confirmação da nova senha não confere.');
          const res = await fetch(`${API_URL}/change-password`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({ currentPassword, newPassword }),
          });
          if (!res.ok) {
            const t = await res.text().catch(() => '');
            throw new Error(t || 'Senha atual incorreta ou erro no servidor.');
          }
          setCurrentPassword('');
          setNewPassword('');
          setConfirmPassword('');
        }

        if (preview) {
          URL.revokeObjectURL(preview);
          setPreview(null);
        }
        setFile(null);
        setSuccess(wantsPwd ? 'Alterações e senha salvos.' : 'Dados salvos.');
      } else {
        if (!targetUserId || !isAdmin) throw new Error('Sem permissão.');
        const res = await fetch(`${API_URL}/auth/users/${targetUserId}`, {
          method: 'PATCH',
          headers: authHeaders(),
          body: JSON.stringify({
            name: name.trim(),
            phone: phone.trim(),
            attendanceNickname: attendanceNickname.trim(),
            signatureEnabled,
            teamIds: selectedTeamIds,
          }),
        });
        if (!res.ok) {
          const t = await res.text().catch(() => '');
          throw new Error(t || 'Falha ao salvar');
        }
        const data = (await res.json()) as ProfilePayload;
        setProfile(data);
        setSelectedTeamIds(teamIdsFromProfile(data));
        setSuccess('Colaborador atualizado.');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha ao salvar.');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !profile) {
    return (
      <div className="flex items-center justify-center min-h-[40vh] text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto pb-24 animate-in fade-in duration-300">
      <div className="flex items-center gap-3 mb-8">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-sm font-bold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar
        </button>
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            {isSelf ? 'Meu perfil' : 'Perfil do colaborador'}
          </h1>
          {!isSelf && profile && (
            <p className="text-sm text-slate-500 mt-0.5">{profile.email}</p>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>
      )}
      {success && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
          {success}
        </div>
      )}

      {/* Topo — avatar + nome */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-6 mb-10 pb-10 border-b border-slate-200">
        <Avatar name={name || email || 'U'} photoUrl={isSelf ? (removePhoto ? null : displayPhoto) : publicAssetUrl(photoUrl)} size={96} />
        <div className="flex-1 min-w-0">
          <p className="text-lg font-bold text-slate-900 truncate">{name || '—'}</p>
          <p className="text-sm text-slate-500 truncate">{email}</p>
          {isSelf && (
            <div className="mt-3 flex flex-wrap gap-2">
              <label className="inline-flex">
                <span className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold cursor-pointer transition-colors">
                  Alterar foto
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  className="hidden"
                  onChange={handlePickFile}
                />
              </label>
              {(file || (photoUrl && !removePhoto)) && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="text-sm font-semibold text-rose-600 hover:text-rose-800"
                >
                  Remover foto
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="space-y-10">
        <section>
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">Dados básicos</h2>
          <div className="grid gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nome completo</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={!isSelf && !isAdmin}
                className="w-full h-11 rounded-lg border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600 disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">E-mail</label>
              <input
                value={email}
                readOnly
                className="w-full h-11 rounded-lg border border-slate-100 bg-slate-50 px-3 text-sm text-slate-500 cursor-not-allowed"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Telefone</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={!isSelf && !isAdmin}
                className="w-full h-11 rounded-lg border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600 disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Apelido de assinatura</label>
              <input
                value={attendanceNickname}
                onChange={(e) => setAttendanceNickname(e.target.value)}
                disabled={!isSelf && !isAdmin}
                className="w-full h-11 rounded-lg border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600 disabled:bg-slate-50"
              />
            </div>
            {(isSelf || isAdmin) && (
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={signatureEnabled}
                  onChange={(e) => setSignatureEnabled(e.target.checked)}
                  disabled={!isSelf && !isAdmin}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span className="text-sm font-medium text-slate-700">Usar assinatura nas mensagens</span>
              </label>
            )}
          </div>
        </section>

        {isSelf && (
          <section>
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">Segurança</h2>
            <div className="grid gap-4 max-w-lg">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Senha atual</label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                  className="w-full h-11 rounded-lg border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Nova senha</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  className="w-full h-11 rounded-lg border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Confirmar nova senha</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  className="w-full h-11 rounded-lg border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                />
              </div>
            </div>
          </section>
        )}

        {(isSelf || isAdmin) && (
          <section>
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">
              {isSelf ? 'Minhas equipes' : 'Equipes do colaborador'}
            </h2>
            <p className="text-sm text-slate-500 mb-4">
              Marque em quais equipes você participa. A associação é salva no banco (tabela{' '}
              <code className="text-xs bg-slate-100 px-1 rounded">users_teams_team</code>). Administradores
              do sistema continuam com papel de <span className="font-semibold text-slate-700">Supervisor</span>{' '}
              nas equipes em que estiverem vinculados.
            </p>
            <ul className="rounded-xl border border-slate-200 divide-y divide-slate-100 bg-white">
              {teams.length === 0 ? (
                <li className="px-4 py-6 text-sm text-slate-500">Nenhuma equipe cadastrada no sistema.</li>
              ) : (
                teams.map((t) => {
                  const checked = selectedTeamIds.includes(t.id);
                  const badgeSupervisor = checked && profile?.role === 'admin';
                  return (
                    <li key={t.id} className="flex items-center justify-between gap-3 px-4 py-3">
                      <label className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleTeamId(t.id)}
                          disabled={!canEditTeams}
                          className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 shrink-0"
                        />
                        <span className="text-sm font-medium text-slate-800 truncate">{t.name}</span>
                      </label>
                      <div className="flex rounded-lg border border-slate-200 overflow-hidden text-[10px] font-bold shrink-0">
                        <span
                          className={`px-2 py-1 ${checked && !badgeSupervisor ? 'bg-sky-100 text-sky-900' : 'bg-slate-50 text-slate-400'}`}
                        >
                          Usuário
                        </span>
                        <span
                          className={`px-2 py-1 ${badgeSupervisor ? 'bg-violet-100 text-violet-900' : 'bg-slate-50 text-slate-400'}`}
                        >
                          Supervisor
                        </span>
                      </div>
                    </li>
                  );
                })
              )}
            </ul>
          </section>
        )}
      </div>

      <div className="fixed bottom-0 left-0 right-0 lg:left-[0] border-t border-slate-200 bg-white/95 backdrop-blur py-4 px-6 flex justify-end gap-3 z-40">
        <button
          type="button"
          onClick={onBack}
          className="px-6 py-3 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-sm font-bold transition-colors"
        >
          Cancelar
        </button>
        <button
          type="button"
          disabled={saving || (!isSelf && !isAdmin)}
          onClick={() => void handleSave()}
          className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-lg px-8 py-3 transition-all shadow-md"
        >
          {saving ? 'Salvando…' : 'Salvar'}
        </button>
      </div>
    </div>
  );
}
