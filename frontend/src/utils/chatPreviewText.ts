/**
 * Preview de última mensagem (sidebar, kanban): sem `__reply__:` / `_reply_:` visíveis;
 * prioriza o texto digitado (linha após a citação), como no WhatsApp.
 */
export function formatConversationLastMessagePreview(
  body: string | undefined | null,
  fromMe?: boolean,
): string {
  const raw = String(body ?? '').trim();
  if (!raw) return '';

  const reactionMatch = raw.match(
    /^(?:__reaction__|_reaction_|reaction|eaction)\s*[:：]\s*[^:：\s]+\s*[:：]\s*([\s\S]+)$/i,
  );
  if (reactionMatch) {
    const emoji = reactionMatch[1].trim();
    return fromMe ? `Você reagiu com ${emoji}` : `Reagiu com ${emoji}`;
  }

  const prefixes = ['__reply__:', '_reply_:'];
  for (const prefix of prefixes) {
    if (raw.startsWith(prefix)) {
      const rest = raw.slice(prefix.length);
      const nl = rest.indexOf('\n');
      if (nl !== -1) {
        const content = rest.slice(nl + 1).trim();
        if (content) return content;
        const quoteOnly = rest.slice(0, nl).trim();
        return quoteOnly || 'Mensagem';
      }
      return rest.trim() || 'Mensagem';
    }
  }

  return raw;
}
