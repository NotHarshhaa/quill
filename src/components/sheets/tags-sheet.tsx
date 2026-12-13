"use client";

import { useState } from "react";
import { Hash } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, ListRow, Sheet } from "@/components/ui/sheet";
import { normalizeTag } from "@/lib/tagging";

/** Rename a tag in every note. Using the name of another tag joins the two. */
export function TagsSheet({
  open,
  onOpenChange,
  tags,
  onRename,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tags: { tag: string; count: number }[];
  onRename: (from: string, to: string) => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const next = normalizeTag(draft);
  const joins = next !== editing && tags.some(({ tag }) => tag === next);

  return (
    <Sheet
      open={open}
      onOpenChange={(value) => {
        setEditing(null);
        onOpenChange(value);
      }}
      title="Tags"
      badge={tags.length || undefined}
      description={tags.length > 0 ? "Choose a tag to rename it in all your notes." : undefined}
    >
      {tags.length === 0 ? (
        <EmptyState icon={Hash} title="No tags yet">
          Write a word with # in front of it, such as #ideas, anywhere in a note.
        </EmptyState>
      ) : (
        <div className="group-list">
          {tags.map(({ tag, count }) =>
            tag === editing ? (
              <form
                key={tag}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (next && next !== tag) onRename(tag, next);
                  setEditing(null);
                }}
                className="space-y-3 p-4"
              >
                <input
                  autoFocus
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  aria-label={`New name for ${tag}`}
                  className="field"
                />
                {joins && (
                  <p className="text-sm text-muted-foreground">#{next} already exists, so both become one tag.</p>
                )}
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="text" size="sm" onClick={() => setEditing(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={!next || next === tag}>
                    {joins ? "Join tags" : "Rename"}
                  </Button>
                </div>
              </form>
            ) : (
              <ListRow
                key={tag}
                icon={Hash}
                label={tag}
                hint={`${count} ${count === 1 ? "note" : "notes"}`}
                onClick={() => {
                  setEditing(tag);
                  setDraft(tag);
                }}
              />
            )
          )}
        </div>
      )}
    </Sheet>
  );
}
