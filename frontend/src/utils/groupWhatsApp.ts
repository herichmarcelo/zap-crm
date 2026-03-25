/** Contato/conversa armazenada com JID de grupo WhatsApp. */
export function isGroupStoredPhone(phone: string | undefined | null) {
  return String(phone ?? '').toLowerCase().endsWith('@g.us');
}

function digitsFromParticipantJid(jid: string) {
  const user = String(jid).split('@')[0] || '';
  return user.replace(/\D/g, '');
}

/** Ex.: "João (55119998888)" — alinhado ao backend `formatGroupParticipantCaption`. */
export function formatGroupParticipantCaption(
  participantJid?: string | null,
  participantPushName?: string | null,
): string | null {
  if (!participantJid || !String(participantJid).trim()) return null;
  const jid = String(participantJid).trim().toLowerCase();
  const digits = digitsFromParticipantJid(jid);
  const push = (participantPushName || '').trim();
  if (push) {
    return digits && !push.includes(digits) ? `${push} (${digits})` : push;
  }
  return digits || jid.split('@')[0] || jid;
}
