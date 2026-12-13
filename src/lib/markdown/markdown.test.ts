import { describe, expect, it } from "vitest";
import { parseMarkdown, type BlockNode, type ListNode } from ".";
import { parseInline, toPlainText } from "./inline";
import { extractHeadings } from "./outline";
import { extractTasks, setTaskChecked } from "@/lib/tasks";
import { INITIAL_NOTES } from "@/lib/storage/schema";
import { NOTE_TEMPLATES } from "@/lib/templates/noteTemplates";

const types = (text: string) => parseInline(text).map((node) => node.type);

/** Checkbox states in the order the preview shows them. */
function previewTasks(blocks: BlockNode[]): { index: number; text: string; checked: boolean }[] {
  return blocks.flatMap((block) => {
    if (block.type === "blockquote" || block.type === "callout") return previewTasks(block.children);
    if (block.type !== "list") return [];
    return block.items.flatMap((item) => [
      ...(item.taskIndex === undefined
        ? []
        : [{ index: item.taskIndex, text: toPlainText(item.children), checked: item.checked! }]),
      ...previewTasks(item.nested),
    ]);
  });
}

describe("inline text", () => {
  it("reads formulas anywhere in a sentence, but not prices", () => {
    expect(types("Then $E = mc^2$ holds")).toEqual(["text", "math", "text"]);
    expect(types("**a** ($x$)")).toEqual(["bold", "text", "math", "text"]);
    expect(types("It costs $5 and $10")).toEqual(["text"]);
    expect(types("from $5 to $10, or ($20)")).toEqual(["text"]);
  });

  it("leaves names and sums with marks in them alone", () => {
    expect(types("call snake_case_name now")).toEqual(["text"]);
    expect(types("2 * 3 * 4")).toEqual(["text"]);
    expect(types("_yes_ and *yes*")).toEqual(["italic", "text", "italic"]);
  });

  it("reads nested emphasis and escapes", () => {
    expect(parseInline("***both***")).toEqual([
      { type: "bold", children: [{ type: "italic", children: [{ type: "text", value: "both" }] }] },
    ]);
    expect(parseInline("*a **b** c*")[0]).toMatchObject({ type: "italic" });
    expect(toPlainText(parseInline("\\*not\\* *yes*"))).toBe("*not* yes");
  });

  it("reads links with brackets and titles", () => {
    expect(parseInline("[a](https://x.org/b_(c))")[0]).toMatchObject({ href: "https://x.org/b_(c)" });
    expect(parseInline('[a](https://x.org "Title")')[0]).toMatchObject({ href: "https://x.org" });
    expect(parseInline("[[Note|label]]")[0]).toMatchObject({ target: "Note", label: "label" });
  });

  it("never loses text", () => {
    for (const text of ["a * b", "**open", "[x", "![", "`", "~~", "$", "\\", "__", "[[", "***"]) {
      expect(toPlainText(parseInline(text))).toBe(text);
    }
  });
});

describe("blocks", () => {
  it("nests lists", () => {
    const [list, ...rest] = parseMarkdown("- a\n  - b\n    1. c\n  - d\n- e") as ListNode[];
    expect(rest).toEqual([]);
    expect(list.items).toHaveLength(2);
    expect(list.items[0].nested[0].items).toHaveLength(2);
    expect(list.items[0].nested[0].items[0].nested[0].ordered).toBe(true);
  });

  it("keeps numbering after an interruption", () => {
    const lists = parseMarkdown("1. a\n\n```\ncode\n```\n\n2. b").filter((b) => b.type === "list");
    expect(lists.map((list) => list.start)).toEqual([1, 2]);
  });

  it("keeps escaped bars and bars in code and links inside a table cell", () => {
    const [table] = parseMarkdown("| a | b |\n| --- | --: |\n| `x|y` | [[N|l]] \\| z |");
    expect(table).toMatchObject({ type: "table", headers: [{ align: "left" }, { align: "right" }] });
    const row = table.type === "table" ? table.rows[0] : [];
    expect(row.map((cell) => toPlainText(cell.children))).toEqual(["x|y", "l | z"]);
  });

  it("gives the outline the same ids as the preview", () => {
    const text = "# A_b *c*\n\n```\n# not a heading\n```\n\n> # A_b c\n\n# A_b c\n\n# Café";
    expect(extractHeadings(text).map((h) => h.id)).toEqual(["a_b-c", "a_b-c-1", "a_b-c-2", "café"]);
  });
});

describe("tasks", () => {
  const note = [
    "- [ ] one",
    "```",
    "- [ ] in code",
    "```",
    "> [!NOTE]",
    "> - [x] quoted",
    "> ```",
    "> - [ ] quoted code",
    "",
    "1. [ ] numbered",
    "   - [X] nested",
    "",
    "- [ ] last",
  ].join("\n");

  it("numbers them the way the preview does", () => {
    expect(extractTasks(note).map((t) => t.text)).toEqual(["one", "quoted", "numbered", "nested", "last"]);
    const texts = [note, ...INITIAL_NOTES.map((n) => n.content), ...NOTE_TEMPLATES.map((t) => t.build().content)];
    for (const text of texts) {
      const preview = previewTasks(parseMarkdown(text));
      const listed = extractTasks(text);
      expect(preview.map(({ index, checked }) => [index, checked])).toEqual(
        listed.map(({ index, checked }) => [index, checked])
      );
    }
  });

  it("changes only the chosen one", () => {
    expect(setTaskChecked(note, 1).split("\n")[5]).toBe("> - [ ] quoted");
    expect(setTaskChecked(note, 4, true)).toBe(note.replace("- [ ] last", "- [x] last"));
    expect(setTaskChecked(note, 99)).toBe(note);
  });
});
