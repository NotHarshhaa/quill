"use client";

import type { SaveStatus } from "@/hooks/useNotes";
import { cn } from "@/lib/utils";

export function StatusBar({
  saveStatus,
  words,
  characters,
  caret,
  goal,
  syncScroll,
  onToggleSyncScroll,
}: {
  saveStatus: SaveStatus;
  words: number;
  characters: number;
  caret: { line: number; column: number };
  goal: number;
  /** Left out when only one side is shown. */
  syncScroll?: boolean;
  onToggleSyncScroll: () => void;
}) {
  return (
    <footer className="flex h-9 shrink-0 items-center gap-5 px-4 text-xs whitespace-nowrap text-muted-foreground max-md:hidden">
      <span className="flex items-center gap-2">
        <span className={cn("size-2 rounded-full", saveStatus === "saved" ? "bg-primary" : "bg-chart-2")} />
        {saveStatus === "saved" ? "Saved" : "Saving"}
      </span>
      <span>
        {words.toLocaleString()} {words === 1 ? "word" : "words"}
      </span>
      <span>{Math.max(1, Math.ceil(words / 200))} min read</span>
      <span className="max-lg:hidden">{characters.toLocaleString()} characters</span>
      <span className="max-lg:hidden">
        Line {caret.line}, column {caret.column}
      </span>
      {goal > 0 && (
        <span className="flex items-center gap-2">
          <span className="h-1.5 w-20 overflow-hidden rounded-full bg-border">
            <span
              className="block h-full rounded-full bg-primary"
              style={{ width: `${Math.min(100, (words / goal) * 100)}%` }}
            />
          </span>
          {words >= goal ? "Goal reached" : `${goal - words} words to your goal`}
        </span>
      )}
      {syncScroll !== undefined && (
        <label className="ml-auto flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={syncScroll}
            onChange={onToggleSyncScroll}
            className="size-4 accent-primary"
          />
          Scroll together
        </label>
      )}
    </footer>
  );
}
