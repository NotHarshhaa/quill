"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Note, STORAGE_KEY } from "@/lib/storage/schema";
import { activityTracker } from "@/lib/storage/activityTracker";
import {
  addRevision,
  createNoteId,
  deriveTitle,
  notesRepository,
} from "@/lib/storage/notesRepository";
import { extractTags } from "@/lib/tagging";
import { countWords } from "@/lib/utils";

const AUTOSAVE_DELAY = 350;

export type SaveStatus = "saved" | "saving";

/** The notes with one note's text replaced, and everything that follows from it. */
export function withContent(
  notes: Note[],
  id: string,
  content: string,
  { keepRevision = false } = {}
): Note[] {
  const note = notes.find((n) => n.id === id);
  if (!note || note.content === content) return notes;

  const now = Date.now();
  let title = note.title;
  // A title taken from the heading follows it, until another note links to it.
  if (!title.trim() || title === "Untitled" || title === deriveTitle(note.content)) {
    const isLinked = notes.some(
      (n) => n.id !== id && n.content.toLowerCase().includes(`[[${title.toLowerCase()}`)
    );
    if (!isLinked) title = deriveTitle(content) || title;
  }

  const next: Note = {
    ...note,
    title,
    content,
    tags: extractTags(content),
    updatedAt: now,
    revisions: addRevision(note, now, keepRevision),
  };
  return notes.map((n) => (n === note ? next : n));
}

