"use client";

import { useMemo, useState } from "react";
import { ListTodo } from "lucide-react";
import { Segmented } from "@/components/ui/segmented";
import { EmptyState, Sheet } from "@/components/ui/sheet";
import { Note } from "@/lib/storage/schema";
import { extractTasks, stripInlineMarkdown } from "@/lib/tasks";
import { cn } from "@/lib/utils";

/** The checklists of all notes in one place. */
export function TasksSheet({
  open,
  onOpenChange,
  notes,
  onToggleTask,
  onOpenNote,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  notes: Note[];
  onToggleTask: (noteId: string, index: number, checked: boolean) => void;
  onOpenNote: (noteId: string) => void;
}) {
  const [filter, setFilter] = useState<"open" | "done">("open");
  const all = useMemo(
    () => (open ? notes.map((note) => ({ note, tasks: extractTasks(note.content) })) : []),
    [open, notes]
  );
  const count = (checked: boolean) =>
    all.reduce((sum, { tasks }) => sum + tasks.filter((task) => task.checked === checked).length, 0);
  const groups = all
    .map(({ note, tasks }) => ({ note, tasks: tasks.filter((task) => task.checked === (filter === "done")) }))
    .filter(({ tasks }) => tasks.length > 0);

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Tasks">
      <div className="mb-4">
        <Segmented
          label="Show"
          value={filter}
          onChange={setFilter}
          segments={[
            { value: "open", label: `Open (${count(false)})` },
            { value: "done", label: `Done (${count(true)})` },
          ]}
        />
      </div>
      {groups.length === 0 && (
        <EmptyState icon={ListTodo} title={filter === "done" ? "Nothing ticked off yet" : "No open tasks"}>
          Every checklist in your notes shows up here. Start a line with - [ ] to add a task.
        </EmptyState>
      )}
      {groups.map(({ note, tasks }) => (
        <section key={note.id} className="mb-5">
          <h3 className="mb-1">
            <button
              type="button"
              onClick={() => onOpenNote(note.id)}
              className="state-layer min-h-9 max-w-full truncate rounded-full px-3 text-left text-sm font-medium text-primary pointer-coarse:min-h-11"
            >
              {note.title || "Untitled"}
            </button>
          </h3>
          <div className="group-list">
            {tasks.map(({ index, text, checked }) => (
              <label key={index} className="flex min-h-12 cursor-pointer items-start gap-3 px-4 py-3 text-sm">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleTask(note.id, index, !checked)}
                  className="size-5 shrink-0 accent-primary"
                />
                <span className={cn("min-w-0 break-words", checked && "text-muted-foreground line-through")}>
                  {stripInlineMarkdown(text) || "Task without text"}
                </span>
              </label>
            ))}
          </div>
        </section>
      ))}
    </Sheet>
  );
}
