"use client";

import { ArrowLeft, Columns2, Eye, MoreVertical, PanelLeft, PenLine, Search, Sparkles } from "lucide-react";
import { NoteTitle } from "@/components/layout/note-title";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import type { ViewMode } from "@/components/layout/workspace";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IconButton } from "@/components/ui/icon-button";
import { Segmented } from "@/components/ui/segmented";
import { ACTION_GROUPS, AppAction } from "@/lib/actions";

const VIEWS = [
  { value: "editor" as ViewMode, label: "Write", icon: PenLine, shortcut: "Ctrl+1" },
  { value: "split" as ViewMode, label: "Split", icon: Columns2, shortcut: "Ctrl+2" },
  { value: "preview" as ViewMode, label: "Read", icon: Eye, shortcut: "Ctrl+3" },
];

export function NoteHeader({
  title,
  status,
  onRename,
  viewMode,
  onViewModeChange,
  isPhone,
  isLibraryOpen,
  onToggleLibrary,
  onBack,
  onOpenSearch,
  onOpenTools,
  actions,
}: {
  title: string;
  /** Shown under the title on phones, which have no status bar. */
  status: string;
  onRename: (title: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  isPhone: boolean;
  isLibraryOpen: boolean;
  onToggleLibrary: () => void;
  onBack: () => void;
  onOpenSearch: () => void;
  onOpenTools: () => void;
  actions: AppAction[];
}) {
  return (
    <header className="flex shrink-0 items-center gap-1 px-1 py-2 max-md:pr-3 md:gap-2">
      {isPhone ? (
        <IconButton icon={ArrowLeft} label="Back to notes" onClick={onBack} />
      ) : (
        <IconButton
          icon={PanelLeft}
          label={isLibraryOpen ? "Hide library" : "Show library"}
          shortcut="Ctrl+B"
          onClick={onToggleLibrary}
        />
      )}
      <div className="min-w-0 flex-1">
        <NoteTitle title={title} onRename={onRename} />
        <p className="truncate px-2 text-xs text-muted-foreground md:hidden">{status}</p>
      </div>
      <Segmented
        label="View"
        value={viewMode}
        onChange={onViewModeChange}
        segments={isPhone ? VIEWS.filter(({ value }) => value !== "split") : VIEWS}
        iconOnly
      />
      {!isPhone && (
        <>
          <IconButton icon={Search} label="Search everything" shortcut="Ctrl+K" onClick={onOpenSearch} />
          <IconButton icon={Sparkles} label="Writing tools" onClick={onOpenTools} />
          <MoreMenu actions={actions} />
          <ThemeToggle />
        </>
      )}
    </header>
  );
}

function MoreMenu({ actions }: { actions: AppAction[] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="More" title="More">
          <MoreVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-72">
        {ACTION_GROUPS.map((group) => {
          const items = actions.filter((action) => action.group === group);
          if (items.length === 0) return null;
          return (
            <div key={group}>
              <DropdownMenuLabel>{group}</DropdownMenuLabel>
              {items.map(({ id, icon, label, shortcut, active, danger, disabled, run }) => (
                <DropdownMenuItem
                  key={id}
                  icon={icon}
                  danger={danger}
                  disabled={disabled}
                  hint={active ? "On" : shortcut}
                  onSelect={run}
                >
                  {label}
                </DropdownMenuItem>
              ))}
            </div>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
