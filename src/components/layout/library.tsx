"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUpDown,
  Copy,
  FileText,
  LayoutTemplate,
  MoreVertical,
  Pin,
  PinOff,
  Plus,
  Search,
  SearchX,
  Trash2,
  X,
} from "lucide-react";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { QuillLogo } from "@/components/layout/quill-logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IconButton } from "@/components/ui/icon-button";
import { EmptyState } from "@/components/ui/sheet";
import { useHorizontalSwipe } from "@/hooks/useHorizontalSwipe";
import { Note } from "@/lib/storage/schema";
import { stripInlineMarkdown } from "@/lib/tasks";
import { hapticTap } from "@/lib/ui/haptics";
import { cn, formatDate } from "@/lib/utils";

const SORTS = {
  updated_desc: "Last changed",
  updated_asc: "Oldest change first",
  created_desc: "Newest first",
  title_asc: "Title, A to Z",
  title_desc: "Title, Z to A",
};
type Sort = keyof typeof SORTS;

const SORT_KEY = "quill.sidebar.sort";
const WIDTH_KEY = "quill.sidebar.width";
const MIN_WIDTH = 260;
const MAX_WIDTH = 480;
const DEFAULT_WIDTH = 320;
const clampWidth = (width: number) => Math.round(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, width)));

function compare(sort: Sort) {
  return (a: Note, b: Note) => {
    switch (sort) {
      case "updated_asc":
        return a.updatedAt - b.updatedAt;
      case "created_desc":
        return b.createdAt - a.createdAt;
      case "title_asc":
        return a.title.localeCompare(b.title);
      case "title_desc":
        return b.title.localeCompare(a.title);
      default:
        return b.updatedAt - a.updatedAt;
    }
  };
}

/** Pinned notes first. The rest by day, when they are sorted by change. */
function groupNotes(notes: Note[], sort: Sort): { label: string; notes: Note[] }[] {
  const sorted = [...notes].sort(compare(sort));
  const groups = new Map<string, Note[]>();
  const now = new Date();
  const daysAgo = (days: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - days).getTime();
  for (const note of [...sorted.filter((n) => n.isPinned), ...sorted.filter((n) => !n.isPinned)]) {
    const label = note.isPinned
      ? "Pinned"
      : sort !== "updated_desc"
        ? "Notes"
        : note.updatedAt >= daysAgo(0)
          ? "Today"
          : note.updatedAt >= daysAgo(1)
            ? "Yesterday"
            : note.updatedAt >= daysAgo(7)
              ? "Last 7 days"
              : "Older";
    groups.set(label, [...(groups.get(label) ?? []), note]);
  }
  return Array.from(groups, ([label, group]) => ({ label, notes: group }));
}

/** The first words of a note, without its headings and marks. */
function getSnippet(note: Note): string {
  for (const line of note.content.slice(0, 2000).split("\n")) {
    const text = line.trim();
    if (!text || /^(#|!\[|```|>\s*\[!|\||-{3,}$)/.test(text)) continue;
    const plain = stripInlineMarkdown(
      text.replace(/^>\s*/, "").replace(/^(?:[-*+]|\d+\.)\s+(?:\[[ xX]\]\s*)?/, "")
    );
    if (plain) return plain.replace(/\[\[(?:[^\]|]+\|)?([^\]]+)\]\]/g, "$1").slice(0, 160);
  }
  return "No text yet";
}

interface NoteRowActions {
  onSelect: (id: string) => void;
  onTogglePin: (id: string) => void;
  onDuplicate: (id: string) => void;
  onMoveToTrash: (id: string) => void;
}

interface LibraryProps extends NoteRowActions {
  notes: Note[];
  noteCount: number;
  activeNoteId: string;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  tagCounts: { tag: string; count: number }[];
  selectedTag: string | null;
  onSelectTag: (tag: string | null) => void;
  onCreate: () => void;
  onOpenTemplates: () => void;
  /** Goes up each time the search field should take the focus. */
  searchRequest: number;
  className?: string;
}

