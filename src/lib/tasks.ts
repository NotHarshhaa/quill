import { findFencedLines } from "@/lib/markdown/code";

export interface NoteTask {
  /** Position among the note's tasks. The preview numbers its checkboxes the same way. */
  index: number;
  /** Task text without the leading `[ ]` or `[x]`. */
  text: string;
  checked: boolean;
}

const TASK_PATTERN =
  /^([ \t]*(?:>[ \t]*)*(?:[-*+]|\d+\.)[ \t]+\[)([ xX])(\](?:[ \t]+.*)?)$/;

function findTasks(lines: string[]): { line: number; match: RegExpMatchArray }[] {
  const fenced = findFencedLines(lines);
  return lines.flatMap((text, line) => {
    const match = fenced[line] ? null : text.replace(/\r$/, "").match(TASK_PATTERN);
    return match ? [{ line, match }] : [];
  });
}

/** Every checklist item of a note, in document order. */
export function extractTasks(content: string): NoteTask[] {
  return findTasks(content.split("\n")).map(({ match }, index) => ({
    index,
    text: match[3].replace(/^\]\s*/, "").trim(),
    checked: match[2] !== " ",
  }));
}

/** Set a checklist item, or flip it when `checked` is left out. */
export function setTaskChecked(markdown: string, index: number, checked?: boolean): string {
  const lines = markdown.split("\n");
  const task = findTasks(lines)[index];
  if (!task) return markdown;
  const next = checked ?? task.match[2] === " ";
  lines[task.line] = `${task.match[1]}${next ? "x" : " "}${task.match[3]}`;
  return lines.join("\n");
}

/** Remove inline Markdown marks so a task reads as plain text. */
export function stripInlineMarkdown(text: string): string {
  return text
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/~~([^~]+)~~/g, "$1")
    .replace(/(^|\s)\*([^*]+)\*/g, "$1$2")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .trim();
}