export function useNotes() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [isLoaded, setIsLoaded] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  // Text that was typed but not saved yet. It always carries its note's id, so
  // it can never end up in another note.
  const [draft, setDraft] = useState<{ id: string; content: string } | null>(null);

  const notesRef = useRef<Note[]>([]);
  const draftRef = useRef<{ id: string; content: string } | null>(null);
  const timerRef = useRef<number | undefined>(undefined);

  const store = useCallback((next: Note[]) => {
    if (next === notesRef.current) return;
    notesRef.current = next;
    setNotes(next);
    notesRepository.saveNotes(next);
  }, []);

  /** Save what was typed right now instead of waiting for the timer. */
  const saveDraft = useCallback(() => {
    window.clearTimeout(timerRef.current);
    const pending = draftRef.current;
    if (!pending) return;
    draftRef.current = null;
    setDraft(null);
    const before = notesRef.current.find((n) => n.id === pending.id);
    if (!before) return;
    activityTracker.logWords(countWords(pending.content) - countWords(before.content));
    store(withContent(notesRef.current, pending.id, pending.content));
  }, [store]);

  /** Change the notes. The change always starts from the latest text. */
  const commit = useCallback(
    (change: (notes: Note[]) => Note[]) => {
      saveDraft();
      store(change(notesRef.current));
    },
    [saveDraft, store]
  );

  useEffect(() => {
    const loaded = notesRepository.getNotes();
    notesRef.current = loaded;
    setNotes(loaded);
    setSelectedId(notesRepository.getActiveNoteId());
    setIsLoaded(true);

    // Another tab saved: take over its notes, and keep what is being typed here
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || e.newValue === null) return;
      const latest = notesRepository.getNotes();
      notesRef.current = latest;
      setNotes(latest);
    };
    // The tab may be closed without another chance to save
    const onHide = () => {
      if (document.visibilityState === "hidden") saveDraft();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("pagehide", saveDraft);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pagehide", saveDraft);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [saveDraft]);

  const activeNotes = useMemo(() => notes.filter((n) => !n.isDeleted), [notes]);
  const trashedNotes = useMemo(() => notes.filter((n) => n.isDeleted), [notes]);
  const activeNote = activeNotes.find((n) => n.id === selectedId) || activeNotes[0];
  const activeNoteId = activeNote?.id || "";
  const content = draft && draft.id === activeNoteId ? draft.content : activeNote?.content || "";

  const selectNote = useCallback(
    (id: string) => {
      saveDraft();
      setSelectedId(id);
      notesRepository.saveActiveNoteId(id);
    },
    [saveDraft]
  );

  /** Change the text of the open note; it is saved after a short pause. */
  const setContent = useCallback(
    (text: string) => {
      if (!activeNoteId) return;
      window.clearTimeout(timerRef.current);
      const next = { id: activeNoteId, content: text };
      draftRef.current = next;
      setDraft(next);
      timerRef.current = window.setTimeout(saveDraft, AUTOSAVE_DELAY);
    },
    [activeNoteId, saveDraft]
  );

  const addNotes = useCallback(
    (added: Note[]) => {
      if (added.length === 0) return;
      commit((current) => [...added, ...current]);
      selectNote(added[0].id);
    },
    [commit, selectNote]
  );

  const createNote = useCallback(
    (initial: { title?: string; content?: string } = {}) => {
      const now = Date.now();
      const text = initial.content || "";
      const note: Note = {
        id: createNoteId(),
        title: initial.title || "Untitled",
        content: text,
        createdAt: now,
        updatedAt: now,
        isPinned: false,
        tags: extractTags(text),
        isDeleted: false,
        revisions: [],
      };
      addNotes([note]);
      return note;
    },
    [addNotes]
  );

  const duplicateNote = useCallback(
    (id: string) => {
      saveDraft();
      const original = notesRef.current.find((n) => n.id === id);
      if (!original) return;
      createNote({
        title: `${original.title || "Untitled"} (copy)`,
        content: original.content,
      });
    },
    [createNote, saveDraft]
  );

  /** Open the note a `[[link]]` points to, creating it when there is none. */
  const openWikiLink = useCallback(
    (target: string) => {
      const name = target.trim();
      if (!name) return;
      const existing = notesRef.current.find(
        (n) => !n.isDeleted && (n.id === name || n.title.toLowerCase() === name.toLowerCase())
      );
      if (existing) selectNote(existing.id);
      else createNote({ title: name, content: `# ${name}\n\n` });
    },
    [createNote, selectNote]
  );

  const patchNote = useCallback(
    (id: string, patch: Partial<Note>) =>
      commit((current) => current.map((n) => (n.id === id ? { ...n, ...patch } : n))),
    [commit]
  );

  const renameNote = useCallback(
    (id: string, title: string) => patchNote(id, { title, updatedAt: Date.now() }),
    [patchNote]
  );

  const togglePinNote = useCallback(
    (id: string) =>
      commit((current) =>
        current.map((n) => (n.id === id ? { ...n, isPinned: !n.isPinned } : n))
      ),
    [commit]
  );

  const moveToTrash = useCallback(
    (id: string) => patchNote(id, { isDeleted: true, deletedAt: Date.now() }),
    [patchNote]
  );

  const restoreFromTrash = useCallback(
    (id: string) => {
      patchNote(id, { isDeleted: false, deletedAt: undefined });
      selectNote(id);
    },
    [patchNote, selectNote]
  );

  const deleteForever = useCallback(
    (id: string) => commit((current) => current.filter((n) => n.id !== id)),
    [commit]
  );

  const emptyTrash = useCallback(
    () => commit((current) => current.filter((n) => !n.isDeleted)),
    [commit]
  );

  /**
   * Rewrite one note's text, from its latest version. `keepRevision` always adds
   * the old text to the version history.
   */
  const editNote = useCallback(
    (
      id: string,
      edit: (content: string) => string,
      options?: { keepRevision?: boolean }
    ) =>
      commit((current) => {
        const note = current.find((n) => n.id === id);
        return note ? withContent(current, id, edit(note.content), options) : current;
      }),
    [commit]
  );

  /** Rewrite every note's text (trash included). Returns how many changed. */
  const editAllNotes = useCallback(
    (edit: (content: string) => string) => {
      let changed = 0;
      commit((current) =>
        current.reduce((next, { id, content: text }) => {
          const result = withContent(next, id, edit(text));
          if (result !== next) changed++;
          return result;
        }, current)
      );
      return changed;
    },
    [commit]
  );

  const replaceAllNotes = useCallback(
    (restored: Note[]) => {
      commit(() => restored);
      selectNote(restored.find((n) => !n.isDeleted)?.id || "");
    },
    [commit, selectNote]
  );

  /** Every note with its latest text, trash included. */
  const getAllNotes = useCallback(() => {
    saveDraft();
    return notesRef.current;
  }, [saveDraft]);

  // Notes that link to the open one
  const backlinks = useMemo(() => {
    if (!activeNote) return [];
    const names = [activeNote.title.trim().toLowerCase(), activeNote.id.toLowerCase()];
    return activeNotes
      .filter(
        (n) =>
          n.id !== activeNote.id &&
          Array.from(n.content.matchAll(/\[\[([^\]|]+)/g)).some((match) =>
            names.includes(match[1].trim().toLowerCase())
          )
      )
      .map((n) => ({ id: n.id, title: n.title || "Untitled" }));
  }, [activeNote, activeNotes]);

  const tagCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const note of activeNotes) {
      for (const tag of note.tags || []) counts.set(tag, (counts.get(tag) || 0) + 1);
    }
    return Array.from(counts, ([tag, count]) => ({ tag, count })).sort((a, b) =>
      a.tag.localeCompare(b.tag)
    );
  }, [activeNotes]);

  // A tag that no note uses any more would filter everything out
  const activeTag = tagCounts.some(({ tag }) => tag === selectedTag) ? selectedTag : null;

  const filteredNotes = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return activeNotes
      .filter(
        (n) =>
          (!activeTag || n.tags?.includes(activeTag)) &&
          (!query ||
            n.title.toLowerCase().includes(query) ||
            n.content.toLowerCase().includes(query))
      )
      .sort(
        (a, b) => Number(!!b.isPinned) - Number(!!a.isPinned) || b.updatedAt - a.updatedAt
      );
  }, [activeNotes, searchQuery, activeTag]);

  return {
    notes: filteredNotes,
    allNotes: activeNotes,
    trashedNotes,
    activeNote,
    activeNoteId,
    content,
    setContent,
    saveStatus: (draft ? "saving" : "saved") as SaveStatus,
    backlinks,
    isLoaded,
    searchQuery,
    setSearchQuery,
    selectedTag: activeTag,
    setSelectedTag,
    tagCounts,
    getAllNotes,
    selectNote,
    createNote,
    duplicateNote,
    addNotes,
    openWikiLink,
    renameNote,
    editNote,
    editAllNotes,
    togglePinNote,
    moveToTrash,
    restoreFromTrash,
    deleteForever,
    emptyTrash,
    replaceAllNotes,
  };
}
