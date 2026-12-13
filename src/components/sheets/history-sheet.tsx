"use client";

import { useMemo, useState } from "react";
import { History } from "lucide-react";
import { MarkdownBlocks } from "@/components/preview/preview-elements";
import { Button } from "@/components/ui/button";
import { EmptyState, Sheet } from "@/components/ui/sheet";
import { parseMarkdown } from "@/lib/markdown/parser";
import { Note, NoteRevision } from "@/lib/storage/schema";
import { cn } from "@/lib/utils";

const NO_REVISIONS: NoteRevision[] = [];

export function HistorySheet({
  open,
  onOpenChange,
  note,
  onRestore,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  note: Note;
  onRestore: (content: string) => void;
}) {
  const revisions = note.revisions ?? NO_REVISIONS;
  const [selectedId, setSelectedId] = useState("");
  const selected = revisions.find(({ id }) => id === selectedId) ?? revisions[0];
  const blocks = useMemo(() => (open && selected ? parseMarkdown(selected.content) : []), [open, selected]);

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Older versions"
      size="lg"
      footer={
        selected && (
          <Button
            onClick={() => {
              onRestore(selected.content);
              onOpenChange(false);
            }}
          >
            Use this version
          </Button>
        )
      }
      bodyClassName="flex flex-col gap-3 md:flex-row md:overflow-hidden"
    >
      {!selected ? (
        <div className="m-auto">
          <EmptyState icon={History} title="No older versions yet">
            Quill keeps one now and then while you write.
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="no-scrollbar flex shrink-0 gap-2 overflow-x-auto md:w-52 md:flex-col md:overflow-y-auto">
            {revisions.map(({ id, savedAt, wordCount }) => (
              <button
                key={id}
                type="button"
                aria-pressed={id === selected.id}
                onClick={() => setSelectedId(id)}
                className={cn(
                  "shrink-0 rounded-xl px-4 py-2.5 text-left text-sm",
                  id === selected.id ? "bg-tonal text-tonal-foreground" : "bg-card hover:bg-muted"
                )}
              >
                <span className="block font-medium">
                  {new Date(savedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                </span>
                <span className="text-xs">{wordCount} words</span>
              </button>
            ))}
          </div>
          <div className="min-w-0 flex-1 rounded-xl bg-card p-5 md:overflow-y-auto">
            <MarkdownBlocks blocks={blocks} />
          </div>
        </>
      )}
    </Sheet>
  );
}
