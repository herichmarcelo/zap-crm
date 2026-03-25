/**
 * Metadados enviados junto com mensagens originadas no CRM (API → WhatsMiau / WhatsApp).
 * Útil para multi-atendimento, auditoria e UI (quem enviou).
 */
export type MessageOriginType = 'human' | 'bot';

export interface MessageSenderMetadata {
  /** Nome exibido do atendente (ex.: Herich Marcelo) */
  sender_name?: string;
  /** Papel no CRM (ex.: Atendente, Administrador) */
  sender_role?: string;
  /** Origem lógica (ex.: CRM_Manual, CRM_Chatbot) */
  source?: string;
  /** human = operador; bot = fluxo automático / IA */
  origin_type?: MessageOriginType;
}

export function normalizeOutboundSenderMetadata(
  input: Partial<MessageSenderMetadata> | null | undefined,
  defaults: { origin_type: MessageOriginType; source: string },
): MessageSenderMetadata {
  const o = input || {};
  return {
    sender_name: o.sender_name != null ? String(o.sender_name).trim() : undefined,
    sender_role: o.sender_role != null ? String(o.sender_role).trim() : undefined,
    source: o.source != null ? String(o.source).trim() : defaults.source,
    origin_type: o.origin_type === 'bot' || o.origin_type === 'human' ? o.origin_type : defaults.origin_type,
  };
}

export function serializeSenderMetadata(meta: MessageSenderMetadata | null | undefined): string | null {
  if (!meta || typeof meta !== 'object') return null;
  const trimmed: MessageSenderMetadata = {};
  if (meta.sender_name) trimmed.sender_name = meta.sender_name;
  if (meta.sender_role) trimmed.sender_role = meta.sender_role;
  if (meta.source) trimmed.source = meta.source;
  if (meta.origin_type) trimmed.origin_type = meta.origin_type;
  if (Object.keys(trimmed).length === 0) return null;
  return JSON.stringify(trimmed);
}
