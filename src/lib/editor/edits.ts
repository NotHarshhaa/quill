/** The text of the editor and what is selected in it. */
export interface TextState {
  text: string;
  start: number;
  end: number;
}

/** Replace part of the text. The caret goes after it, unless told otherwise. */
export function replaceRange(
  { text }: TextState,
  from: number,
  to: number,
  insert: string,
  start = from + insert.length,
  end = start
): TextState {
  return { text: text.slice(0, from) + insert + text.slice(to), start, end };
}

/** Insert text, selecting the placeholder or keeping the selected text inside it. */
export function insertAround(
  state: TextState,
  before: string,
  after = "",
  placeholder = ""
): TextState {
  const { text, start, end } = state;
  const inner = text.slice(start, end) || placeholder;
  const from = start + before.length;
  return replaceRange(state, start, end, before + inner + after, from, from + inner.length);
}

/** Put a mark such as `**` around the selection, or take it away again. */
export function toggleMark(state: TextState, mark: string, placeholder: string): TextState {
  const { text, start, end } = state;
  const size = mark.length;
  const char = mark[0];
  // "*" must not mistake the marks of "**bold**" for its own
  const wrapped =
    text.slice(start - size, start) === mark &&
    text.slice(end, end + size) === mark &&
    (size > 1 || (text[start - 2] !== char && text[end + 1] !== char));
  if (wrapped) {
    return replaceRange(
      state,
      start - size,
      end + size,
      text.slice(start, end),
      start - size,
      end - size
    );
  }
  return insertAround(state, mark, mark, placeholder);
}

function selectedLines({ text, start, end }: TextState) {
  const from = text.lastIndexOf("\n", start - 1) + 1;
  // A selection that ends at the start of a line does not include that line
  const last = end > start && text[end - 1] === "\n" ? end - 1 : end;
  const next = text.indexOf("\n", last);
  const to = next === -1 ? text.length : next;
  return { from, to, lines: text.slice(from, to).split("\n") };
}

function replaceLines(state: TextState, change: (line: string, i: number) => string): TextState {
  const { from, to, lines } = selectedLines(state);
  const next = lines.map(change);
  const insert = next.join("\n");
  const firstShift = next[0].length - lines[0].length;
  const start = Math.max(from, state.start + firstShift);
  const end = Math.max(start, state.end + insert.length - (to - from));
  return replaceRange(state, from, to, insert, start, end);
}

const LINE_PREFIX = /^(\s*)(?:#{1,6}\s+|>\s?|[-*+]\s+\[[ xX]\]\s+|[-*+]\s+|\d+\.\s+)?/;

/** Turn the selected lines into headings, list items and so on, or back into text. */
export function toggleLinePrefix(state: TextState, prefix: string): TextState {
  const { lines } = selectedLines(state);
  const numbered = prefix === "1. ";
  const prefixOf = (i: number) => (numbered ? `${i + 1}. ` : prefix);
  const isSet = lines.every((line, i) => line.trimStart().startsWith(prefixOf(i)));
  return replaceLines(state, (line, i) =>
    line.replace(LINE_PREFIX, (_, indent: string) => indent + (isSet ? "" : prefixOf(i)))
  );
}

export function indent(state: TextState): TextState {
  if (!state.text.slice(state.start, state.end).includes("\n")) {
    return replaceRange(state, state.start, state.end, "  ");
  }
  return replaceLines(state, (line) => (line ? `  ${line}` : line));
}

export function outdent(state: TextState): TextState {
  return replaceLines(state, (line) => line.replace(/^(?: {1,2}|\t)/, ""));
}

/**
 * Enter inside a list or a quote: start the next item, or leave the list when
 * the item is empty. Null when Enter should do what it always does.
 */
export function continueList(state: TextState): TextState | null {
  const { text, start, end } = state;
  if (start !== end) return null;
  const from = text.lastIndexOf("\n", start - 1) + 1;
  const line = text.slice(from, start);
  const match = line.match(/^(\s*)([-*+]\s+\[[ xX]\]\s+|[-*+]\s+|(\d+)\.\s+|>\s+)(.*)$/);
  if (!match) return null;
  const [, space, marker, number, rest] = match;
  if (!rest.trim()) {
    // Only when the rest of the line is empty too
    return /^[^\S\n]*(?:\n|$)/.test(text.slice(start)) ? replaceRange(state, from, start, "") : null;
  }
  const next = number
    ? marker.replace(number, String(Number(number) + 1))
    : marker.replace(/\[[xX]\]/, "[ ]");
  return replaceRange(state, start, end, `\n${space}${next}`);
}

export interface TextMatch {
  start: number;
  end: number;
}

export interface FindOptions {
  caseSensitive: boolean;
  wholeWord: boolean;
}

export function findMatches(text: string, query: string, options: FindOptions): TextMatch[] {
  if (!query) return [];
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = options.wholeWord
    ? `(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])`
    : escaped;
  return Array.from(
    text.matchAll(new RegExp(pattern, options.caseSensitive ? "gu" : "giu")),
    (match) => ({ start: match.index, end: match.index + match[0].length })
  );
}

export function replaceMatches(text: string, matches: TextMatch[], replacement: string): string {
  let result = "";
  let last = 0;
  for (const { start, end } of matches) {
    result += text.slice(last, start) + replacement;
    last = end;
  }
  return result + text.slice(last);
}
