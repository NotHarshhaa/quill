"use client";

import { useState } from "react";

/** The title of the open note, which can be changed right here. */
export function NoteTitle({ title, onRename }: { title: string; onRename: (title: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <input
      value={draft ?? title}
      onFocus={() => setDraft(title)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        const next = draft?.trim();
        if (next && next !== title) onRename(next);
        setDraft(null);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          e.preventDefault();
          setDraft(title);
          const input = e.currentTarget;
          // Let the old title land first, so leaving the field changes nothing
          requestAnimationFrame(() => input.blur());
        }
      }}
      aria-label="Note title"
      placeholder="Untitled"
      className="block w-full min-w-0 truncate rounded-lg bg-transparent px-2 py-0.5 text-base font-medium outline-none hover:bg-muted focus:bg-muted"
    />
  );
}
