"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { EditorToolbar } from "./editor-toolbar";
import { FindReplaceBar, FindState } from "./find-replace-bar";
import { SlashCommandMenu } from "./slash-command-menu";
import { EditorCommand, setEditorState, subscribeEditorCommands } from "@/lib/editor/editorCommands";
import {
  continueList,
  findMatches,
  indent,
  insertAround,
  outdent,
  replaceMatches,
  replaceRange,
  TextMatch,
  TextState,
  toggleLinePrefix,
  toggleMark,
} from "@/lib/editor/edits";
import { EditHistory } from "@/lib/editor/history";
import { filterInsertCommands, InsertCommand, insertLink } from "@/lib/editor/slashCommands";
import { mediaRepository } from "@/lib/storage/mediaRepository";
import { cn } from "@/lib/utils";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MENU_WIDTH = 288;
const MENU_HEIGHT = 264;
const PAIRS: Record<string, string> = {
  "(": ")",
  "[": "]",
  "{": "}",
  '"': '"',
  "'": "'",
  "`": "`",
  "*": "*",
  "~": "~",
};
const SHORTCUTS: Record<string, EditorCommand> = { z: "undo", y: "redo", b: "bold", i: "italic" };

// Both layers need exactly the same text layout
const TEXT_CLASS =
  "col-start-1 row-start-1 block min-h-full w-full whitespace-pre-wrap [overflow-wrap:anywhere] [tab-size:4] px-4 pt-2 pb-16 font-mono text-base leading-7 sm:px-6 sm:text-[15px]";

interface SlashMenu {
  /** Where the "/" is. */
  start: number;
  query: string;
  position: { left: number; top?: number; bottom?: number };
}

interface MarkdownEditorProps {
  noteId: string;
  content: string;
  onChange: (value: string) => void;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  onScroll?: () => void;
  onCaretChange?: (position: { line: number; column: number }) => void;
  hideToolbar?: boolean;
}

