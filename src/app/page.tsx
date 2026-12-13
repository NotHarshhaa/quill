"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import {
  BookOpen,
  CalendarDays,
  ChartColumn,
  ClipboardCopy,
  Columns2,
  Copy,
  Download,
  Eye,
  FileText,
  FileUp,
  Hash,
  Headphones,
  History,
  Keyboard,
  LayoutTemplate,
  ListTodo,
  ListTree,
  Maximize,
  Minimize2,
  Moon,
  Network,
  PanelLeft,
  PenLine,
  Pin,
  PinOff,
  Plus,
  Printer,
  Scan,
  Search,
  Settings,
  Sparkles,
  TextSearch,
  Trash2,
  Type,
} from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { BottomNav } from "@/components/layout/bottom-nav";
import { Library } from "@/components/layout/library";
import { NoteHeader } from "@/components/layout/note-header";
import { OutlinePanel, OutlineSheet } from "@/components/layout/outline";
import { StatusBar } from "@/components/layout/status-bar";
import { ViewMode, Workspace } from "@/components/layout/workspace";
import { PrintNote, printNote } from "@/components/preview/print-note";
import { FocusSheet } from "@/components/sheets/focus-sheet";
import { GraphSheet } from "@/components/sheets/graph-sheet";
import { HistorySheet } from "@/components/sheets/history-sheet";
import { InsightsSheet } from "@/components/sheets/insights-sheet";
import { MoreSheet } from "@/components/sheets/more-sheet";
import { SearchSheet } from "@/components/sheets/search-sheet";
import { SettingsSheet } from "@/components/sheets/settings-sheet";
import { ShortcutsSheet } from "@/components/sheets/shortcuts-sheet";
import { TagsSheet } from "@/components/sheets/tags-sheet";
import { TasksSheet } from "@/components/sheets/tasks-sheet";
import { TemplatesSheet } from "@/components/sheets/templates-sheet";
import { ToolsSheet } from "@/components/sheets/tools-sheet";
import { TrashSheet } from "@/components/sheets/trash-sheet";
import { UpdateSheet, useUpdateNotice } from "@/components/sheets/update-sheet";
import { WELCOME_KEY, WelcomeSheet } from "@/components/sheets/welcome-sheet";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, ConfirmRequest } from "@/components/ui/confirm-dialog";
import { IconButton } from "@/components/ui/icon-button";
import { EmptyState } from "@/components/ui/sheet";
import { useEditorState } from "@/hooks/useEditorState";
import { useKeyboardInset } from "@/hooks/useKeyboardInset";
import { useIsPhone, useMediaQuery } from "@/hooks/useMediaQuery";
import { useNotes } from "@/hooks/useNotes";
import { AppAction, matchesShortcut } from "@/lib/actions";
import { AI_ACTIONS, useAIActions } from "@/lib/ai/useAIActions";
import { dailyNoteContent, formatDailyTitle, isDailyNoteFor } from "@/lib/dailyNote";
import { EditorCommand, emitEditorCommand } from "@/lib/editor/editorCommands";
import { revealHeading } from "@/lib/markdown/outline";
import { mediaRepository } from "@/lib/storage/mediaRepository";
import { notesRepository } from "@/lib/storage/notesRepository";
import { renameTag } from "@/lib/tagging";
import { setTaskChecked } from "@/lib/tasks";
import { closeTopOverlay, isOverlayOpen } from "@/lib/ui/overlayStack";
import { isNativeAppEnvironment } from "@/lib/updater/update-checker";
import { cn, countWords, downloadFile } from "@/lib/utils";

type SheetName =
  | "focus"
  | "graph"
  | "history"
  | "insights"
  | "more"
  | "outline"
  | "search"
  | "settings"
  | "shortcuts"
  | "tags"
  | "tasks"
  | "templates"
  | "tools"
  | "trash"
  | "update"
  | "welcome";

