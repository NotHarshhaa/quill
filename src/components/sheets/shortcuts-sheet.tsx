"use client";

import { Sheet } from "@/components/ui/sheet";
import { AppAction } from "@/lib/actions";

const EDITOR_SHORTCUTS = [
  ["Bold", "Ctrl+B"],
  ["Italic", "Ctrl+I"],
  ["Undo", "Ctrl+Z"],
  ["Redo", "Ctrl+Y"],
  ["Insert a block", "/"],
];

export function ShortcutsSheet({
  open,
  onOpenChange,
  actions,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actions: AppAction[];
}) {
  const groups = [
    {
      title: "Everywhere",
      items: actions.flatMap(({ label, shortcut }) => (shortcut ? [[label, shortcut]] : [])),
    },
    { title: "While writing", items: EDITOR_SHORTCUTS },
  ];
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Keyboard shortcuts"
      description="On a Mac, use Command in place of Ctrl."
    >
      {groups.map(({ title, items }) => (
        <section key={title} className="mb-5">
          <h3 className="mb-2 px-1 text-sm font-medium text-muted-foreground">{title}</h3>
          <dl className="group-list">
            {items.map(([label, shortcut]) => (
              <div key={label} className="flex min-h-12 items-center justify-between gap-4 px-4 text-sm">
                <dt>{label}</dt>
                <dd className="flex gap-1">
                  {shortcut.split("+").map((key) => (
                    <kbd key={key} className="min-w-7 rounded-md bg-muted px-2 py-1 text-center font-sans text-xs">
                      {key}
                    </kbd>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </Sheet>
  );
}
