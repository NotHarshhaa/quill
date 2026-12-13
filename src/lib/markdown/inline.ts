import { InlineNode } from "./types";

const ESCAPABLE = /[\\`*_{}[\]()#+\-.!~|$>]/;
const WORD = /[\p{L}\p{N}]/u;

function isWord(char: string | undefined): boolean {
  return char !== undefined && WORD.test(char);
}

/** Where the bracket opened before `start` closes, allowing pairs in between. */
function findClosing(text: string, start: number, open: string, close: string): number {
  let depth = 1;
  for (let i = start; i < text.length; i++) {
    if (text[i] === "\\") i++;
    else if (text[i] === open) depth++;
    else if (text[i] === close && --depth === 0) return i;
  }
  return -1;
}

/** The end of emphasis opened by `marker`, or -1 when the marker is plain text. */
function findEmphasisEnd(text: string, index: number, marker: string): number {
  const start = index + marker.length;
  if (!text[start] || /\s/.test(text[start])) return -1;
  // snake_case_names are not emphasis
  const isUnderscore = marker[0] === "_";
  if (isUnderscore && isWord(text[index - 1])) return -1;

  for (let end = text.indexOf(marker, start + 1); end !== -1; end = text.indexOf(marker, end + 1)) {
    const after = text[end + marker.length];
    if (/\s/.test(text[end - 1]) || text[end - 1] === "\\") continue;
    if (isUnderscore && isWord(after)) continue;
    // A single marker must not end on half of a double one
    if (marker.length === 1 && (after === marker || text[end - 1] === marker)) {
      if (after === marker) end++;
      continue;
    }
    return end;
  }
  return -1;
}

/** `(address "title")` of a link or an image. The title is not shown. */
function readAddress(text: string, start: number): { address: string; end: number } | null {
  if (text[start] !== "(") return null;
  const close = findClosing(text, start + 1, "(", ")");
  if (close === -1) return null;
  const address = text
    .slice(start + 1, close)
    .trim()
    .replace(/\s+(["']).*\1$/, "")
    .replace(/^<(.*)>$/, "$1");
  return { address, end: close + 1 };
}

export function parseInline(text: string): InlineNode[] {
  const nodes: InlineNode[] = [];
  let index = 0;

  const addText = (value: string) => {
    const last = nodes[nodes.length - 1];
    if (last?.type === "text") last.value += value;
    else nodes.push({ type: "text", value });
  };

  /** Try to read one piece of markup at `index`. Returns false for plain text. */
  const readMarkup = (): boolean => {
    const char = text[index];

    if (char === "\\" && ESCAPABLE.test(text[index + 1] || "")) {
      addText(text[index + 1]);
      index += 2;
      return true;
    }

    if (char === "`") {
      const close = text.indexOf("`", index + 1);
      if (close <= index + 1) return false;
      nodes.push({ type: "code", value: text.slice(index + 1, close) });
      index = close + 1;
      return true;
    }

    // $formula$, but not prices such as "$5 and $10"
    if (char === "$" && !isWord(text[index - 1])) {
      const close = text.indexOf("$", index + 1);
      const formula = text.slice(index + 1, close);
      if (
        close === -1 ||
        !formula.trim() ||
        formula !== formula.trim() ||
        /^[\d.,]+$/.test(formula) ||
        /\d/.test(text[close + 1] || "")
      ) {
        return false;
      }
      nodes.push({ type: "math", value: formula });
      index = close + 1;
      return true;
    }

    if (char === "*" || char === "_" || char === "~") {
      for (const marker of char === "~" ? ["~~"] : [char.repeat(3), char.repeat(2), char]) {
        if (!text.startsWith(marker, index)) continue;
        const end = findEmphasisEnd(text, index, marker);
        if (end === -1) continue;
        const children = parseInline(text.slice(index + marker.length, end));
        if (marker === "~~") nodes.push({ type: "strike", children });
        else if (marker.length === 3) nodes.push({ type: "bold", children: [{ type: "italic", children }] });
        else nodes.push({ type: marker.length === 2 ? "bold" : "italic", children });
        index = end + marker.length;
        return true;
      }
      return false;
    }

    if (text.startsWith("[[", index)) {
      const close = text.indexOf("]]", index + 2);
      const [target, label] = close === -1 ? [""] : text.slice(index + 2, close).split("|");
      if (target.trim()) {
        nodes.push({ type: "wikilink", target: target.trim(), label: (label || target).trim() });
        index = close + 2;
        return true;
      }
    }

    const isImage = text.startsWith("![", index);
    if (char === "[" || isImage) {
      const labelStart = index + (isImage ? 2 : 1);
      const close = findClosing(text, labelStart, "[", "]");
      const link = close === -1 ? null : readAddress(text, close + 1);
      if (!link) return false;
      const label = text.slice(labelStart, close);
      nodes.push(
        isImage
          ? { type: "image", alt: label, src: link.address }
          : { type: "link", href: link.address, children: parseInline(label) }
      );
      index = link.end;
      return true;
    }

    return false;
  };

  while (index < text.length) {
    if (readMarkup()) continue;
    const start = index++;
    while (index < text.length && !/[\\`$*_~[!]/.test(text[index])) index++;
    addText(text.slice(start, index));
  }

  return nodes;
}

/** The words of parsed text, without the markup. */
export function toPlainText(nodes: InlineNode[]): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case "wikilink":
          return node.label;
        case "image":
          return node.alt;
        case "bold":
        case "italic":
        case "strike":
        case "link":
          return toPlainText(node.children);
        default:
          return node.value;
      }
    })
    .join("");
}
