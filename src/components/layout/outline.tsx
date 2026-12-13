"use client";

import { useMemo } from "react";
import { History, Link2, ListTree, X } from "lucide-react";
import type { Backlink } from "@/components/preview/markdown-preview";
import { IconButton } from "@/components/ui/icon-button";
import { ListRow, Sheet } from "@/components/ui/sheet";
import { extractHeadings } from "@/lib/markdown/outline";
import { cn } from "@/lib/utils";

interface OutlineProps {
  content: string;
  backlinks: Backlink[];
  onJump: (headingId: string) => void;
  onOpenNote: (id: string) => void;
  onOpenHistory: () => void;
}

const INDENTS = ["pl-4 font-medium", "pl-7", "pl-10 text-muted-foreground", "pl-13 text-muted-foreground"];

function OutlineBody({ content, backlinks, onJump, onOpenNote, onOpenHistory }: OutlineProps) {
  const headings = useMemo(() => extractHeadings(content), [content]);
  const top = Math.min(...headings.map(({ level }) => level));
  return (
    <>
      {headings.length === 0 ? (
        <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
          Headings show up here. Start a line with # to add one.
        </p>
      ) : (
        <nav aria-label="Headings">
          {headings.map(({ id, text, level }, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onJump(id)}
              className={cn(
                "state-layer block min-h-9 w-full rounded-full py-1.5 pr-4 text-left text-sm pointer-coarse:min-h-11",
                INDENTS[Math.min(level - top, 3)]
              )}
            >
              {text}
            </button>
          ))}
        </nav>
      )}
      {backlinks.length > 0 && (
        <>
          <h3 className="mt-6 mb-2 px-4 text-sm font-medium text-muted-foreground">Notes that link here</h3>
          <div className="group-list">
            {backlinks.map(({ id, title }) => (
              <ListRow key={id} icon={Link2} label={title} onClick={() => onOpenNote(id)} />
            ))}
          </div>
        </>
      )}
      <div className="group-list mt-6">
        <ListRow icon={History} label="Older versions" onClick={onOpenHistory} />
      </div>
    </>
  );
}

/** Stays next to the note on large screens. */
export function OutlinePanel({ onClose, ...props }: OutlineProps & { onClose: () => void }) {
  return (
    <aside aria-label="Outline" className="flex w-72 shrink-0 flex-col">
      <div className="flex h-14 shrink-0 items-center gap-2 pr-2 pl-4">
        <ListTree className="size-5 text-primary" />
        <h2 className="flex-1 font-medium">Outline</h2>
        <IconButton icon={X} label="Hide outline" onClick={onClose} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pr-4 pb-4">
        <OutlineBody {...props} />
      </div>
    </aside>
  );
}

export function OutlineSheet({
  open,
  onOpenChange,
  ...props
}: OutlineProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Outline" size="sm">
      <OutlineBody {...props} />
    </Sheet>
  );
}