export function MarkdownEditor({
  noteId,
  content,
  onChange,
  scrollRef,
  onScroll,
  onCaretChange,
  hideToolbar = false,
}: MarkdownEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const [undoState, setUndoState] = useState({ canUndo: false, canRedo: false });
  const [isTypewriter, setIsTypewriter] = useState(false);
  const [find, setFind] = useState<FindState | null>(null);
  const [slashMenu, setSlashMenu] = useState<SlashMenu | null>(null);
  const [slashIndex, setSlashIndex] = useState(0);
  /** The "/" whose menu was closed with Esc; it stays closed. */
  const dismissedSlashRef = useRef(-1);

  // Every note keeps its own undo steps for as long as the app is open
  const historiesRef = useRef(new Map<string, EditHistory>());
  const getHistory = useCallback(() => {
    let history = historiesRef.current.get(noteId);
    if (!history) {
      history = new EditHistory({ text: content, start: content.length, end: content.length });
      historiesRef.current.set(noteId, history);
    }
    return history;
  }, [noteId, content]);

  const publishUndoState = useCallback(() => {
    const { canUndo, canRedo } = getHistory();
    setUndoState((current) =>
      current.canUndo === canUndo && current.canRedo === canRedo ? current : { canUndo, canRedo }
    );
  }, [getHistory]);

  // The text also changes from outside: a ticked task, a writing tool, an older
  // version. That is an undo step like any other.
  useEffect(() => {
    const history = getHistory();
    if (history.text !== content) {
      const caret = Math.min(textareaRef.current?.selectionStart ?? 0, content.length);
      history.record({ text: content, start: caret, end: caret });
    }
    publishUndoState();
  }, [content, getHistory, publishUndoState]);

  useEffect(() => setSlashMenu(null), [noteId]);

  useEffect(() => {
    setEditorState({ ...undoState, typewriter: isTypewriter });
  }, [undoState, isTypewriter]);

  const readState = (): TextState => {
    const { value, selectionStart, selectionEnd } = textareaRef.current!;
    return { text: value, start: selectionStart, end: selectionEnd };
  };

  /** Where a position of the text is on the screen. The textarea itself cannot tell. */
  const measure = (index: number): DOMRect | null => {
    if (!mirrorRef.current) return null;
    const walker = document.createTreeWalker(mirrorRef.current, NodeFilter.SHOW_TEXT);
    let rest = index;
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      if (rest < node.length) {
        const range = document.createRange();
        range.setStart(node, rest);
        range.setEnd(node, rest + 1);
        return range.getClientRects()[0] ?? range.getBoundingClientRect();
      }
      rest -= node.length;
    }
    return null;
  };

  /** Scroll so that a position is in view, or in the middle. */
  const reveal = (index: number, center: boolean) => {
    // The second layer has the new text after the next render
    requestAnimationFrame(() => {
      const container = scrollRef.current;
      const rect = measure(index);
      if (!container || !rect) return;
      const box = container.getBoundingClientRect();
      const margin = 48;
      if (center) {
        container.scrollTop += rect.top - box.top - box.height / 2;
      } else if (rect.top < box.top + margin) {
        container.scrollTop += rect.top - box.top - margin;
      } else if (rect.bottom > box.bottom - margin) {
        container.scrollTop += rect.bottom - box.bottom + margin;
      }
    });
  };

  /** Show a changed text in the editor and pass it on. */
  const show = (next: TextState, { focus = true } = {}) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    setSlashMenu(null);
    textarea.value = next.text;
    if (focus) textarea.focus({ preventScroll: true });
    textarea.setSelectionRange(next.start, next.end);
    onChange(next.text);
    publishUndoState();
    reveal(next.end, isTypewriter);
  };

  const apply = (next: TextState, options?: { focus?: boolean }) => {
    getHistory().record(next);
    show(next, options);
  };

  const runCommand = (command: EditorCommand) => {
    if (!textareaRef.current) return;
    const state = readState();
    switch (command) {
      case "focus":
        textareaRef.current.focus({ preventScroll: true });
        textareaRef.current.setSelectionRange(state.text.length, state.text.length);
        return;
      case "undo":
      case "redo": {
        const next = command === "undo" ? getHistory().undo() : getHistory().redo();
        if (next) show(next);
        return;
      }
      case "find": {
        const selected = state.text.slice(state.start, state.end);
        setFind((current) => ({
          caseSensitive: current?.caseSensitive ?? false,
          wholeWord: current?.wholeWord ?? false,
          query: selected && !selected.includes("\n") ? selected : (current?.query ?? ""),
          index: 0,
          request: (current?.request ?? 0) + 1,
        }));
        return;
      }
      case "typewriter":
        setIsTypewriter(!isTypewriter);
        if (!isTypewriter) reveal(state.end, true);
        return;
      case "bold":
        return apply(toggleMark(state, "**", "bold text"));
      case "italic":
        return apply(toggleMark(state, "*", "italic text"));
      case "bullet":
        return apply(toggleLinePrefix(state, "- "));
      case "checklist":
        return apply(toggleLinePrefix(state, "- [ ] "));
      case "link":
        return apply(insertLink(state));
    }
  };

  const commandRef = useRef(runCommand);
  useEffect(() => {
    commandRef.current = runCommand;
  });
  useEffect(() => subscribeEditorCommands((command) => commandRef.current(command)), []);

  const insert = (command: InsertCommand) => {
    let state = readState();
    if (slashMenu) state = replaceRange(state, slashMenu.start, state.end, "");
    if (command.edit) {
      apply(command.edit(state));
      return;
    }
    if (slashMenu) apply(state);
    imageInputRef.current?.click();
  };

  /* ---------------------------------- Find --------------------------------- */

  const matches = useMemo(
    () => (find ? findMatches(content, find.query, find) : []),
    [content, find]
  );
  const matchIndex = Math.min(find?.index ?? 0, Math.max(0, matches.length - 1));

  const updateFind = (change: Partial<FindState>) => {
    if (!find) return;
    const next = { ...find, ...change };
    setFind(next);
    const match = findMatches(content, next.query, next)[next.index];
    if (match) reveal(match.start, true);
  };

  const stepFind = (direction: 1 | -1) => {
    if (matches.length === 0) return;
    updateFind({ index: (matchIndex + direction + matches.length) % matches.length });
  };

  const replaceCurrent = (replacement: string) => {
    const match = matches[matchIndex];
    if (!find || !match) return;
    const next = replaceRange(readState(), match.start, match.end, replacement);
    apply(next, { focus: false });
    // Go on after the replaced text, even when it contains the search text
    const following = findMatches(next.text, find.query, find).findIndex(
      ({ start }) => start >= next.end
    );
    setFind({ ...find, index: Math.max(0, following) });
  };

  const replaceAll = (replacement: string) => {
    const text = replaceMatches(content, matches, replacement);
    apply({ text, start: 0, end: 0 }, { focus: false });
    toast.success(`Replaced ${matches.length} ${matches.length === 1 ? "match" : "matches"}`);
  };

  const closeFind = () => {
    const match = matches[matchIndex];
    setFind(null);
    textareaRef.current?.focus({ preventScroll: true });
    if (match) textareaRef.current?.setSelectionRange(match.start, match.end);
  };

  /* --------------------------------- Typing -------------------------------- */

  const updateSlashMenu = (state: TextState) => {
    const line = state.text.slice(state.text.lastIndexOf("\n", state.start - 1) + 1, state.start);
    const query = line.match(/(?:^|\s)\/([\w-]*)$/)?.[1];
    if (query === undefined) {
      dismissedSlashRef.current = -1;
      setSlashMenu(null);
      return;
    }
    const start = state.start - query.length - 1;
    if (start === dismissedSlashRef.current) return;
    requestAnimationFrame(() => {
      const container = scrollRef.current;
      const rect = measure(start);
      if (!container || !rect) return;
      const box = container.getBoundingClientRect();
      const left = Math.max(8, Math.min(rect.left - box.left, box.width - MENU_WIDTH - 8));
      const opensUp = rect.bottom + MENU_HEIGHT > box.bottom && rect.top - box.top > MENU_HEIGHT;
      setSlashIndex(0);
      setSlashMenu({
        start,
        query,
        position: opensUp
          ? { left, bottom: box.bottom - rect.top + 4 }
          : { left, top: rect.bottom - box.top + 4 },
      });
    });
  };

  const slashCommands = slashMenu ? filterInsertCommands(slashMenu.query) : [];

  const handleChange = () => {
    const state = readState();
    getHistory().record(state, { typing: true });
    onChange(state.text);
    publishUndoState();
    updateSlashMenu(state);
    reportCaret(state);
    reveal(state.end, isTypewriter);
  };

  const reportCaret = ({ text, end }: TextState) => {
    const before = text.slice(0, end);
    onCaretChange?.({ line: before.split("\n").length, column: end - before.lastIndexOf("\n") });
  };

  const handleSelect = () => {
    const state = readState();
    const { text, start, end } = state;
    const history = getHistory();
    if (history.text === text) history.select(start, end);
    if (slashMenu && (start !== end || start <= slashMenu.start)) setSlashMenu(null);
    reportCaret(state);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter and the arrow keys belong to the keyboard's own suggestions
    if (e.nativeEvent.isComposing) return;

    if (slashCommands.length > 0) {
      const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
      if (step) {
        e.preventDefault();
        setSlashIndex((i) => (i + step + slashCommands.length) % slashCommands.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        insert(slashCommands[slashIndex]);
        return;
      }
      if (e.key === "Escape" && slashMenu) {
        e.preventDefault();
        dismissedSlashRef.current = slashMenu.start;
        setSlashMenu(null);
        return;
      }
    }

    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const key = e.key.toLowerCase();
      const command = e.shiftKey ? (key === "z" ? "redo" : undefined) : SHORTCUTS[key];
      if (command) {
        e.preventDefault();
        runCommand(command);
      }
      return;
    }

    const state = readState();
    if (e.key === "Enter" && !e.shiftKey) {
      const next = continueList(state);
      if (next) {
        e.preventDefault();
        apply(next);
      }
    } else if (e.key === "Tab") {
      e.preventDefault();
      apply(e.shiftKey ? outdent(state) : indent(state));
    } else if (PAIRS[e.key] && state.start !== state.end) {
      e.preventDefault();
      apply(insertAround(state, e.key, PAIRS[e.key]));
    }
  };

  /* --------------------------------- Images -------------------------------- */

  const noteIdRef = useRef(noteId);
  useEffect(() => {
    noteIdRef.current = noteId;
  }, [noteId]);

  const addImages = async (files: File[]) => {
    const images: string[] = [];
    for (const file of files) {
      if (!file.type.startsWith("image/")) {
        toast.error(`"${file.name}" is not an image`);
      } else if (file.size > MAX_IMAGE_SIZE) {
        toast.error(`"${file.name}" is too large. Images can be up to 5 MB.`);
      } else {
        const name = file.name.replace(/\.[^.]+$/, "").replace(/[[\]]/g, "") || "Image";
        try {
          images.push(`![${name}](${await mediaRepository.saveImage(file, name)})`);
        } catch {
          toast.error(`"${file.name}" could not be saved on this device`);
        }
      }
    }
    if (images.length === 0) return;
    if (noteId !== noteIdRef.current) {
      toast.error("The image was not added, because another note was opened");
      return;
    }
    const { text, end } = readState();
    const gap = end === 0 || text[end - 1] === "\n" ? "" : "\n\n";
    apply(replaceRange({ text, start: end, end }, end, end, `${gap}${images.join("\n\n")}\n`));
  };

  const imagesIn = (data: DataTransfer) =>
    Array.from(data.files).filter((file) => file.type.startsWith("image/"));

  const textClass = cn(TEXT_CLASS, isTypewriter && "pb-[50vh]");

  return (
    <div className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden">
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          void addImages(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />

      {!hideToolbar && <EditorToolbar {...undoState} onCommand={runCommand} onInsert={insert} />}

      {find && (
        <FindReplaceBar
          find={{ ...find, index: matchIndex }}
          count={matches.length}
          onChange={updateFind}
          onStep={stepFind}
          onReplace={replaceCurrent}
          onReplaceAll={replaceAll}
          onClose={closeFind}
        />
      )}

      <div className="relative min-h-0 flex-1">
        <div
          ref={scrollRef}
          onScroll={onScroll}
          className="h-full overflow-y-auto overscroll-contain"
        >
          <div className="mx-auto grid min-h-full max-w-3xl">
            {/* The same text again, invisible: it gives the textarea its height,
                shows the search matches and tells where the caret is. */}
            <div
              ref={mirrorRef}
              aria-hidden
              className={cn(textClass, "pointer-events-none text-transparent select-none")}
            >
              <MarkedText text={content} matches={matches} current={matchIndex} />
              {/* Keeps the last line, and the caret at the very end, measurable */}
              {"​"}
            </div>
            <textarea
              ref={textareaRef}
              value={content}
              onChange={handleChange}
              onSelect={handleSelect}
              onKeyDown={handleKeyDown}
              onBlur={() => setSlashMenu(null)}
              onPaste={(e) => {
                // Text copied from a document often brings a picture of itself along
                const images = imagesIn(e.clipboardData);
                if (images.length === 0 || e.clipboardData.getData("text/plain")) return;
                e.preventDefault();
                void addImages(images);
              }}
              onDrop={(e) => {
                const images = imagesIn(e.dataTransfer);
                if (images.length === 0) return;
                e.preventDefault();
                void addImages(images);
              }}
              aria-label="Note text"
              placeholder="Write in Markdown, or type / to insert something"
              spellCheck={false}
              className={cn(
                textClass,
                "resize-none overflow-hidden bg-transparent caret-primary outline-none placeholder:text-muted-foreground"
              )}
            />
          </div>
        </div>
        {slashMenu && slashCommands.length > 0 && (
          <SlashCommandMenu
            commands={slashCommands}
            selectedIndex={slashIndex}
            position={slashMenu.position}
            onSelect={insert}
          />
        )}
      </div>
    </div>
  );
}

function MarkedText({
  text,
  matches,
  current,
}: {
  text: string;
  matches: TextMatch[];
  current: number;
}) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  matches.forEach(({ start, end }, i) => {
    parts.push(
      text.slice(last, start),
      <mark
        key={start}
        className={cn(
          "rounded-xs text-transparent",
          i === current ? "bg-chart-2/60" : "bg-warning-container"
        )}
      >
        {text.slice(start, end)}
      </mark>
    );
    last = end;
  });
  parts.push(text.slice(last));
  return parts;
}
