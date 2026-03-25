/** Bandeira regional (Unicode) a partir do código ISO 3166-1 alpha-2. */
export function flagEmojiFromIso2(iso2: string): string {
  const c = String(iso2 || '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
  if (c.length !== 2) return '🌐';
  const A = 0x1f1e6;
  return String.fromCodePoint(A + c.charCodeAt(0) - 65, A + c.charCodeAt(1) - 65);
}
