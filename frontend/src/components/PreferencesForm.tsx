import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { API_URL, authHeaders, CRM_USER_UPDATED_EVENT, publicAssetUrl } from '../config';
import { useCRM } from '../context/CRMContext';
import { Avatar } from './Avatar';

type PreferencesFormProps = {
  open: boolean;
  onClose: () => void;
  /** Chamado após salvar perfil ou só senha com sucesso */
  onSaved?: () => void;
};

export function PreferencesForm({ open, onClose, onSaved }: PreferencesFormProps) {
  const { currentUser } = useCRM() as { currentUser: Record<string, unknown> | null };
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [attendanceNickname, setAttendanceNickname] = useState('');
  const [signatureEnabled, setSignatureEnabled] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !currentUser) return;
    setName(String(currentUser.name ?? ''));
    setEmail(String(currentUser.email ?? ''));
    setPhone(String(currentUser.phone ?? ''));
    setAttendanceNickname(String(currentUser.attendanceNickname ?? ''));
    setSignatureEnabled(Boolean(currentUser.signatureEnabled));
    const pu = (currentUser.photoUrl as string | null) ?? null;
    setPhotoUrl(pu);
    setPreview(null);
    setFile(null);
    setRemovePhoto(false);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setError(null);
    setSuccess(null);
  }, [open, currentUser]);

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

  const persistUser = (data: Record<string, unknown>) => {
    const merged = { ...JSON.parse(localStorage.getItem('user') || '{}'), ...data };
    localStorage.setItem('user', JSON.stringify(merged));
    window.dispatchEvent(new CustomEvent(CRM_USER_UPDATED_EVENT));
  };

  const handleSaveAll = async () => {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const wantsMultipart = Boolean(file) || removePhoto;
      if (wantsMultipart) {
        const fd = new FormData();
        fd.append('name', name.trim());
        fd.append('phone', phone.trim());
        fd.append('attendanceNickname', attendanceNickname.trim());
        fd.append('signatureEnabled', signatureEnabled ? 'true' : 'false');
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
        const data = await res.json();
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
          }),
        });
        if (!res.ok) {
          const t = await res.text().catch(() => '');
          throw new Error(t || `Erro ${res.status}`);
        }
        const data = await res.json();
        persistUser(data);
        setPhotoUrl((data.photoUrl as string | null) ?? null);
        setRemovePhoto(false);
      }

      const wantsPwd = Boolean(newPassword || currentPassword);
      if (wantsPwd) {
        if (!currentPassword) {
          throw new Error('Informe a senha atual para alterar a senha.');
        }
        if (newPassword.length < 4) {
          throw new Error('A nova senha deve ter pelo menos 4 caracteres.');
        }
        if (newPassword !== confirmPassword) {
          throw new Error('A confirmação da nova senha não confere.');
        }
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

      setSuccess(wantsPwd ? 'Alterações e senha salvos.' : 'Dados salvos.');
      if (preview) {
        URL.revokeObjectURL(preview);
        setPreview(null);
      }
      setFile(null);
      onSaved?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha ao salvar.');
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-lg max-h-[90vh] overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col animate-in zoom-in-95 duration-200"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/80">
          <h2 className="text-lg font-black text-slate-800 tracking-tight">Preferências</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition-colors"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4 space-y-6">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</div>
          )}
          {success && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 font-semibold">
              {success}
            </div>
          )}

          {/* Foto */}
          <section>
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-3">Foto de perfil</h3>
            <div className="flex items-center gap-4">
              <Avatar name={name || email || 'U'} photoUrl={removePhoto ? null : displayPhoto} size={72} />
              <div className="flex flex-col gap-2">
                <label className="inline-flex">
                  <span className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold cursor-pointer transition-colors">
                    Enviar imagem
                  </span>
                  <input type="file" accept="image/jpeg,image/png,image/gif,image/webp" className="hidden" onChange={handlePickFile} />
                </label>
                {(file || (photoUrl && !removePhoto)) && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="text-left text-sm font-semibold text-rose-600 hover:text-rose-800"
                  >
                    Remover foto
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Dados */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wide">Dados básicos</h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nome completo</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-11 rounded-lg border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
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
                className="w-full h-11 rounded-lg border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Apelido (assinatura)</label>
              <input
                value={attendanceNickname}
                onChange={(e) => setAttendanceNickname(e.target.value)}
                className="w-full h-11 rounded-lg border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
              />
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={signatureEnabled}
                onChange={(e) => setSignatureEnabled(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span className="text-sm font-medium text-slate-700">Usar assinatura nas mensagens</span>
            </label>
          </section>

          {/* Segurança */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wide">Segurança</h3>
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
          </section>
        </div>

        <div className="flex justify-end gap-2 px-5 py-4 border-t border-slate-100 bg-white shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveAll()}
            className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold px-6 py-2 rounded-lg transition-all"
          >
            {saving ? 'Salvando…' : 'Salvar alterações'}
          </button>
        </div>
      </div>
    </div>
  );
}
