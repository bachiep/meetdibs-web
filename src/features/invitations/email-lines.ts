/**
 * The addresses in pasted text, each once: one per line, or the way email programs write them,
 * such as `An <an@example.com>; binh@example.com`.
 */
export function emailLines(text: string): string[] {
  const parts = text
    .split(/[\n,;]+/)
    .map((part) => (/<([^<>]*)>/.exec(part)?.[1] ?? part).trim())
    .filter(Boolean);
  return [...new Map(parts.map((part) => [part.toLowerCase(), part])).values()];
}
