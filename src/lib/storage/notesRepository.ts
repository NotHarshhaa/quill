import { INITIAL_NOTES, Note, NoteRevision, STORAGE_KEY, ACTIVE_NOTE_KEY } from "./schema";
import type { BackupImage } from "./mediaRepository";
import { extractTags } from "@/lib/tagging";
import { findFencedLines } from "@/lib/markdown/code";
import { countWords } from "@/lib/utils";

/** Where unreadable data is copied before the app carries on without it. */
const DAMAGED_KEY = "quill_notes_data_damaged";
const REVISION_INTERVAL = 5 * 60 * 1000;
const MAX_REVISIONS = 15;

export interface Backup {
  notes: Note[];
  images: BackupImage[];
}

let reportError: (message: string) => void = () => {};

export function createNoteId(): string {
  // randomUUID is missing on pages served without HTTPS
  return `note-${crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`}`;
}

/** The first heading of a note, or an empty string. */
export function deriveTitle(content: string): string {
  const lines = content.split("\n");
  const fenced = findFencedLines(lines);
  for (let i = 0; i < lines.length; i++) {
    const heading = fenced[i] ? null : lines[i].match(/^#{1,6}\s+(.+)$/);
    if (heading) return heading[1].trim();
  }
  return "";
}

/**
 * Keep the version a note had before an edit. Edits are saved several times a
 * minute, so a new version is only kept when the last one is five minutes old;
 * `force` keeps one regardless, for changes that replace the whole text.
 */
export function addRevision(note: Note, now: number, force = false): NoteRevision[] {
  const revisions = note.revisions || [];
  const latest = revisions[0];
  if (!note.content.trim() || latest?.content === note.content) return revisions;
  if (!force && latest && now - latest.savedAt < REVISION_INTERVAL) return revisions;
  const revision = {
    id: `rev-${now}-${Math.random().toString(36).slice(2, 6)}`,
    content: note.content,
    savedAt: now,
    wordCount: countWords(note.content),
  };
  return [revision, ...revisions].slice(0, MAX_REVISIONS);
}

/** Turn stored or imported data into a valid note. Returns null when it is not one. */
function readNote(value: unknown): Note | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<Record<keyof Note, unknown>>;
  const content = typeof raw.content === "string" ? raw.content : "";
  const tags = Array.isArray(raw.tags) ? raw.tags.filter((t) => typeof t === "string") : [];
  const time = (stamp: unknown) => (typeof stamp === "number" ? stamp : Date.now());
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : createNoteId(),
    title: typeof raw.title === "string" ? raw.title : "Untitled",
    content,
    createdAt: time(raw.createdAt),
    updatedAt: time(raw.updatedAt),
    isPinned: Boolean(raw.isPinned),
    tags: Array.from(new Set([...tags, ...extractTags(content)])),
    isDeleted: Boolean(raw.isDeleted),
    deletedAt: typeof raw.deletedAt === "number" ? raw.deletedAt : undefined,
    revisions: Array.isArray(raw.revisions)
      ? raw.revisions.filter((r) => typeof r?.content === "string" && typeof r?.savedAt === "number")
      : [],
  };
}

function readNotes(values: unknown[]): Note[] {
  return values.map(readNote).filter((note): note is Note => note !== null);
}

export const notesRepository = {
  setErrorHandler(handler: (message: string) => void) {
    reportError = handler;
  },

  getNotes(): Note[] {
    if (typeof window === "undefined") return INITIAL_NOTES;
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === null) {
      this.saveNotes(INITIAL_NOTES);
      return INITIAL_NOTES;
    }
    try {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) return readNotes(parsed);
    } catch {}
    try {
      localStorage.setItem(DAMAGED_KEY, stored);
    } catch {}
    reportError(
      `Your saved notes could not be read. The original data was kept in this browser under "${DAMAGED_KEY}".`
    );
    return INITIAL_NOTES;
  },

  saveNotes(notes: Note[]): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch (error) {
      console.error("Failed to save notes", error);
      const isFull = /quota/i.test((error as Error).name);
      reportError(
        isFull
          ? "This browser's storage is full, so your last change was not saved. Make a backup, then delete some old notes."
          : "Your last change could not be saved. Make a backup of your notes now."
      );
    }
  },

  getActiveNoteId(): string {
    try {
      return localStorage.getItem(ACTIVE_NOTE_KEY) || "";
    } catch {
      return "";
    }
  },

  saveActiveNoteId(id: string): void {
    try {
      localStorage.setItem(ACTIVE_NOTE_KEY, id);
    } catch (error) {
      console.error("Failed to save the open note", error);
    }
  },

  createBackup({ notes, images }: Backup): string {
    return JSON.stringify(
      {
        app: "quill",
        version: "1.1",
        exportedAt: new Date().toISOString(),
        noteCount: notes.length,
        notes,
        images,
      },
      null,
      2
    );
  },

  /** Read a backup file. Throws with a message for the user when it is not one. */
  readBackup(json: string): Backup {
    let parsed: unknown;
    try {
      parsed = JSON.parse(json);
    } catch {
      throw new Error("This file is not a Quill backup");
    }
    const data = (Array.isArray(parsed) ? { notes: parsed } : parsed) as {
      notes?: unknown;
      images?: unknown;
    } | null;
    const notes = Array.isArray(data?.notes) ? readNotes(data.notes) : [];
    if (notes.length === 0) throw new Error("There are no notes in this file");
    const images = Array.isArray(data?.images)
      ? data.images.filter(
          (image): image is BackupImage =>
            typeof image?.id === "string" &&
            typeof image?.data === "string" &&
            image.data.startsWith("data:image/")
        )
      : [];
    return { notes, images };
  },

  createNoteFromMarkdown(filename: string, content: string): Note {
    const now = Date.now();
    return {
      id: createNoteId(),
      title: deriveTitle(content) || filename.replace(/\.(md|markdown|txt)$/i, "").trim() || "Imported note",
      content,
      createdAt: now,
      updatedAt: now,
      isPinned: false,
      tags: extractTags(content),
      isDeleted: false,
      revisions: [],
    };
  },
};
