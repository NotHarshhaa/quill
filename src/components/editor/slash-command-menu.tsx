"use client";

import { useEffect, useRef } from "react";
import type { InsertCommand } from "@/lib/editor/slashCommands";
import { cn } from "@/lib/utils";

/** The list that opens when "/" is typed. The editor keeps the focus and handles the keys. */
export function SlashCommandMenu({
  commands,
  selectedIndex,
  position,
  onSelect,
}: {
  commands: InsertCommand[];
  selectedIndex: number;
  position: { left: number; top?: number; bottom?: number };
  onSelect: (command: InsertCommand) => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.children[selectedIndex]?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  return (
    <div
      ref={listRef}
      role="listbox"
      aria-label="Insert"
      style={position}
      className="absolute z-30 max-h-64 w-72 max-w-[calc(100%-1rem)] overflow-y-auto rounded-xl bg-popover p-1.5 shadow-lg"
    >
      {commands.map((command, i) => (
        <button
          key={command.id}
          type="button"
          role="option"
          aria-selected={i === selectedIndex}
          // Keeps the caret where it is
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onSelect(command)}
          className={cn(
            "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-1.5 text-left text-sm",
            i === selectedIndex ? "bg-tonal text-tonal-foreground" : "hover:bg-muted"
          )}
        >
          <command.icon className="size-5 shrink-0 text-primary" />
          <span className="min-w-0">
            <span className="block truncate font-medium">{command.title}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {command.description}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}
