import { parseMarkdown } from "./parser";
import { toPlainText } from "./inline";
import { BlockNode } from "./types";

export interface TocHeading {
  /** The id the preview gives this heading. */
  id: string;
  text: string;
  level: number;
}

/** The headings of a note, for the outline. */
export function extractHeadings(content: string): TocHeading[] {
  const collect = (blocks: BlockNode[]): TocHeading[] =>
    blocks.flatMap((block) => {
      if (block.type === "blockquote" || block.type === "callout") return collect(block.children);
      if (block.type !== "heading") return [];
      const text = toPlainText(block.children).trim();
      return text ? [{ id: block.id, text, level: block.level }] : [];
    });
  return collect(parseMarkdown(content));
}

/** Scroll the preview to a heading and tint it for a moment. */
export function revealHeading(id: string): void {
  const heading = Array.from(
    document.querySelectorAll<HTMLElement>("[data-preview] :is(h1, h2, h3, h4, h5, h6)")
  ).find((element) => element.id === id && element.offsetParent !== null);
  if (!heading) return;
  heading.scrollIntoView({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    block: "start",
  });
  heading.animate(
    [{ backgroundColor: "var(--primary-container)" }, { backgroundColor: "transparent" }],
    { duration: 1600, easing: "ease-out" }
  );
}