const SYNC_SCROLL_KEY = "quill.sync_scroll";
const GOAL_KEY = "quill.goal";

/** Runs after the next time the page is drawn, when a changed view is there. */
const afterPaint = (run: () => void) => requestAnimationFrame(() => requestAnimationFrame(run));

function pickFiles(accept: string, multiple = false): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.multiple = multiple;
    input.onchange = () => resolve(Array.from(input.files ?? []));
    input.click();
  });
}

const isTyping = () =>
  document.activeElement instanceof HTMLElement &&
  document.activeElement.matches("input, textarea, [contenteditable]");

export default function QuillPage() {
  // Has to come before useNotes, which may report a problem while loading
  useEffect(() => {
    notesRepository.setErrorHandler((message) => toast.error(message, { duration: 10000 }));
  }, []);

  const store = useNotes();
  const { activeNote, activeNoteId, content, editNote, selectNote, createNote } = store;
  const tools = useAIActions(activeNote, content, editNote);
  const { typewriter } = useEditorState();
  const { resolvedTheme, setTheme } = useTheme();
  const isPhone = useIsPhone();
  const isWide = useMediaQuery("(min-width: 1280px)");
  const isKeyboardOpen = useKeyboardInset() > 0;

  const [chosenView, setViewMode] = useState<ViewMode>("split");
  const viewMode = isPhone && chosenView === "split" ? "editor" : chosenView;
  /** Phones show either the list of notes or the open note. */
  const [phoneScreen, setPhoneScreen] = useState<"notes" | "note">("note");
  const [isLibraryOpen, setIsLibraryOpen] = useState(true);
  const [isOutlineOpen, setIsOutlineOpen] = useState(true);
  const [isZen, setIsZen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [syncScroll, setSyncScroll] = useState(true);
  const [goal, setGoal] = useState(0);
  const [caret, setCaret] = useState({ line: 1, column: 1 });
  const [searchRequest, setSearchRequest] = useState(0);
  const [sheet, setSheet] = useState<SheetName | null>(null);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);

  const words = useMemo(() => countWords(content), [content]);

  useEffect(() => {
    setIsLibraryOpen(window.innerWidth >= 1024);
    setSyncScroll(localStorage.getItem(SYNC_SCROLL_KEY) !== "false");
    setGoal(Number(localStorage.getItem(GOAL_KEY)) || 0);
    if (localStorage.getItem(WELCOME_KEY) !== "false") setSheet("welcome");
    const onFullscreen = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => document.removeEventListener("fullscreenchange", onFullscreen);
  }, []);

  useUpdateNotice(() => setSheet("update"));

  // The colour of Android's status bar icons
  useEffect(() => {
    if (resolvedTheme) window.AndroidBridge?.setDarkMode?.(resolvedTheme === "dark");
  }, [resolvedTheme]);

  const showNav = isPhone && !isZen && !isKeyboardOpen;
  useEffect(() => {
    const height = isPhone ? (showNav ? 72 : 0) : isZen ? 0 : 36;
    document.documentElement.style.setProperty("--bottom-bar-h", `${height}px`);
  }, [isPhone, showNav, isZen]);

  // Say it once, when typing brings the note over the goal
  const lastCountRef = useRef({ id: "", words: 0 });
  useEffect(() => {
    const last = lastCountRef.current;
    if (goal > 0 && last.id === activeNoteId && last.words < goal && words >= goal) {
      toast.success(`You reached your goal of ${goal} words`);
    }
    lastCountRef.current = { id: activeNoteId, words };
  }, [words, goal, activeNoteId]);

  const openNote = useCallback(
    (id: string) => {
      selectNote(id);
      setCaret({ line: 1, column: 1 });
      setPhoneScreen("note");
      setSheet(null);
    },
    [selectNote]
  );

  /** A new note is there to be written in. */
  const startNote = useCallback(
    (initial?: { title?: string; content?: string }) => {
      createNote(initial);
      setPhoneScreen("note");
      setSheet(null);
      setViewMode((mode) => (mode === "preview" ? "editor" : mode));
      setCaret({ line: 1, column: 1 });
      afterPaint(() => emitEditorCommand("focus"));
    },
    [createNote]
  );

  const createTitledNote = useCallback(
    (title: string) => startNote({ title, content: `# ${title}\n\n` }),
    [startNote]
  );

  const openDailyNote = () => {
    const existing = store.allNotes.find((note) => isDailyNoteFor(note));
    if (existing) {
      openNote(existing.id);
      return;
    }
    const title = formatDailyTitle();
    startNote({ title, content: dailyNoteContent(title) });
  };

  const moveToTrash = (id: string) => {
    store.moveToTrash(id);
    if (id === activeNoteId) setPhoneScreen("notes");
    toast("Note moved to the trash", {
      action: { label: "Undo", onClick: () => store.restoreFromTrash(id) },
    });
  };

  const importFiles = async () => {
    const files = await pickFiles(".md,.markdown,.txt,text/markdown,text/plain", true);
    const notes = await Promise.all(
      files.map(async (file) => notesRepository.createNoteFromMarkdown(file.name, await file.text()))
    );
    if (notes.length === 0) return;
    store.addNotes(notes);
    setPhoneScreen("note");
    setSheet(null);
    toast.success(notes.length === 1 ? `"${notes[0].title}" imported` : `${notes.length} notes imported`);
  };

  const backUp = async () => {
    try {
      const notes = store.getAllNotes();
      const images = await mediaRepository.exportImages(
        notes.flatMap((note) => [note.content, ...(note.revisions ?? []).map((r) => r.content)])
      );
      const date = new Date().toISOString().slice(0, 10);
      downloadFile(
        `quill-backup-${date}.json`,
        notesRepository.createBackup({ notes, images }),
        "application/json"
      );
    } catch (error) {
      console.error(error);
      toast.error("The backup could not be made");
    }
  };

  const restoreBackup = async () => {
    const [file] = await pickFiles(".json,application/json");
    if (!file) return;
    try {
      const backup = notesRepository.readBackup(await file.text());
      setConfirmRequest({
        title: "Replace your notes?",
        description: `The ${backup.notes.length} notes in this backup take the place of all notes that are here now. This cannot be undone.`,
        confirmLabel: "Replace",
        onConfirm: async () => {
          try {
            await mediaRepository.importImages(backup.images);
          } catch (error) {
            console.error(error);
            toast.error("The notes are back, but their images could not be saved");
          }
          store.replaceAllNotes(backup.notes);
          setSheet(null);
          toast.success("Backup restored");
        },
      });
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const jumpToHeading = (id: string) => {
    setSheet(null);
    if (viewMode === "editor") setViewMode(isPhone ? "preview" : "split");
    afterPaint(() => revealHeading(id));
  };

  /** Commands for the text need the text on the screen. */
  const runInEditor = (command: EditorCommand) => {
    setPhoneScreen("note");
    if (viewMode === "preview") setViewMode("editor");
    afterPaint(() => emitEditorCommand(command));
  };

  const toggleSyncScroll = () => {
    setSyncScroll(!syncScroll);
    localStorage.setItem(SYNC_SCROLL_KEY, String(!syncScroll));
  };

  const toggleOutline = () => {
    if (isWide && !isZen) setIsOutlineOpen(!isOutlineOpen);
    else setSheet("outline");
  };

  const open = (name: SheetName) => () => setSheet(name);
  const noNote = !activeNote;

  const actions: AppAction[] = [
    { id: "new", group: "Create", label: "New note", icon: Plus, shortcut: "Alt+N", run: () => startNote() },
    {
      id: "daily",
      group: "Create",
      label: "Today's note",
      icon: CalendarDays,
      keywords: "daily journal diary",
      shortcut: "Ctrl+Shift+D",
      run: openDailyNote,
    },
    { id: "templates", group: "Create", label: "Start from a template", icon: LayoutTemplate, run: open("templates") },
    {
      id: "import",
      group: "Create",
      label: "Import files",
      icon: FileUp,
      keywords: "markdown md txt upload",
      run: () => void importFiles(),
    },
    {
      id: "pin",
      group: "Note",
      label: activeNote?.isPinned ? "Unpin" : "Pin to top",
      icon: activeNote?.isPinned ? PinOff : Pin,
      keywords: "favourite favorite star",
      disabled: noNote,
      run: () => store.togglePinNote(activeNoteId),
    },
    {
      id: "duplicate",
      group: "Note",
      label: "Duplicate",
      icon: Copy,
      keywords: "copy clone",
      disabled: noNote,
      run: () => {
        store.duplicateNote(activeNoteId);
        toast("This is the copy");
      },
    },
    {
      id: "copy",
      group: "Note",
      label: "Copy text",
      icon: ClipboardCopy,
      keywords: "markdown clipboard share",
      disabled: noNote,
      run: () =>
        navigator.clipboard.writeText(content).then(
          () => toast.success("Text copied"),
          () => toast.error("The text could not be copied")
        ),
    },
    {
      id: "download",
      group: "Note",
      label: "Download as Markdown",
      icon: Download,
      keywords: "export save md file",
      disabled: noNote,
      run: () => downloadFile(`${activeNote?.title || "Untitled"}.md`, content, "text/markdown"),
    },
    {
      id: "print",
      group: "Note",
      label: "Print or save as PDF",
      icon: Printer,
      keywords: "export paper",
      disabled: noNote,
      run: printNote,
    },
    {
      id: "history",
      group: "Note",
      label: "Older versions",
      icon: History,
      keywords: "revisions history restore",
      disabled: noNote,
      run: open("history"),
    },
    {
      id: "trash-note",
      group: "Note",
      label: "Move to trash",
      icon: Trash2,
      keywords: "delete remove",
      danger: true,
      disabled: noNote,
      run: () => moveToTrash(activeNoteId),
    },
    {
      id: "outline",
      group: "View",
      label: "Outline",
      icon: ListTree,
      keywords: "headings contents links",
      shortcut: "Ctrl+Shift+O",
      active: !isPhone && isWide ? isOutlineOpen : undefined,
      disabled: noNote,
      run: toggleOutline,
    },
    {
      id: "zen",
      group: "View",
      label: "Only the note",
      icon: Scan,
      keywords: "zen focus distraction free",
      shortcut: "Ctrl+Shift+F",
      disabled: noNote,
      run: () => {
        setPhoneScreen("note");
        setIsZen(!isZen);
      },
    },
    {
      id: "typewriter",
      group: "View",
      label: "Keep the line in the middle",
      icon: Type,
      keywords: "typewriter scrolling",
      active: typewriter,
      disabled: noNote,
      run: () => runInEditor("typewriter"),
    },
    {
      id: "view-editor",
      group: "View",
      label: "Write",
      icon: PenLine,
      keywords: "editor text",
      shortcut: "Ctrl+1",
      searchOnly: true,
      run: () => setViewMode("editor"),
    },
    {
      id: "view-preview",
      group: "View",
      label: "Read",
      icon: Eye,
      keywords: "preview page",
      shortcut: "Ctrl+3",
      searchOnly: true,
      run: () => setViewMode("preview"),
    },
    {
      id: "theme",
      group: "View",
      label: "Switch between light and dark",
      icon: Moon,
      keywords: "theme colour color",
      searchOnly: true,
      run: () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
    },
    { id: "tasks", group: "Library", label: "Tasks", icon: ListTodo, keywords: "todo checklist", run: open("tasks") },
    { id: "tags", group: "Library", label: "Tags", icon: Hash, keywords: "rename merge", run: open("tags") },
    {
      id: "graph",
      group: "Library",
      label: "How notes connect",
      icon: Network,
      keywords: "knowledge graph links map",
      shortcut: "Ctrl+G",
      run: open("graph"),
    },
    {
      id: "insights",
      group: "Library",
      label: "Writing insights",
      icon: ChartColumn,
      keywords: "statistics analytics words activity",
      run: open("insights"),
    },
    { id: "trash", group: "Library", label: "Trash", icon: Trash2, keywords: "deleted restore", run: open("trash") },
    {
      id: "find",
      group: "Writing tools",
      label: "Find and replace",
      icon: TextSearch,
      shortcut: "Ctrl+F",
      disabled: noNote,
      run: () => runInEditor("find"),
    },
    {
      id: "tools",
      group: "Writing tools",
      label: "Writing tools",
      icon: Sparkles,
      keywords: "ai model assistant",
      searchOnly: true,
      run: open("tools"),
    },
    ...AI_ACTIONS.map(
      ({ action, title, description, icon }): AppAction => ({
        id: action,
        group: "Writing tools",
        label: title,
        icon,
        keywords: `ai ${description}`,
        disabled: noNote,
        searchOnly: true,
        run: () => void tools.run(action),
      })
    ),
    {
      id: "focus",
      group: "Writing tools",
      label: "Focus timer and sounds",
      icon: Headphones,
      keywords: "pomodoro ambient rain music",
      run: open("focus"),
    },
    {
      id: "settings",
      group: "App",
      label: "Settings",
      icon: Settings,
      keywords: "backup restore theme goal version update",
      run: open("settings"),
    },
    {
      id: "welcome",
      group: "App",
      label: "About Quill",
      icon: BookOpen,
      keywords: "welcome help",
      searchOnly: true,
      run: open("welcome"),
    },
  ];
  if (!isPhone) {
    actions.push(
      {
        id: "view-split",
        group: "View",
        label: "Split",
        icon: Columns2,
        keywords: "side by side both",
        shortcut: "Ctrl+2",
        searchOnly: true,
        run: () => setViewMode("split"),
      },
      {
        id: "library",
        group: "View",
        label: "Library",
        icon: PanelLeft,
        keywords: "sidebar notes",
        shortcut: "Ctrl+B",
        notWhileTyping: true,
        searchOnly: true,
        run: () => setIsLibraryOpen(!isLibraryOpen),
      },
      {
        id: "fullscreen",
        group: "View",
        label: "Full screen",
        icon: Maximize,
        active: isFullscreen,
        run: () => {
          if (document.fullscreenElement) void document.exitFullscreen();
          else document.documentElement.requestFullscreen().catch(() => toast.error("Full screen is not available"));
        },
      },
      {
        id: "shortcuts",
        group: "App",
        label: "Keyboard shortcuts",
        icon: Keyboard,
        keywords: "keys help",
        run: open("shortcuts"),
      },
      {
        id: "search",
        group: "App",
        label: "Search everything",
        icon: Search,
        shortcut: "Ctrl+K",
        searchOnly: true,
        run: open("search"),
      }
    );
  }
  const menuActions = actions.filter((action) => !action.searchOnly);

  // The listeners below stay the same and always use the latest values
  const latest = useRef({ actions, isZen, phoneScreen });
  useEffect(() => {
    latest.current = { actions, isZen, phoneScreen };
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || isOverlayOpen()) return;
      if (e.key === "Escape") {
        if (latest.current.isZen) setIsZen(false);
        return;
      }
      const action = latest.current.actions.find(
        ({ shortcut, disabled, notWhileTyping }) =>
          shortcut && !disabled && matchesShortcut(e, shortcut) && !(notWhileTyping && isTyping())
      );
      if (!action) return;
      e.preventDefault();
      action.run();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const listener = App.addListener("backButton", () => {
      if (closeTopOverlay()) return;
      if (latest.current.isZen) setIsZen(false);
      else if (latest.current.phoneScreen === "note") setPhoneScreen("notes");
      else void App.exitApp();
    });
    return () => void listener.then((handle) => handle.remove());
  }, []);

  if (!store.isLoaded) return <div className="h-dvh" />;

  const bind = (name: SheetName) => ({
    open: sheet === name,
    onOpenChange: (isOpen: boolean) =>
      setSheet((current) => (isOpen ? name : current === name ? null : current)),
  });
  const outline = {
    content,
    backlinks: store.backlinks,
    onJump: jumpToHeading,
    onOpenNote: openNote,
    onOpenHistory: open("history"),
  };
  const showLibrary = !isZen && (isPhone ? phoneScreen === "notes" || noNote : isLibraryOpen);
  const showNote = !isPhone || (phoneScreen === "note" && !noNote);

  return (
    <div
      className="flex flex-col overflow-hidden bg-background"
      style={{
        height: "var(--app-h, 100dvh)",
        paddingTop: "var(--safe-top)",
        paddingLeft: "var(--safe-left)",
        paddingRight: "var(--safe-right)",
      }}
    >
      <div className="flex min-h-0 flex-1">
        <Library
          className={cn(!showLibrary && "hidden")}
          notes={store.notes}
          noteCount={store.allNotes.length}
          activeNoteId={activeNoteId}
          searchQuery={store.searchQuery}
          onSearchChange={store.setSearchQuery}
          tagCounts={store.tagCounts}
          selectedTag={store.selectedTag}
          onSelectTag={store.setSelectedTag}
          onCreate={() => startNote()}
          onOpenTemplates={open("templates")}
          searchRequest={searchRequest}
          onSelect={openNote}
          onTogglePin={store.togglePinNote}
          onDuplicate={store.duplicateNote}
          onMoveToTrash={moveToTrash}
        />

        <main className={cn("flex min-w-0 flex-1 flex-col md:px-2", !showNote && "hidden")}>
          {activeNote ? (
            <>
              {!isZen && (
                <NoteHeader
                  title={activeNote.title}
                  status={`${store.saveStatus === "saved" ? "Saved" : "Saving"}, ${words} ${words === 1 ? "word" : "words"}`}
                  onRename={(title) => store.renameNote(activeNoteId, title)}
                  viewMode={viewMode}
                  onViewModeChange={setViewMode}
                  isPhone={isPhone}
                  isLibraryOpen={isLibraryOpen}
                  onToggleLibrary={() => setIsLibraryOpen(!isLibraryOpen)}
                  onBack={() => setPhoneScreen("notes")}
                  onOpenSearch={open("search")}
                  onOpenTools={open("tools")}
                  actions={menuActions}
                />
              )}
              <Workspace
                viewMode={viewMode}
                syncScroll={syncScroll}
                canSwipe={isPhone && !isZen && !isKeyboardOpen}
                hideToolbar={isZen}
                onViewModeChange={setViewMode}
                noteId={activeNoteId}
                content={content}
                onChange={store.setContent}
                onCaretChange={setCaret}
                backlinks={store.backlinks}
                onToggleTask={(index) => store.setContent(setTaskChecked(content, index))}
                onOpenWikiLink={store.openWikiLink}
              />
              {!isZen && (
                <StatusBar
                  saveStatus={store.saveStatus}
                  words={words}
                  characters={content.length}
                  caret={caret}
                  goal={goal}
                  syncScroll={viewMode === "split" ? syncScroll : undefined}
                  onToggleSyncScroll={toggleSyncScroll}
                />
              )}
            </>
          ) : (
            <div className="m-auto">
              <EmptyState icon={FileText} title="No notes yet">
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <Button onClick={() => startNote()}>New note</Button>
                  <Button variant="tonal" onClick={open("templates")}>
                    Use a template
                  </Button>
                  {store.trashedNotes.length > 0 && (
                    <Button variant="text" onClick={open("trash")}>
                      Open the trash
                    </Button>
                  )}
                </div>
              </EmptyState>
            </div>
          )}
        </main>

        {isWide && isOutlineOpen && !isZen && activeNote && (
          <OutlinePanel {...outline} onClose={() => setIsOutlineOpen(false)} />
        )}
      </div>

      {showNav && (
        <BottomNav
          active={sheet === "tools" || sheet === "more" ? sheet : showNote ? "write" : "notes"}
          onSelect={(tab) => {
            if (tab === "tools" || tab === "more") {
              setSheet(tab);
              return;
            }
            setSheet(null);
            if (tab === "write" && noNote) startNote();
            else if (tab === "notes" && phoneScreen === "notes") setSearchRequest((count) => count + 1);
            setPhoneScreen(tab === "write" ? "note" : "notes");
          }}
        />
      )}

      {isZen && (
        <div className="fixed z-40" style={{ top: "calc(var(--safe-top) + 0.75rem)", right: "0.75rem" }}>
          <IconButton
            icon={Minimize2}
            label="Back to everything"
            shortcut="Esc"
            side="left"
            onClick={() => setIsZen(false)}
            className="bg-muted"
          />
        </div>
      )}

      <SearchSheet
        {...bind("search")}
        notes={store.allNotes}
        actions={actions}
        onOpenNote={openNote}
        onCreateNote={createTitledNote}
      />
      <MoreSheet {...bind("more")} actions={menuActions} />
      <ToolsSheet {...bind("tools")} tools={tools} />
      <TasksSheet
        {...bind("tasks")}
        notes={store.allNotes}
        onToggleTask={(id, index, checked) => editNote(id, (text) => setTaskChecked(text, index, checked))}
        onOpenNote={openNote}
      />
      <TagsSheet
        {...bind("tags")}
        tags={store.tagCounts}
        onRename={(from, to) => {
          const count = store.editAllNotes((text) => renameTag(text, from, to));
          toast.success(`#${from} is now #${to} in ${count} ${count === 1 ? "note" : "notes"}`);
        }}
      />
      <TrashSheet
        {...bind("trash")}
        notes={store.trashedNotes}
        onRestore={(id) => {
          store.restoreFromTrash(id);
          toast.success("Note put back");
        }}
        onDelete={store.deleteForever}
        onEmpty={store.emptyTrash}
        onConfirm={setConfirmRequest}
      />
      <TemplatesSheet {...bind("templates")} onSelect={(template) => startNote(template.build())} />
      <GraphSheet {...bind("graph")} notes={store.allNotes} activeNoteId={activeNoteId} onOpenNote={openNote} />
      <InsightsSheet {...bind("insights")} note={activeNote} notes={store.allNotes} />
      <FocusSheet {...bind("focus")} />
      <ShortcutsSheet {...bind("shortcuts")} actions={actions} />
      <SettingsSheet
        {...bind("settings")}
        goal={goal}
        onGoalChange={(next) => {
          setGoal(next);
          localStorage.setItem(GOAL_KEY, String(next));
        }}
        onBackup={() => void backUp()}
        onRestore={() => void restoreBackup()}
        onImport={() => void importFiles()}
        onCheckForUpdates={isNativeAppEnvironment() ? open("update") : undefined}
      />
      <UpdateSheet {...bind("update")} />
      <WelcomeSheet
        {...bind("welcome")}
        onOpenChange={(isOpen) => {
          if (!isOpen) localStorage.setItem(WELCOME_KEY, "false");
          bind("welcome").onOpenChange(isOpen);
        }}
      />
      {activeNote && (
        <>
          <OutlineSheet {...bind("outline")} {...outline} />
          <HistorySheet
            {...bind("history")}
            note={activeNote}
            onRestore={(text) => {
              editNote(activeNoteId, () => text, { keepRevision: true });
              toast.success("Older version is back");
            }}
          />
          <PrintNote content={content} title={activeNote.title || "Untitled"} />
        </>
      )}
      <ConfirmDialog request={confirmRequest} onClose={() => setConfirmRequest(null)} />
    </div>
  );
}
