function trimTrailingSlashes(url: string): string {
  return url.replace(/\/+$/, '');
}

/**
 * Base da API.
 * - Em dev, sem `VITE_API_URL`: usa `/api` (proxy do Vite → backend), evitando "Failed to fetch"
 *   ao abrir o front por IP/LAN (localhost no .env apontaria para a máquina errada).
 * - Com `VITE_API_URL=/api` (Docker): mesmo comportamento; defina `VITE_PROXY_TARGET` no compose.
 */
const envApi = import.meta.env.VITE_API_URL as string | undefined;
export const API_URL: string =
  envApi != null && String(envApi).trim() !== ''
    ? trimTrailingSlashes(String(envApi))
    : import.meta.env.DEV
      ? '/api'
      : 'http://localhost:3000';

const envSocket = import.meta.env.VITE_SOCKET_URL as string | undefined;
/** Em dev, quando a API é `/api` (proxy Vite), o Socket.IO deve falar com o backend (ex.: :3000), não só com o :5173 — caso contrário o WS pode falhar se o proxy não subir o upgrade. */
const envDevBackendUrl = import.meta.env.VITE_DEV_BACKEND_URL as string | undefined;

/**
 * URL absoluta para o Socket.IO.
 * - Com `VITE_SOCKET_URL`: usa esse host (produção/Docker).
 * - Em dev com API relativa `/api`: conecta em `VITE_DEV_BACKEND_URL` ou `http://127.0.0.1:3000` (mesmo host do proxy em vite.config).
 * - Com `VITE_API_URL` absoluto: reutiliza a mesma origem do backend.
 */
export function getSocketIoUrl(): string | undefined {
  if (envSocket != null && String(envSocket).trim() !== '') {
    return trimTrailingSlashes(String(envSocket));
  }
  if (import.meta.env.DEV && API_URL.startsWith('/')) {
    if (envDevBackendUrl != null && String(envDevBackendUrl).trim() !== '') {
      return trimTrailingSlashes(String(envDevBackendUrl));
    }
    return 'http://127.0.0.1:3000';
  }
  return API_URL.startsWith('/') ? undefined : API_URL;
}

/** @deprecated Preferir `getSocketIoUrl()` no `io()`. Mantido para compatibilidade. */
export const SOCKET_URL: string = getSocketIoUrl() ?? '';

/** Dispara após atualizar o usuário logado (ex.: assinatura) para o CRM recarregar o `currentUser`. */
export const CRM_USER_UPDATED_EVENT = 'crm-user-updated';

/**
 * JWT inválido/expirado: limpa storage e avisa o `App` para voltar à tela de login.
 * Ouça com `window.addEventListener(NEOZAP_SESSION_EXPIRED_EVENT, () => setToken(null))`.
 */
export const NEOZAP_SESSION_EXPIRED_EVENT = 'neozap-session-expired';

export function notifySessionExpired(): void {
  try {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new CustomEvent(NEOZAP_SESSION_EXPIRED_EVENT));
}

/**
 * Dados fixos do recebedor PIX (opcional). Quando definidos, o CRM usa estes valores no envio
 * e o atendente pode deixar nome/chave vazios no modal (útil para uma única conta da empresa).
 * Ex.: VITE_PIX_RECEIVER_NAME="Bello Alimentos" VITE_PIX_RECEIVER_KEY="12345678000199" VITE_PIX_RECEIVER_KEY_TYPE=CNPJ
 */
export function getPixReceiverDefaults(): {
  name: string;
  key: string;
  keyType: string;
} | null {
  const name = String(import.meta.env.VITE_PIX_RECEIVER_NAME ?? '').trim();
  const key = String(import.meta.env.VITE_PIX_RECEIVER_KEY ?? '').trim();
  const keyType = String(import.meta.env.VITE_PIX_RECEIVER_KEY_TYPE ?? 'CPF').trim();
  if (!name || !key) return null;
  return { name, key, keyType: keyType || 'CPF' };
}

export function authHeaders(json = true): HeadersInit {
  const t = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null;
  const h: Record<string, string> = {};
  if (json) h['Content-Type'] = 'application/json';
  if (t) h['Authorization'] = `Bearer ${t}`;
  return h;
}

/** URL absoluta ou caminho servido pelo backend (ex.: /uploads/profile-photos/...). */
export function publicAssetUrl(path: string | null | undefined): string | null {
  if (path == null || path === '') return null;
  if (/^https?:\/\//i.test(path)) return path;
  if (path.startsWith('/')) return path;
  return `/${path}`;
}

