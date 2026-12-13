/**
 * Finds the code in a note. Tags, tasks and links written inside code are just
 * text, so everything that reads or rewrites them has to skip it.
 */

/** For each line, whether it belongs to a fenced code block (fences included). */
export function findFencedLines(lines: string[]): boolean[] {
  let fenceDepth = -1; // quote depth of the open fence, -1 when none is open

  return lines.map((line) => {
    const prefix = line.match(/^\s*(?:>\s*)*/)![0];
    const depth = prefix.split(">").length - 1;

    if (fenceDepth >= 0 && depth >= fenceDepth) {
      let content = line.trim();
      for (let i = 0; i < fenceDepth; i++) content = content.replace(/^>\s*/, "");
      if (content.startsWith("```")) fenceDepth = -1;
      return true;
    }

    fenceDepth = -1; // the quote that held the fence has ended
    if (line.slice(prefix.length).startsWith("```")) {
      fenceDepth = depth;
      return true;
    }
    return false;
  });
}

const MASK = "\0";

/** The same text with all code blanked out, so positions still match. */
function maskCode(markdown: string): string {
  const lines = markdown.split("\n");
  const fenced = findFencedLines(lines);
  return lines
    .map((line, i) =>
      fenced[i]
        ? MASK.repeat(line.length)
        : line.replace(/`[^`]*`/g, (code) => MASK.repeat(code.length))
    )
    .join("\n");
}

/** Like `String.matchAll`, skipping code. */
export function matchOutsideCode(markdown: string, pattern: RegExp): RegExpMatchArray[] {
  return Array.from(maskCode(markdown).matchAll(pattern));
}

/** Like `String.replace` with a global pattern, leaving code untouched. */
export function replaceOutsideCode(
  markdown: string,
  pattern: RegExp,
  replacer: (...groups: string[]) => string
): string {
  let result = "";
  let last = 0;
  for (const match of matchOutsideCode(markdown, pattern)) {
    result += markdown.slice(last, match.index) + replacer(...match);
    last = match.index! + match[0].length;
  }
  return result + markdown.slice(last);
}
