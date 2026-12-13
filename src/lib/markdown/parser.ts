import { parseInline, toPlainText } from "./inline";
import {
  BlockNode,
  CalloutVariant,
  ListItem,
  ListNode,
  MarkdownDocument,
  TableAlignment,
  TableCell,
} from "./types";

function isTableDelimiter(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("-")) return false;
  const stripped = trimmed.replace(/^\|/, "").replace(/\|$/, "");
  const parts = stripped.split("|");
  if (parts.length < 1) return false;
  return parts.every((part) => /^(\s*:?-{2,}:?\s*)$/.test(part));
}

function parseTableRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);
  // `\|` is a bar inside a cell, and a bar in code or in a [[link|label]] is too
  const cells = [""];
  for (const part of trimmed.match(/\\\||`[^`]*`|\[\[[^\]]*\]\]|\||[^|\\`[]+|[\\`[]/g) || []) {
    if (part === "|") cells.push("");
    else cells[cells.length - 1] += part === "\\|" ? "|" : part;
  }
  return cells.map((cell) => cell.trim());
}

function parseTableAlignments(delimiterLine: string): TableAlignment[] {
  const cells = parseTableRow(delimiterLine);
  return cells.map((cell) => {
    const left = cell.startsWith(":");
    const right = cell.endsWith(":");
    if (left && right) return "center";
    return right ? "right" : "left";
  });
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s_-]/gu, "")
      .trim()
      .replace(/\s+/g, "-") || "section"
  );
}

/** Counters that run through the whole note, including quotes and callouts. */
interface Context {
  tasks: number;
  slugs: Map<string, number>;
}

function uniqueSlug(text: string, { slugs }: Context): string {
  const slug = slugify(text);
  const count = slugs.get(slug) || 0;
  slugs.set(slug, count + 1);
  return count === 0 ? slug : `${slug}-${count}`;
}

interface ItemLine {
  indent: number;
  ordered: boolean;
  number: number;
  text: string;
}

function readItem(line: string | undefined): ItemLine | null {
  const match = line?.match(/^(\s*)(?:[-*+]|(\d+)\.)\s+(.*)$/);
  if (!match) return null;
  return {
    indent: match[1].replace(/\t/g, "    ").length,
    ordered: match[2] !== undefined,
    number: Number(match[2] || 1),
    text: match[3].trim(),
  };
}

function isThematicBreak(line: string): boolean {
  return /^(\*{3,}|-{3,}|_{3,})$/.test(line.trim());
}

/** True when the line starts something other than plain paragraph text. */
function startsBlock(lines: string[], index: number): boolean {
  const line = lines[index];
  const trimmed = line.trim();
  return (
    trimmed.startsWith("```") ||
    trimmed.startsWith(">") ||
    /^#{1,6}\s+/.test(line) ||
    isThematicBreak(line) ||
    readItem(line) !== null ||
    isTableStart(lines, index)
  );
}

function isTableStart(lines: string[], index: number): boolean {
  return lines[index].includes("|") && isTableDelimiter(lines[index + 1] || "");
}

/** Read the list that starts at `start`, with any lists nested inside it. */
function parseList(lines: string[], start: number, ctx: Context): { list: ListNode; next: number } {
  const first = readItem(lines[start])!;
  const list: ListNode = { type: "list", ordered: first.ordered, start: first.number, items: [] };
  let index = start;

  while (index < lines.length) {
    if (!lines[index].trim()) {
      // A blank line only ends the list when no item follows it
      let peek = index;
      while (peek < lines.length && !lines[peek].trim()) peek++;
      const item = readItem(lines[peek]);
      if (!item || item.indent < first.indent) break;
      index = peek;
      continue;
    }

    const item = readItem(lines[index]);
    const current = list.items[list.items.length - 1];

    if (!item) {
      // Indented text carries on the item above it
      const isContinuation = /^\s{2,}/.test(lines[index]) && !startsBlock(lines, index);
      if (!isContinuation) break;
      current.children = [
        ...current.children,
        { type: "text", value: " " },
        ...parseInline(lines[index].trim()),
      ];
      index++;
      continue;
    }

    if (current && item.indent > first.indent + 1) {
      const nested = parseList(lines, index, ctx);
      current.nested.push(nested.list);
      index = nested.next;
      continue;
    }
    if (item.indent < first.indent || item.ordered !== first.ordered) break;

    const task = item.text.match(/^\[([ xX])\](?:\s+(.*))?$/);
    const entry: ListItem = {
      children: parseInline(task ? task[2] || "" : item.text),
      nested: [],
    };
    if (task) {
      entry.checked = task[1] !== " ";
      entry.taskIndex = ctx.tasks++;
    }
    list.items.push(entry);
    index++;
  }

  return { list, next: index };
}

