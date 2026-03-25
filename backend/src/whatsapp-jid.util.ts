/**
 * Normaliza o identificador guardado em `Contact.phone`:
 * - Grupos: JID completo em minúsculas (ex: `120363...@g.us`).
 * - Canais/Newsletters: JID completo (ex: `120363...@newsletter`).
 * - DM: apenas o usuário local (número), compatível com sendText que já manda só dígitos.
 */
export function contactPhoneFromRemoteJid(remoteJid: string): string {
  const jid = String(remoteJid || '')
    .trim()
    .toLowerCase();
  if (!jid) return '';
  if (jid.endsWith('@g.us')) return jid;
  if (jid.endsWith('@newsletter')) return jid;
  const at = jid.indexOf('@');
  if (at === -1) return jid.replace(/\D/g, '') || jid;
  return jid.slice(0, at).replace(/\D/g, '') || jid.slice(0, at);
}

/** JID completo para APIs que exigem remoteJid (reações, etc.). */
export function remoteJidFromStoredPhone(phone: string): string {
  const p = String(phone || '').trim();
  if (!p) return p;
  if (p.includes('@')) return p.toLowerCase();
  return `${p.replace(/\D/g, '')}@s.whatsapp.net`;
}

/**
 * Garante código de país em números guardados só com DDD+número (ex.: BR 11 dígitos → prefixo 55).
 * Grupos/canais (JID com `@`) não são alterados.
 */
export function normalizePhoneDigitsForWhatsApp(phone: string, defaultCountryDigits = '55'): string {
  const p = String(phone || '').trim();
  if (!p) return p;
  if (p.includes('@')) return p;
  const cc = String(defaultCountryDigits || '55').replace(/\D/g, '') || '55';
  let d = p.replace(/\D/g, '');
  if ((d.length === 10 || d.length === 11) && !d.startsWith(cc)) {
    d = cc + d;
  }
  return d;
}

/** Campo `number` do sendText / envio — grupos precisam do JID completo. */
export function whatsappSendNumberFromStoredPhone(phone: string): string {
  const p = String(phone || '').trim();
  if (p.includes('@')) return p.toLowerCase();
  return p.replace(/\D/g, '') || p;
}

const PPS_HOST = 'pps.whatsapp.net';

/** URL de thumb de perfil hospedada na CDN oficial da Meta. */
export function isPpsWhatsAppProfilePicUrl(s: string | undefined | null): boolean {
  const u = String(s ?? '').trim();
  return u.startsWith('http') && u.toLowerCase().includes(PPS_HOST);
}

/**
 * Extrai URL de foto de perfil a partir de payloads Baileys / Evolution / WhatsMiau.
 * Varredura profunda (objetos e arrays), com proteção a ciclos.
 *
 * Critério: só retorna se a string começar com `http` e contiver `pps.whatsapp.net`.
 */
export function pickProfilePicUrl(src: unknown): string | undefined {
  return pickProfilePicUrlDeep(src, 0, new WeakSet<object>());
}

const PREFERRED_KEYS = [
  'picture',
  'profilePicUrl',
  'profilePictureUrl',
  'profilePicture',
  'imgUrl',
  'imageUrl',
  'url',
  'profileImageUrl',
  'avatar',
  'picUrl',
] as const;

function pickProfilePicUrlDeep(
  src: unknown,
  depth: number,
  seen: WeakSet<object>,
): string | undefined {
  if (depth > 10) return undefined;
  if (src == null) return undefined;

  if (typeof src === 'string') {
    return isPpsWhatsAppProfilePicUrl(src) ? src.trim() : undefined;
  }

  if (typeof src !== 'object') return undefined;

  if (seen.has(src as object)) return undefined;
  seen.add(src as object);

  const obj = src as Record<string, unknown>;

  for (const k of PREFERRED_KEYS) {
    const v = obj[k];
    if (typeof v === 'string' && isPpsWhatsAppProfilePicUrl(v)) return v.trim();
  }

  for (const k of PREFERRED_KEYS) {
    const v = obj[k];
    const found = pickProfilePicUrlDeep(v, depth + 1, seen);
    if (found) return found;
  }

  for (const k of Object.keys(obj)) {
    if ((PREFERRED_KEYS as readonly string[]).includes(k)) continue;
    const v = obj[k];
    if (typeof v === 'string' && isPpsWhatsAppProfilePicUrl(v)) return v.trim();
  }

  for (const k of Object.keys(obj)) {
    const v = obj[k];
    if (Array.isArray(v)) {
      for (const item of v) {
        const found = pickProfilePicUrlDeep(item, depth + 1, seen);
        if (found) return found;
      }
    } else {
      const found = pickProfilePicUrlDeep(v, depth + 1, seen);
      if (found) return found;
    }
  }

  return undefined;
}
