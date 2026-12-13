"use client";

import { HardDrive, PenLine, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";

/** Set to "false" once the welcome window has been closed. */
export const WELCOME_KEY = "quill_show_welcome_on_startup";

const POINTS = [
  {
    icon: PenLine,
    text: "Write in Markdown and see the finished page. Type / to insert tables, diagrams and more.",
  },
  { icon: Search, text: "Press Ctrl+K, or open More on a phone, to find every note and every tool." },
  { icon: HardDrive, text: "Your notes stay on this device. Make a backup in Settings now and then." },
];

export function WelcomeSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Welcome to Quill"
      desktop="dialog"
      footer={<Button onClick={() => onOpenChange(false)}>Start writing</Button>}
    >
      <ul className="group-list">
        {POINTS.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-4 p-4 text-sm leading-6">
            <span className="shape-cookie grid size-11 shrink-0 place-items-center bg-tonal text-tonal-foreground">
              <Icon className="size-5" />
            </span>
            {text}
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
