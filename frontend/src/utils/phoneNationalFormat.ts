/**
 * Formata apenas o número nacional (sem DDI), em blocos separados por espaço.
 * `groups` = tamanhos de cada bloco, ex. [2,3,4] → "12 345 6789"
 */
export function formatNationalDigits(digits: string, groups: number[]): string {
  const d = String(digits ?? '').replace(/\D/g, '');
  if (!groups.length) return d;
  const typicalMax = groups.reduce((a, b) => a + b, 0);
  const capped = d.slice(0, Math.max(typicalMax + 4, 15));
  const parts: string[] = [];
  let i = 0;
  for (const g of groups) {
    if (i >= capped.length) break;
    parts.push(capped.slice(i, i + g));
    i += g;
  }
  if (i < capped.length) parts.push(capped.slice(i));
  return parts.join(' ');
}

export function placeholderFromGroups(groups: number[]): string {
  if (!groups.length) return 'Número local';
  return groups.map((g) => 'x'.repeat(g)).join(' ');
}

/** Exemplo visual só com zeros (hint abaixo do campo). */
export function exampleZeroPlaceholder(groups: number[]): string {
  if (!groups.length) return '';
  return groups.map((g) => '0'.repeat(g)).join(' ');
}

/** Extrai só dígitos a partir do texto exibido (usuário pode colar formatado). */
export function digitsOnly(s: string): string {
  return String(s ?? '').replace(/\D/g, '');
}
