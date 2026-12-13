import type { LucideIcon } from "lucide-react";

export const ACTION_GROUPS = ["Create", "Note", "View", "Library", "Writing tools", "App"] as const;
type ActionGroup = (typeof ACTION_GROUPS)[number];

/** One thing the app can do. The search, the menus and the list of shortcuts all show these. */
export interface AppAction {
  id: string;
  label: string;
  icon: LucideIcon;
  group: ActionGroup;
  /** Extra words that find it in the search. */
  keywords?: string;
  /** Such as "Ctrl+Shift+F". On a Mac, Command works as Ctrl. */
  shortcut?: string;
  /** The shortcut means something else while typing. */
  notWhileTyping?: boolean;
  /** Set for something that can be on or off. */
  active?: boolean;
  disabled?: boolean;
  danger?: boolean;
  /** Only found through the search, not shown in the More menu. */
  searchOnly?: boolean;
  run: () => void;
}

export function matchesShortcut(event: KeyboardEvent, shortcut: string): boolean {
  const parts = shortcut.toLowerCase().split("+");
  const key = parts.pop()!;
  // Alt changes the letter on some keyboards, so compare the key itself
  const pressed = event.altKey ? event.code.replace(/^Key|^Digit/, "") : event.key;
  return (
    pressed.toLowerCase() === key &&
    (event.ctrlKey || event.metaKey) === parts.includes("ctrl") &&
    event.shiftKey === parts.includes("shift") &&
    event.altKey === parts.includes("alt")
  );
}
