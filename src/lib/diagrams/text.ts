/** The lines of a diagram, without comments. */
export function diagramLines(code: string): string[] {
  return code
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("%%"));
}

export function cleanLabel(text: string): string {
  return text
    .trim()
    .replace(/^"(.*)"$/, "$1")
    .replace(/<br\s*\/?>/gi, " ");
}

/** About how wide a text is at 13px. */
export function textWidth(text: string): number {
  return text.length * 7.2;
}
