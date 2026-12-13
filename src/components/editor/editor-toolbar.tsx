"use client";

import {
  Bold,
  Heading,
  Italic,
  Link2,
  List,
  ListTodo,
  Plus,
  Redo2,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IconButton } from "@/components/ui/icon-button";
import type { EditorCommand } from "@/lib/editor/editorCommands";
import { INSERT_COMMANDS, InsertCommand } from "@/lib/editor/slashCommands";

const HEADINGS = ["h1", "h2", "h3"];
const IN_TOOLBAR = [...HEADINGS, "todo", "bullet", "link"];

/** The most used formatting. Everything else is under Insert, or behind "/". */
export function EditorToolbar({
  canUndo,
  canRedo,
  onCommand,
  onInsert,
}: {
  canUndo: boolean;
  canRedo: boolean;
  onCommand: (command: EditorCommand) => void;
  onInsert: (command: InsertCommand) => void;
}) {
  const menu = (commands: InsertCommand[]) => (
    // The editor takes the focus back itself
    <DropdownMenuContent align="start" onCloseAutoFocus={(e) => e.preventDefault()}>
      {commands.map((command) => (
        <DropdownMenuItem key={command.id} icon={command.icon} onSelect={() => onInsert(command)}>
          {command.title}
        </DropdownMenuItem>
      ))}
    </DropdownMenuContent>
  );

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      // The text keeps the focus, so the keyboard of a phone stays up
      onMouseDown={(e) => e.preventDefault()}
      className="no-scrollbar flex shrink-0 items-center gap-0.5 overflow-x-auto px-2 py-1.5 sm:px-3"
    >
      <IconButton icon={Undo2} label="Undo" shortcut="Ctrl+Z" disabled={!canUndo} onClick={() => onCommand("undo")} />
      <IconButton icon={Redo2} label="Redo" shortcut="Ctrl+Y" disabled={!canRedo} onClick={() => onCommand("redo")} />
      <span className="mx-1 h-5 w-px shrink-0 bg-border" />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Headings" title="Headings">
            <Heading />
          </Button>
        </DropdownMenuTrigger>
        {menu(INSERT_COMMANDS.filter(({ id }) => HEADINGS.includes(id)))}
      </DropdownMenu>
      <IconButton icon={Bold} label="Bold" shortcut="Ctrl+B" onClick={() => onCommand("bold")} />
      <IconButton icon={Italic} label="Italic" shortcut="Ctrl+I" onClick={() => onCommand("italic")} />
      <IconButton icon={List} label="Bullet list" onClick={() => onCommand("bullet")} />
      <IconButton icon={ListTodo} label="Checklist" onClick={() => onCommand("checklist")} />
      <IconButton icon={Link2} label="Link" onClick={() => onCommand("link")} />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="px-3">
            <Plus />
            Insert
          </Button>
        </DropdownMenuTrigger>
        {menu(INSERT_COMMANDS.filter(({ id }) => !IN_TOOLBAR.includes(id)))}
      </DropdownMenu>
    </div>
  );
}
