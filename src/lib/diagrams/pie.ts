import { cleanLabel, diagramLines } from "./text";

export function parsePie(code: string): { title?: string; slices: { label: string; value: number }[] } {
  const lines = diagramLines(code);
  return {
    title: lines.map((line) => line.match(/^(?:pie\b.*?\s)?title\s+(.+)$/i)?.[1]).find(Boolean),
    slices: lines.flatMap((line) => {
      const match = line.match(/^("[^"]+"|[^:]+?)\s*:\s*([\d.]+)/);
      return match ? [{ label: cleanLabel(match[1]), value: Number.parseFloat(match[2]) || 0 }] : [];
    }),
  };
}
