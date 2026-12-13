import { describe, expect, it } from "vitest";
import {
  continueList,
  findMatches,
  indent,
  outdent,
  replaceMatches,
  TextState,
  toggleLinePrefix,
  toggleMark,
} from "./edits";
import { EditHistory } from "./history";

/** "a|b" is a caret, "a[b]c" a selection. */
function state(marked: string): TextState {
  const caret = marked.indexOf("|");
  if (caret >= 0) return { text: marked.replace("|", ""), start: caret, end: caret };
  const start = marked.indexOf("«");
  const end = marked.indexOf("»") - 1;
  return { text: marked.replace(/[«»]/g, ""), start, end };
}

function show(result: TextState | null): string | null {
  if (!result) return null;
  const { text, start, end } = result;
  return start === end
    ? `${text.slice(0, start)}|${text.slice(start)}`
    : `${text.slice(0, start)}«${text.slice(start, end)}»${text.slice(end)}`;
}

describe("editing", () => {
  it("turns marks on and off", () => {
    expect(show(toggleMark(state("a «b» c"), "**", "x"))).toBe("a **«b»** c");
    expect(show(toggleMark(state("a **«b»** c"), "**", "x"))).toBe("a «b» c");
    expect(show(toggleMark(state("**«b»**"), "*", "x"))).toBe("***«b»***");
    expect(show(toggleMark(state("|"), "**", "bold"))).toBe("**«bold»**");
  });

  it("changes what kind of line it is", () => {
    expect(show(toggleLinePrefix(state("some| text"), "## "))).toBe("## some| text");
    expect(show(toggleLinePrefix(state("## some| text"), "## "))).toBe("some| text");
    expect(show(toggleLinePrefix(state("# some| text"), "- [ ] "))).toBe("- [ ] some| text");
    expect(show(toggleLinePrefix(state("«a\nb\n»c"), "1. "))).toBe("1. «a\n2. b\n»c");
  });

  it("continues and leaves lists", () => {
    expect(show(continueList(state("- [x] a|")))).toBe("- [x] a\n- [ ] |");
    expect(show(continueList(state("  9. a|")))).toBe("  9. a\n  10. |");
    expect(show(continueList(state("- a\n- |")))).toBe("- a\n|");
    expect(continueList(state("plain|"))).toBeNull();
    expect(continueList(state("- |text"))).toBeNull();
  });

  it("moves lines in and out and keeps the selection on them", () => {
    expect(show(indent(state("«a\nb»")))).toBe("  «a\n  b»");
    expect(show(outdent(state("  «a\n  b»")))).toBe("«a\nb»");
    expect(show(outdent(state("a|b")))).toBe("a|b");
    expect(show(outdent(state("  |ab\nc")))).toBe("|ab\nc");
  });

  it("finds and replaces", () => {
    const options = { caseSensitive: false, wholeWord: true };
    const matches = findMatches("Cat cats cat. $1", "cat", options);
    expect(matches.map((m) => m.start)).toEqual([0, 9]);
    expect(replaceMatches("Cat cats cat.", matches, "$&")).toBe("$& cats $&.");
    expect(findMatches("a.b axb", "a.b", { ...options, wholeWord: false })).toHaveLength(1);
  });
});

describe("undo", () => {
  it("groups typing, and gives every other change its own step", () => {
    const history = new EditHistory(state("|"));
    history.record(state("a|"), { typing: true, now: 1000 });
    history.record(state("ab|"), { typing: true, now: 1200 });
    history.record(state("ab c|"), { typing: true, now: 9000 });
    history.record(state("«ab c»!"), { now: 9100 });
    expect(history.undo()?.text).toBe("ab c");
    expect(history.undo()?.text).toBe("ab");
    expect(history.undo()?.text).toBe("");
    expect(history.undo()).toBeNull();
    expect(history.redo()?.text).toBe("ab");
    history.record(state("ab?|"), { typing: true, now: 9200 });
    expect(history.canRedo).toBe(false);
    expect(history.undo()?.text).toBe("ab");
  });
});
