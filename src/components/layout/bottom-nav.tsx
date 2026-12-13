"use client";

import { FileText, LucideIcon, Menu, PenLine, Sparkles } from "lucide-react";
import { hapticTap } from "@/lib/ui/haptics";
import { cn } from "@/lib/utils";

export type PhoneTab = "notes" | "write" | "tools" | "more";

const TABS: { id: PhoneTab; label: string; icon: LucideIcon }[] = [
  { id: "notes", label: "Notes", icon: FileText },
  { id: "write", label: "Write", icon: PenLine },
  { id: "tools", label: "Tools", icon: Sparkles },
  { id: "more", label: "More", icon: Menu },
];

/** Material's navigation bar, on phones. */
export function BottomNav({ active, onSelect }: { active: PhoneTab; onSelect: (tab: PhoneTab) => void }) {
  return (
    <nav
      aria-label="Main"
      className="flex shrink-0 bg-muted md:hidden"
      style={{ paddingBottom: "var(--safe-bottom)" }}
    >
      {TABS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          aria-current={active === id ? "page" : undefined}
          onClick={() => {
            hapticTap();
            onSelect(id);
          }}
          className={cn(
            "flex h-18 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium",
            active === id ? "text-foreground" : "text-muted-foreground"
          )}
        >
          <span
            className={cn(
              "grid h-8 w-16 place-items-center rounded-full transition-colors",
              active === id && "bg-primary text-primary-foreground"
            )}
          >
            <Icon className="size-5.5" />
          </span>
          {label}
        </button>
      ))}
    </nav>
  );
}
