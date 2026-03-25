import { useContext, useEffect, useRef, useState } from 'react';
import { API_URL, authHeaders } from '../config';
import { CRMContext } from '../context/CRMContext';

function AvatarSkeleton({
  dim,
  className,
}: {
  dim: string;
  className: string;
}) {
  return (
    <div
      className={`${dim} shrink-0 rounded-full border border-slate-200/80 bg-gradient-to-br from-slate-200 to-slate-300 shadow-inner dark:border-slate-600 dark:from-slate-700 dark:to-slate-800 ${className}`}
      aria-hidden
    >
      <div className="h-full w-full animate-pulse rounded-full bg-slate-300/60 dark:bg-slate-600/50" />
    </div>
  );
}

/**
 * Tamanhos — padrão lista: `md` = h-10 w-10 (40px), como no WhatsApp / concorrência.
 * Sempre `rounded-full object-cover` na foto real ou no fallback Dicebear.
 */
const SIZE_CLASS = {
  xs: 'h-8 w-8 min-h-8 min-w-8 text-[10px]',
  sm: 'h-9 w-9 min-h-9 min-w-9 text-xs',
  md: 'h-10 w-10 min-h-10 min-w-10 text-sm',
  /** Cartão de detalhes do contato */
  lg: 'h-[120px] w-[120px] min-h-[120px] min-w-[120px] text-2xl',
} as const;

function initialsFromName(name: string) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function dicebearFallbackUrl(name: string) {
  const seed = encodeURIComponent(name || 'c');
  return `https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}&backgroundColor=b6e3f4,c0aede,d1d4f9`;
}

type Props = {
  name: string;
  /**
   * URL da foto (ex.: `pps.whatsapp.net`). Mesmo valor que a API envia em `profilePicUrl` / coluna `profile_pic_url` na tabela **`contact`**.
   */
  url?: string | null;
  /** Alias de `url` para quem preferir o nome do campo da API. */
  profilePicUrl?: string | null;
  /** JSON em snake_case (normalmente já unificado no CRMContext; aqui por segurança). */
  profile_pic_url?: string | null;
  contactId?: number;
  size?: keyof typeof SIZE_CLASS;
  className?: string;
};

/**
 * Sincronização de ativo dinâmico: prioriza `profile_pic_url` (API: profilePicUrl), típico `pps.whatsapp.net?oe=…`.
 * `onError` (403/expirado): pede URL nova no backend (Socket ou POST /chat/contacts/:id/refresh-profile-pic) e só então Dicebear / iniciais.
 */
export function ContactAvatar({
  name,
  url,
  profilePicUrl,
  profile_pic_url,
  contactId,
  size = 'md',
  className = '',
}: Props) {
  const crm = useContext(CRMContext);
  const socket = crm?.socket ?? null;

  const [remoteBroken, setRemoteBroken] = useState(false);
  const [dicebearBroken, setDicebearBroken] = useState(false);
  /** URL devolvida por refresh HTTP quando o Socket não está disponível. */
  const [refreshedUrl, setRefreshedUrl] = useState<string | null>(null);
  const [proactiveLoading, setProactiveLoading] = useState(false);
  const refreshRequested = useRef(false);
  const proactiveAttempted = useRef(false);

  const dim = SIZE_CLASS[size];
  const trimmed = String(url ?? profilePicUrl ?? profile_pic_url ?? '').trim();
  const fallback = dicebearFallbackUrl(name);

  useEffect(() => {
    setRemoteBroken(false);
    setDicebearBroken(false);
    setRefreshedUrl(null);
    setProactiveLoading(false);
    refreshRequested.current = false;
    proactiveAttempted.current = false;
  }, [trimmed, name, contactId]);

  /** Sem URL na lista: uma vez por contato, pede foto ao backend (espelha “buscar no WhatsApp”). */
  useEffect(() => {
    if (!contactId || contactId <= 0) return;
    if (trimmed.length > 0) return;
    if (proactiveAttempted.current) return;
    proactiveAttempted.current = true;

    const ac = new AbortController();
    setProactiveLoading(true);
    void fetch(`${API_URL}/chat/contacts/${contactId}/refresh-profile-pic`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({}),
      signal: ac.signal,
    })
      .then(async (r) => (r.ok ? r.json() : null))
      .then((data: { profilePicUrl?: string } | null) => {
        const next = data?.profilePicUrl?.trim();
        if (next) setRefreshedUrl(next);
      })
      .catch(() => undefined)
      .finally(() => setProactiveLoading(false));

    return () => {
      ac.abort();
      // StrictMode desmonta/remonta: permite nova tentativa de busca.
      proactiveAttempted.current = false;
    };
  }, [contactId, trimmed]);

  const effectiveRemote = (refreshedUrl ?? trimmed).trim();
  const useReal = effectiveRemote.length > 0 && !remoteBroken;
  /** Foto Meta primeiro; senão Dicebear. */
  const src = useReal ? effectiveRemote : fallback;
  const altLabel = String(name || 'Contato').trim() || 'Contato';

  const onImageError = () => {
    if (useReal) {
      if (contactId && !refreshRequested.current) {
        refreshRequested.current = true;
        if (socket?.connected) {
          socket.emit('requestAvatarRefresh', { contactId }, () => undefined);
        } else {
          void fetch(`${API_URL}/chat/contacts/${contactId}/refresh-profile-pic`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({}),
          })
            .then(async (r) => (r.ok ? r.json() : null))
            .then((data: { profilePicUrl?: string } | null) => {
              const next = data?.profilePicUrl?.trim();
              if (next && next !== trimmed) {
                setRefreshedUrl(next);
                setRemoteBroken(false);
              }
              refreshRequested.current = false;
            })
            .catch(() => {
              refreshRequested.current = false;
            });
        }
      }
      setRemoteBroken(true);
    } else {
      setDicebearBroken(true);
    }
  };

  if (dicebearBroken) {
    return (
      <div
        className={`${dim} flex shrink-0 items-center justify-center rounded-full border border-slate-200 bg-emerald-100 font-bold text-emerald-900 shadow-sm dark:border-slate-600 dark:bg-emerald-900/30 dark:text-emerald-100 ${className}`}
        title={name}
      >
        {initialsFromName(name)}
      </div>
    );
  }

  /** Bolinha (skeleton) enquanto o CRM tenta buscar a foto no WhatsMiau (sem URL ainda). */
  if (proactiveLoading && contactId && contactId > 0 && !useReal) {
    return (
      <div
        className={`${dim} shrink-0 ${className}`}
        title={name}
        aria-busy="true"
        aria-label={`Buscando foto de ${name}`}
      >
        <AvatarSkeleton dim="h-full w-full min-h-0 min-w-0 rounded-full" className="!shadow-none" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={altLabel}
      className={`${dim} shrink-0 rounded-full border border-slate-100 object-cover shadow-sm dark:border-slate-700 ${className}`}
      onError={onImageError}
    />
  );
}
