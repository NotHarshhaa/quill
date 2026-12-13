"use client";

import { RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ConfirmRequest } from "@/components/ui/confirm-dialog";
import { IconButton } from "@/components/ui/icon-button";
import { EmptyState, Sheet } from "@/components/ui/sheet";
import { Note } from "@/lib/storage/schema";
import { formatDate } from "@/lib/utils";

export function TrashSheet({
  open,
  onOpenChange,
  notes,
  onRestore,
  onDelete,
  onEmpty,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  notes: Note[];
  onRestore: (id: string) => void;
  onDelete: (id: string) => void;
  onEmpty: () => void;
  onConfirm: (request: ConfirmRequest) => void;
}) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Trash"
      badge={notes.length || undefined}
      footer={
        notes.length > 0 && (
          <Button
            variant="danger"
            onClick={() =>
              onConfirm({
                title: "Empty the trash?",
                description: `${notes.length === 1 ? "1 note is" : `${notes.length} notes are`} deleted for good. This cannot be undone.`,
                confirmLabel: "Delete all",
                onConfirm: onEmpty,
              })
            }
          >
            Empty trash
          </Button>
        )
      }
    >
      {notes.length === 0 ? (
        <EmptyState icon={Trash2} title="The trash is empty">
          Deleted notes stay here until you remove them for good.
        </EmptyState>
      ) : (
        <ul className="group-list">
          {notes.map((note) => (
            <li key={note.id} className="flex items-center gap-1 py-2 pr-2 pl-4">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{note.title || "Untitled"}</p>
                <p className="text-sm text-muted-foreground">
                  Deleted {formatDate(note.deletedAt ?? note.updatedAt)}
                </p>
              </div>
              <IconButton icon={RotateCcw} label="Put back" onClick={() => onRestore(note.id)} />
              <IconButton
                icon={Trash2}
                label="Delete for good"
                onClick={() =>
                  onConfirm({
                    title: "Delete this note for good?",
                    description: `"${note.title || "Untitled"}" and its older versions are removed. This cannot be undone.`,
                    confirmLabel: "Delete",
                    onConfirm: () => onDelete(note.id),
                  })
                }
              />
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
