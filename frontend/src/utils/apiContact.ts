/**
 * Garante `contact.profilePicUrl` mesmo quando o JSON vem com `profile_pic_url` (snake_case).
 * Sem isso o ContactAvatar cai no Dicebear apesar da URL existir no payload.
 */
export function normalizeApiContact<T extends Record<string, unknown>>(contact: T | null | undefined): T {
  if (!contact || typeof contact !== 'object') return contact as unknown as T;
  const raw = contact.profilePicUrl ?? contact.profile_pic_url;
  const url = typeof raw === 'string' ? raw.trim() : '';
  if (!url) return { ...contact } as T;
  return { ...contact, profilePicUrl: url } as T;
}

export function normalizeApiConversation<T extends Record<string, unknown>>(conv: T | null | undefined): T {
  if (!conv || typeof conv !== 'object') return conv as unknown as T;
  const c = conv.contact;
  if (!c || typeof c !== 'object') return { ...conv } as T;
  return { ...conv, contact: normalizeApiContact(c as Record<string, unknown>) } as T;
}

export function normalizeApiConversationsList(data: unknown): unknown[] {
  if (!Array.isArray(data)) return [];
  return data.map((row) => normalizeApiConversation(row as Record<string, unknown>));
}

export function normalizeApiContactsList(data: unknown): unknown[] {
  if (!Array.isArray(data)) return [];
  return data.map((row) => normalizeApiContact(row as Record<string, unknown>));
}
