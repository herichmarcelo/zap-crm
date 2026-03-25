import { API_URL, authHeaders } from '../config';

export type SendPixPayload = {
  conversationId: number;
  name: string;
  keyType: string;
  key: string;
  /** Valor em reais (ex.: 10.5). */
  amount: number;
  description: string;
  title: string;
};

function humanizeSendPixError(body: string): string {
  const raw = String(body || '').trim();
  if (!raw) return 'Falha ao enviar cobrança PIX';
  try {
    const outer = JSON.parse(raw) as {
      statusCode?: number;
      error?: string;
      message?: string;
    };
    const sc = outer.statusCode;
    let innerMsg = '';
    if (typeof outer.message === 'string') {
      try {
        const inner = JSON.parse(outer.message) as { message?: string };
        innerMsg = String(inner?.message ?? '');
      } catch {
        innerMsg = outer.message;
      }
    }
    const blob = `${innerMsg} ${raw}`.toLowerCase();
    if (sc === 502 && (blob.includes('not found') || blob.includes('"not found"'))) {
      return (
        'O conector WhatsMiau respondeu 404 (rota não encontrada). ' +
        'No Nest, confira WHATS_MIAU_MESSAGE_BUTTONS_PATH (padrão: /instance/{instance}/message/buttons na v0.3.2) ' +
        'e veja [PIX_DEBUG] no terminal do backend.'
      );
    }
    if (sc === 502) {
      return (
        `WhatsMiau ou gateway retornou 502. ${innerMsg || outer.error || 'Verifique se o serviço Go está no ar.'}`.trim()
      );
    }
    return (innerMsg || outer.message || outer.error || raw).trim();
  } catch {
    return raw;
  }
}

/**
 * Envia cobrança PIX com botão via backend (`POST /chat/send-pix` → WhatsMiau `sendButtons`).
 */
export async function sendPixCharge(payload: SendPixPayload): Promise<void> {
  const res = await fetch(`${API_URL}/chat/send-pix`, {
    method: 'POST',
    headers: { ...authHeaders(true) },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(humanizeSendPixError(t));
  }
}
