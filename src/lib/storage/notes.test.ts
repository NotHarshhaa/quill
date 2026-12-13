import { afterEach, describe, expect, it, vi } from "vitest";
import { withContent } from "@/hooks/useNotes";
import { applyResult } from "@/lib/ai/useAIActions";
import { heuristicExtractActions, heuristicSummarize, polishMarkdown } from "@/lib/ai/heuristic";
import { extractTags, normalizeTag, renameTag } from "@/lib/tagging";
import { removeSampleDays } from "./activityTracker";
import { deriveTitle, notesRepository } from "./notesRepository";
import { Note, STORAGE_KEY } from "./schema";

const note = (values: Partial<Note> = {}): Note => ({
  id: "a",
  title: "Untitled",
  content: "",
  createdAt: 0,
  updatedAt: 0,
  ...values,
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function stubStorage(stored?: string) {
  const data = new Map(stored === undefined ? [] : [[STORAGE_KEY, stored]]);
  vi.stubGlobal("window", {});
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  });
  return data;
}

describe("loading notes", () => {
  it("keeps an edited welcome note and an unpinned one as they are", () => {
    stubStorage(JSON.stringify([note({ id: "welcome-note", content: "my own text", isPinned: false })]));
    expect(notesRepository.getNotes()).toMatchObject([{ content: "my own text", isPinned: false }]);
  });

  it("does not bring the samples back when everything was deleted", () => {
    stubStorage("[]");
    expect(notesRepository.getNotes()).toEqual([]);
  });

  it("keeps a copy of data it cannot read", () => {
    const data = stubStorage('[{"id":"a","content":"half');
    const onError = vi.fn();
    notesRepository.setErrorHandler(onError);
    notesRepository.getNotes();
    expect(onError).toHaveBeenCalledOnce();
    expect(Array.from(data.values())).toContain('[{"id":"a","content":"half');
  });
});

describe("changing a note", () => {
  it("does nothing when the text is the same", () => {
    const notes = [note({ content: "x" })];
    expect(withContent(notes, "a", "x")).toBe(notes);
  });

  it("keeps one version per five minutes, starting with the original", () => {
    vi.useFakeTimers({ now: 1_000_000 });
    let notes = [note({ content: "original" })];
    for (let i = 0; i < 20; i++) {
      vi.advanceTimersByTime(60_000);
      notes = withContent(notes, "a", `edit ${i}`);
    }
    const versions = notes[0].revisions!.map((revision) => revision.content);
    expect(versions).toEqual(["edit 14", "edit 9", "edit 4", "original"]);
    notes = withContent(notes, "a", "original", { keepRevision: true });
    expect(notes[0].revisions![0].content).toBe("edit 19");
  });

  it("takes the title from the heading while it is typed", () => {
    let notes = withContent([note()], "a", "# My");
    notes = withContent(notes, "a", "# My idea");
    expect(notes[0].title).toBe("My idea");
    const renamed = [{ ...notes[0], title: "Chosen" }];
    expect(withContent(renamed, "a", "# Other")[0].title).toBe("Chosen");
    const linked = [...notes, note({ id: "b", content: "see [[my idea]]" })];
    expect(withContent(linked, "a", "# Other")[0].title).toBe("My idea");
  });

  it("does not take a title from a tag or from code", () => {
    expect(deriveTitle("#tag\n\n```\n# comment\n```\n\n## Real")).toBe("Real");
  });
});

describe("backups", () => {
  it("reads its own files, and older ones", () => {
    const notes = [note({ content: "text #tag", isDeleted: true })];
    const images = [{ id: "i", name: "n", data: "data:image/png;base64,AA==" }];
    const backup = notesRepository.readBackup(notesRepository.createBackup({ notes, images }));
    expect(backup).toMatchObject({ notes: [{ isDeleted: true, tags: ["tag"] }], images });
    expect(notesRepository.readBackup(JSON.stringify({ notes })).images).toEqual([]);
  });

  it("refuses other files", () => {
    for (const text of ["nope", "null", "{}", '{"notes":[]}', "[1]"]) {
      expect(() => notesRepository.readBackup(text)).toThrow();
    }
  });
});

describe("tags", () => {
  it("finds them in the text, not in code", () => {
    expect(extractTags("#One two#no (#café) `#code` #one\n```\n#block\n```\n# Heading")).toEqual([
      "one",
      "café",
    ]);
  });

  it("renames them in any case and joins repeats", () => {
    expect(renameTag("#Old `#old` #older #old", "old", "new")).toBe("#new `#old` #older #new");
    expect(renameTag("#old #new #newer", "old", "new")).toBe("#new #newer");
    expect(renameTag("`a` #old\n#old", "old", "new")).toBe("`a` #new\n#new");
  });

  it("tidies names", () => {
    expect(normalizeTag(" #My Tag! ")).toBe("my-tag");
  });
});

describe("writing tools", () => {
  it("tidies without touching code, tags or list items", () => {
    const text = "Use `a`\n##Title\ntext `b`\n- one\n- two\n#tag\n\n\n\n```\n##x\n\n\n\n- y\n```";
    expect(polishMarkdown(text)).toBe(
      "Use `a`\n\n## Title\n\ntext `b`\n\n- one\n- two\n#tag\n\n```\n##x\n\n\n\n- y\n```"
    );
    expect(polishMarkdown(polishMarkdown(text))).toBe(polishMarkdown(text));
  });

  it("does not invent tasks or summaries", () => {
    expect(heuristicExtractActions("Nice weather.\n- [ ] Buy milk")).toBe("");
    expect(heuristicExtractActions("Send `report.pdf` to Sam")).toBe("- [ ] Send `report.pdf` to Sam");
    expect(
      heuristicExtractActions("We need to call the supplier. It rained. Remember to pay the bill.")
    ).toBe("- [ ] Call the supplier\n- [ ] Pay the bill");
    expect(heuristicExtractActions("We have to be honest. Do we need to leave?")).toBe("");
    expect(heuristicSummarize("# Title only")).toBe("");
  });

  it("puts a summary under the heading", () => {
    expect(applyResult("summarize", "- a\n- b", "# T\n\ntext")).toBe(
      "# T\n\n> [!NOTE] Summary\n> - a\n> - b\n\ntext"
    );
  });
});

describe("activity", () => {
  const sample = (first: Date) =>
    Object.fromEntries(
      Array.from({ length: 10 }, (_, i) => {
        const date = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i * 3);
        const key = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
          .map((part) => String(part).padStart(2, "0"))
          .join("-");
        return [key, { date: key, wordsWritten: 120 + (((27 - i * 3) * 37) % 380) }];
      })
    );

  it("removes the invented days and nothing else", () => {
    const real = { "2026-03-30": { date: "2026-03-30", wordsWritten: 42 } };
    expect(removeSampleDays({ ...sample(new Date(2026, 1, 20)), ...real })).toEqual(real);
    expect(removeSampleDays(real)).toEqual(real);
  });
});
