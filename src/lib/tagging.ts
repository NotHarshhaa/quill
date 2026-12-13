import { matchOutsideCode, replaceOutsideCode } from "@/lib/markdown/code";

/** Tags live in the note body as `#tag`; `note.tags` only mirrors them. */
const TAG_CHARS = "\\p{L}\\p{N}_-";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Every tag used in a note, lower case and without duplicates. */
export function extractTags(content?: string | null): string[] {
  if (!content) return [];
  const matches = matchOutsideCode(content, new RegExp(`(?:^|[\\s(])#([${TAG_CHARS}]+)`, "gu"));
  return Array.from(new Set(matches.map((match) => match[1].toLowerCase())));
}

/** Tidy what someone typed as a tag name: `#My Tag` becomes `my-tag`. */
export function normalizeTag(value: string): string {
  return value
    .trim()
    .replace(/^#+/, "")
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(new RegExp(`[^${TAG_CHARS}]`, "gu"), "");
}

/**
 * Replace a tag throughout a note. When the new tag already stood next to the
 * old one, the repeated pair is joined into one.
 */
export function renameTag(content: string, from: string, to: string): string {
  const end = `(?![${TAG_CHARS}])`;
  const renamed = replaceOutsideCode(
    content,
    new RegExp(`(^|[\\s(])#${escapeRegExp(from)}${end}`, "giu"),
    (_match, before) => `${before}#${to}`
  );
  if (renamed === content) return content;
  const tag = `#${escapeRegExp(to)}`;
  return replaceOutsideCode(
    renamed,
    new RegExp(`${tag}(?:[ \\t]+${tag})+${end}`, "giu"),
    () => `#${to}`
  );
}