export function Library({
  notes,
  noteCount,
  activeNoteId,
  searchQuery,
  onSearchChange,
  tagCounts,
  selectedTag,
  onSelectTag,
  onCreate,
  onOpenTemplates,
  searchRequest,
  className,
  ...rowActions
}: LibraryProps) {
  const asideRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [sort, setSort] = useState<Sort>("updated_desc");

  useEffect(() => {
    const savedWidth = Number(localStorage.getItem(WIDTH_KEY));
    if (savedWidth) setWidth(clampWidth(savedWidth));
    const savedSort = localStorage.getItem(SORT_KEY);
    if (savedSort && savedSort in SORTS) setSort(savedSort as Sort);
  }, []);

  useEffect(() => {
    if (searchRequest > 0) searchRef.current?.focus();
  }, [searchRequest]);

  const saveWidth = (next: number) => {
    setWidth(next);
    localStorage.setItem(WIDTH_KEY, String(next));
  };

  return (
    <aside
      ref={asideRef}
      aria-label="Library"
      style={{ "--library-width": `${width}px` } as React.CSSProperties}
      className={cn("relative flex min-h-0 w-full flex-col md:w-(--library-width) md:shrink-0", className)}
    >
      <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-3">
        <QuillLogo />
        <div className="md:hidden">
          <ThemeToggle />
        </div>
      </div>

      <div className="flex gap-2 px-4 pb-3 max-md:hidden">
        <Button onClick={onCreate} className="flex-1" title="New note (Alt+N)">
          <Plus />
          New note
        </Button>
        <IconButton icon={LayoutTemplate} label="Start from a template" onClick={onOpenTemplates} className="size-11" />
      </div>

      <div className="px-4">
        <div className="flex h-12 items-center rounded-full bg-muted pr-1 pl-4 focus-within:outline-2 focus-within:outline-primary md:bg-card">
          <Search className="size-5 shrink-0 text-muted-foreground" />
          <input
            ref={searchRef}
            type="search"
            enterKeyHint="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Escape") return;
              e.preventDefault();
              onSearchChange("");
              e.currentTarget.blur();
            }}
            placeholder="Search notes"
            aria-label="Search notes"
            className="h-full min-w-0 flex-1 bg-transparent px-3 text-base outline-none placeholder:text-muted-foreground sm:text-sm [&::-webkit-search-cancel-button]:hidden"
          />
          {searchQuery && <IconButton icon={X} label="Clear search" onClick={() => onSearchChange("")} />}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Sort notes" title="Sort notes">
                <ArrowUpDown />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              {Object.entries(SORTS).map(([value, label]) => (
                <DropdownMenuItem
                  key={value}
                  hint={sort === value ? "On" : undefined}
                  onSelect={() => {
                    setSort(value as Sort);
                    localStorage.setItem(SORT_KEY, value);
                  }}
                >
                  {label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {tagCounts.length > 0 && (
        <div role="group" aria-label="Show only notes with a tag" className="no-scrollbar flex shrink-0 gap-2 overflow-x-auto px-4 pt-3">
          {tagCounts.map(({ tag, count }) => (
            <button
              key={tag}
              type="button"
              aria-pressed={selectedTag === tag}
              onClick={() => onSelectTag(selectedTag === tag ? null : tag)}
              className={cn(
                "flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm pointer-coarse:h-10",
                selectedTag === tag ? "bg-primary text-primary-foreground" : "bg-card hover:bg-muted"
              )}
            >
              #{tag}
              <span className="text-xs opacity-75">{count}</span>
            </button>
          ))}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-1 pb-4 max-md:pb-24">
        {notes.length === 0 &&
          (noteCount === 0 ? (
            <EmptyState icon={FileText} title="No notes yet">
              Start with a new note, or pick a template.
            </EmptyState>
          ) : (
            <EmptyState icon={SearchX} title="Nothing found">
              <Button
                variant="text"
                onClick={() => {
                  onSearchChange("");
                  onSelectTag(null);
                }}
              >
                Show all notes
              </Button>
            </EmptyState>
          ))}
        {groupNotes(notes, sort).map((group) => (
          <section key={group.label}>
            <h2 className="px-1 pt-4 pb-2 text-sm font-medium text-muted-foreground">{group.label}</h2>
            <div className="group-list">
              {group.notes.map((note) => (
                <NoteRow key={note.id} note={note} isActive={note.id === activeNoteId} {...rowActions} />
              ))}
            </div>
          </section>
        ))}
      </div>

      <Button
        onClick={() => {
          hapticTap("medium");
          onCreate();
        }}
        className="absolute right-4 bottom-4 h-14 rounded-xl bg-primary-container px-5 text-base text-primary-container-foreground shadow-lg hover:bg-primary-container md:hidden"
      >
        <Plus className="size-6" />
        New note
      </Button>

      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Width of the library"
        aria-valuemin={MIN_WIDTH}
        aria-valuemax={MAX_WIDTH}
        aria-valuenow={width}
        tabIndex={0}
        title="Drag to resize, double-click to reset"
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          setWidth(clampWidth(e.clientX - asideRef.current!.getBoundingClientRect().left));
        }}
        onPointerUp={() => saveWidth(width)}
        onDoubleClick={() => saveWidth(DEFAULT_WIDTH)}
        onKeyDown={(e) => {
          const step = e.key === "ArrowRight" ? 16 : e.key === "ArrowLeft" ? -16 : 0;
          if (!step) return;
          e.preventDefault();
          saveWidth(clampWidth(width + step));
        }}
        className="absolute inset-y-6 -right-1.5 z-10 w-3 cursor-col-resize touch-none rounded-full transition-colors hover:bg-primary/30 max-md:hidden"
      />
    </aside>
  );
}

function NoteRow({
  note,
  isActive,
  onSelect,
  onTogglePin,
  onDuplicate,
  onMoveToTrash,
}: { note: Note; isActive: boolean } & NoteRowActions) {
  const [offset, setOffset] = useState(0);
  const swipe = useHorizontalSwipe({
    onMove: (distance) => setOffset(Math.max(-112, Math.min(112, distance))),
    onSwipeLeft: () => {
      hapticTap("medium");
      onMoveToTrash(note.id);
    },
    onSwipeRight: () => {
      hapticTap();
      onTogglePin(note.id);
    },
  });
  const PinIcon = note.isPinned ? PinOff : Pin;

  return (
    <div className="relative overflow-hidden">
      {offset !== 0 && (
        <div
          aria-hidden
          className={cn(
            "absolute inset-0 flex items-center px-5",
            offset > 0
              ? "bg-tertiary-container text-tertiary-container-foreground"
              : "justify-end bg-error-container text-error-container-foreground"
          )}
        >
          {offset > 0 ? <PinIcon className="size-5" /> : <Trash2 className="size-5" />}
        </div>
      )}
      <div
        {...swipe.bind}
        style={{ translate: `${offset}px 0` }}
        className={cn(
          "group relative flex touch-pan-y items-center",
          offset === 0 && "transition-[translate]",
          isActive ? "bg-tonal text-tonal-foreground" : "bg-card"
        )}
      >
        <button
          type="button"
          aria-current={isActive ? "true" : undefined}
          onClick={() => {
            if (!swipe.swipedRef.current) onSelect(note.id);
          }}
          className="state-layer min-w-0 flex-1 py-3 pr-12 pl-4 text-left select-none"
        >
          <span className="flex items-center gap-2">
            {note.isPinned && <Pin className="size-3.5 shrink-0 fill-current text-primary" aria-label="Pinned" />}
            <span className="truncate font-medium">{note.title || "Untitled"}</span>
          </span>
          <span className={cn("mt-0.5 line-clamp-2 text-sm break-words", !isActive && "text-muted-foreground")}>
            {getSnippet(note)}
          </span>
          <span className={cn("mt-1.5 block truncate text-xs", !isActive && "text-muted-foreground")}>
            {[formatDate(note.updatedAt), ...(note.tags ?? []).slice(0, 3).map((tag) => `#${tag}`)].join("  ")}
          </span>
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Options for ${note.title || "Untitled"}`}
              className="absolute top-1 right-1 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100 md:data-open:opacity-100 pointer-coarse:opacity-100"
            >
              <MoreVertical />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem icon={PinIcon} onSelect={() => onTogglePin(note.id)}>
              {note.isPinned ? "Unpin" : "Pin to top"}
            </DropdownMenuItem>
            <DropdownMenuItem icon={Copy} onSelect={() => onDuplicate(note.id)}>
              Duplicate
            </DropdownMenuItem>
            <DropdownMenuItem icon={Trash2} danger onSelect={() => onMoveToTrash(note.id)}>
              Move to trash
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
