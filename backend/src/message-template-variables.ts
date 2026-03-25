/**
 * Nome seguro para templates: vazio ou só dígitos (número gravado como "nome") → termo genérico.
 */
const FALLBACK_CONTACT_LABEL = 'Cliente';

function looksLikePhoneOnly(raw: string): boolean {
  const t = raw.replace(/[\s\-().]/g, '');
  return /^\+?\d{10,16}$/.test(t);
}

/**
 * Substitui placeholders em modelos (agendamentos, campanhas, fora do expediente).
 * Equivalente Go: strings.ReplaceAll(templateText, "[NOME]", contactName).
 */
export function replaceMessageTemplatePlaceholders(
  text: string,
  ctx: {
    contactName?: string | null;
    protocol?: string | null;
    agentName?: string | null;
    attendant?: string | null;
  },
): string {
  const trimmed = String(ctx.contactName ?? '')
    .trim()
    .replace(/\s+/g, ' ');
  const hasRealName = trimmed.length > 0 && !looksLikePhoneOnly(trimmed);
  const safeName = hasRealName ? trimmed : FALLBACK_CONTACT_LABEL;

  let out = String(text ?? '');
  // Ordem explícita: [NOME] e [NOME_CONTATO] nunca devem chegar ao WhatsApp sem troca.
  out = out.replace(/\[NOME\]/gi, safeName);
  out = out.replace(/\[NOME_CONTATO\]/gi, safeName);
  out = out.replace(/\[PROTOCOLO\]/gi, String(ctx.protocol ?? '').trim());
  out = out.replace(/\[ATENDENTE\]/gi, String(ctx.agentName ?? ctx.attendant ?? '').trim());

  return out;
}
