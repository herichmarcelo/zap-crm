/**
 * Remove marcadores internos de resposta (`__reply__:` / `_reply_:`) e a linha citada,
 * deixando só o texto digitado pelo atendente — como no WhatsApp oficial.
 *
 * Formato do CRM (ChatWindow): `__reply__:${trechoCitado}\n${textoDoUsuario}`
 */
export function stripCrmReplyMarkerForPersistence(raw: string): string {
  let t = String(raw ?? '').replace(/[\u200B-\u200D\uFEFF\u2060]/g, '');
  const prefixRe = /^(__reply__:|_reply_:)/i;
  if (!prefixRe.test(t)) return t.trim();
  t = t.replace(prefixRe, '');
  const nl = t.indexOf('\n');
  if (nl === -1) return t.trim();
  const after = t.slice(nl + 1).trim();
  if (after.length > 0) return after;
  return t.slice(0, nl).trim();
}
