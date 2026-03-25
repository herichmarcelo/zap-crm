/**
 * Metadados do remetente em mensagens enviadas pelo CRM (persistidos em `senderMetadataJson`).
 */
export type MessageOriginType = 'human' | 'bot';

export interface MessageSenderMetadata {
  sender_name?: string;
  sender_role?: string;
  source?: string;
  origin_type?: MessageOriginType;
}

export function parseSenderMetadataJson(raw: string | null | undefined): MessageSenderMetadata | null {
  if (raw == null || raw === '') return null;
  try {
    const o = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return o && typeof o === 'object' ? (o as MessageSenderMetadata) : null;
  } catch {
    return null;
  }
}

export function isBotOutboundMeta(meta: MessageSenderMetadata | null | undefined): boolean {
  if (!meta) return false;
  if (meta.origin_type === 'bot') return true;
  const s = String(meta.source || '').toLowerCase();
  return (
    s.includes('chatbot') ||
    s.includes('crm_chatbot') ||
    s.includes('automatic') ||
    s.includes('_ia')
  );
}