export function parseMarkdown(markdown: string): MarkdownDocument {
  return parseBlocks(markdown, { tasks: 0, slugs: new Map() });
}

function parseBlocks(markdown: string, ctx: Context): MarkdownDocument {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: BlockNode[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    const trimmed = line.trim();

    // 1. Skip empty lines
    if (!trimmed) {
      index++;
      continue;
    }

    // 2. Fenced code block: ```[language]
    if (trimmed.startsWith("```")) {
      const language = trimmed.slice(3).trim() || undefined;
      const codeLines: string[] = [];
      index++;
      while (index < lines.length && !lines[index].trim().startsWith("```")) {
        codeLines.push(lines[index]);
        index++;
      }
      if (index < lines.length) {
        index++; // skip closing ```
      }
      blocks.push({
        type: "code_block",
        language,
        code: codeLines.join("\n"),
      });
      continue;
    }

    // 3. Thematic break: ---, ***, ___
    if (isThematicBreak(line)) {
      blocks.push({ type: "thematic_break" });
      index++;
      continue;
    }

    // 4. Headings: # Heading
    const headingMatch = line.match(/^(#{1,6})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4 | 5 | 6;
      const children = parseInline(headingMatch[2].trim().replace(/\s+#+$/, ""));
      blocks.push({
        type: "heading",
        level,
        id: uniqueSlug(toPlainText(children), ctx),
        children,
      });
      index++;
      continue;
    }

    // 5. Blockquote & Callouts: > text or > [!NOTE]
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (index < lines.length && lines[index].trim().startsWith(">")) {
        quoteLines.push(lines[index].trim().replace(/^>\s?/, ""));
        index++;
      }

      const calloutMatch = quoteLines[0]?.match(/^\[!(NOTE|TIP|WARNING|IMPORTANT|CAUTION)\](?:\s+(.*))?$/i);
      if (calloutMatch) {
        const variant = calloutMatch[1].toLowerCase() as CalloutVariant;
        const title = calloutMatch[2]?.trim() || undefined;
        blocks.push({
          type: "callout",
          variant,
          title,
          children: parseBlocks(quoteLines.slice(1).join("\n"), ctx),
        });
      } else {
        blocks.push({
          type: "blockquote",
          children: parseBlocks(quoteLines.join("\n"), ctx),
        });
      }
      continue;
    }

    // 6. Table: | Header 1 | Header 2 |
    if (isTableStart(lines, index)) {
      const rawHeaders = parseTableRow(line);
      const alignments = parseTableAlignments(lines[index + 1]);
      index += 2; // skip header and delimiter lines

      const toCell = (text: string | undefined, column: number): TableCell => ({
        children: parseInline(text || ""),
        align: alignments[column] || "left",
      });

      const rows: TableCell[][] = [];
      while (index < lines.length) {
        const curLine = lines[index];
        const curTrim = curLine.trim();
        if (!curTrim || !curTrim.includes("|")) break;
        const rawCells = parseTableRow(curLine);
        rows.push(rawHeaders.map((_, column) => toCell(rawCells[column], column)));
        index++;
      }

      blocks.push({ type: "table", headers: rawHeaders.map(toCell), rows });
      continue;
    }

    // 7. Lists, ordered or not, with nested lists
    if (readItem(line)) {
      const { list, next } = parseList(lines, index, ctx);
      blocks.push(list);
      index = next;
      continue;
    }

    // 8. Paragraph: everything up to a blank line or another block
    const paragraph = [trimmed];
    index++;
    while (index < lines.length && lines[index].trim() && !startsBlock(lines, index)) {
      paragraph.push(lines[index].trim());
      index++;
    }
    blocks.push({ type: "paragraph", children: parseInline(paragraph.join(" ")) });
  }

  return blocks;
}
