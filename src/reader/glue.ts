/** Fallback for text-wrap:balance — keeps the last word with the one before it. */
export function glueTail(text: string): string {
  const t = text.trim().replace(/ +([—–·])/g, '\u00A0$1');
  return t.split(' ').length > 3 ? t.replace(/ (\S{1,14})$/, '\u00A0$1') : t;
}
