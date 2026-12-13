"use client";

import { useMemo, useRef, useState } from "react";
import { FileText, LucideIcon, Plus, Search } from "lucide-react";
import { Sheet } from "@/components/ui/sheet";
import { AppAction } from "@/lib/actions";
import { Note } from "@/lib/storage/schema";
import { cn, formatDate } from "@/lib/utils";

interface Result {
  id: string;
  group: string;
  icon: LucideIcon;
  label: string;
  hint?: string;
  run: () => void;
}

const MAX_NOTES = 8;

/** 3 when the name starts with the query, 2 when it contains it, 1 when the rest does, else 0. */
function score(query: string, name: string, rest: string): number {
  const title = name.toLowerCase();
  if (title.startsWith(query)) return 3;
  if (title.includes(query)) return 2;
  const all = `${title} ${rest.toLowerCase()}`;
  return query.split(/\s+/).every((word) => all.includes(word)) ? 1 : 0;
}

function best<T>(items: T[], getScore: (item: T) => number): T[] {
  return items
    .map((item) => ({ item, value: getScore(item) }))
    .filter(({ value }) => value > 0)
    .sort((a, b) => b.value - a.value)
    .map(({ item }) => item);
}

/** Finds every note and everything the app can do. */
export function SearchSheet({
  open,
  onOpenChange,
  notes,
  actions,
  onOpenNote,
  onCreateNote,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  notes: Note[];
  actions: AppAction[];
  onOpenNote: (id: string) => void;
  onCreateNote: (title: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const results = useMemo<Result[]>(() => {
    if (!open) return [];
    const text = query.trim().toLowerCase();
    const recent = [...notes].sort((a, b) => b.updatedAt - a.updatedAt);
    const foundNotes = text ? best(recent, (n) => score(text, n.title, n.content)) : recent;
    const enabled = actions.filter((action) => !action.disabled);
    const foundActions = text
      ? best(enabled, (a) => score(text, a.label, `${a.group} ${a.keywords ?? ""}`))
      : enabled.filter((a) => !a.searchOnly);
    const noteResults: Result[] = foundNotes.slice(0, text ? MAX_NOTES : 5).map((note) => ({
      id: note.id,
      group: text ? "Notes" : "Recent notes",
      icon: FileText,
      label: note.title || "Untitled",
      hint: formatDate(note.updatedAt),
      run: () => onOpenNote(note.id),
    }));
    const actionResults: Result[] = foundActions.map(({ id, icon, label, shortcut, run }) => ({
      id,
      group: "Actions",
      icon,
      label,
      hint: shortcut,
      run,
    }));
    // A word in an action's name beats the same word somewhere in a note
    const actionsFirst =
      !!text &&
      !!foundActions[0] &&
      score(text, foundActions[0].label, "") > score(text, foundNotes[0]?.title ?? "", "");
    const list = actionsFirst ? [...actionResults, ...noteResults] : [...noteResults, ...actionResults];
    if (text && !notes.some((note) => note.title.toLowerCase() === text)) {
      const title = query.trim();
      list.push({
        id: "create",
        group: "New note",
        icon: Plus,
        label: `Create "${title}"`,
        run: () => onCreateNote(title),
      });
    }
    return list;
  }, [open, query, notes, actions, onOpenNote, onCreateNote]);

  const change = (next: boolean) => {
    if (!next) {
      setQuery("");
      setIndex(0);
    }
    onOpenChange(next);
  };

  const choose = (result: Result | undefined) => {
    if (!result) return;
    change(false);
    result.run();
  };

  const move = (step: number) => {
    if (results.length === 0) return;
    const next = (index + step + results.length) % results.length;
    setIndex(next);
    listRef.current?.querySelectorAll("[role=option]")[next]?.scrollIntoView({ block: "nearest" });
  };

  return (
    <Sheet
      open={open}
      onOpenChange={change}
      title="Search"
      desktop="dialog"
      size="md"
      bodyClassName="flex h-[60dvh] flex-col overflow-hidden pt-1"
    >
      <div className="flex h-12 shrink-0 items-center gap-3 rounded-full bg-muted px-4 focus-within:outline-2 focus-within:outline-primary">
        <Search className="size-5 shrink-0 text-muted-foreground" />
        <input
          data-autofocus
          role="combobox"
          aria-expanded="true"
          aria-controls="search-results"
          aria-activedescendant={results[index] && `result-${results[index].id}`}
          aria-label="Search notes and actions"
          placeholder="Notes and actions"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIndex(0);
            listRef.current?.scrollTo(0, 0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "ArrowDown") move(1);
            else if (e.key === "ArrowUp") move(-1);
            else if (e.key === "Enter") choose(results[index]);
            else return;
            e.preventDefault();
          }}
          className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
      </div>
      <div
        ref={listRef}
        id="search-results"
        role="listbox"
        aria-label="Results"
        className="-mx-2 mt-2 min-h-0 flex-1 overflow-y-auto"
      >
        {results.map((result, i) => (
          <div key={result.id}>
            {result.group !== results[i - 1]?.group && (
              <p className="px-4 pt-3 pb-1 text-sm font-medium text-muted-foreground">{result.group}</p>
            )}
            <div
              id={`result-${result.id}`}
              role="option"
              aria-selected={i === index}
              onClick={() => choose(result)}
              onPointerMove={() => i !== index && setIndex(i)}
              className={cn(
                "flex min-h-11 cursor-pointer items-center gap-4 rounded-full px-4 text-sm",
                i === index && "bg-tonal text-tonal-foreground"
              )}
            >
              <result.icon className="size-5 shrink-0 text-primary" />
              <span className="min-w-0 flex-1 truncate">{result.label}</span>
              {result.hint && <span className="shrink-0 text-xs opacity-75">{result.hint}</span>}
            </div>
          </div>
        ))}
      </div>
    </Sheet>
  );
}
