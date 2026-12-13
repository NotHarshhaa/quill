"use client";

import type { LucideIcon } from "lucide-react";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export interface Segment<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
  shortcut?: string;
}

/** A row of choices where exactly one is on. */
export function Segmented<T extends string>({
  label,
  value,
  onChange,
  segments,
  iconOnly = false,
  className,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  segments: Segment<T>[];
  iconOnly?: boolean;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn("flex gap-0.5 rounded-full bg-muted p-1", className)}>
      {segments.map(({ value: option, label: text, icon: Icon, shortcut }) => {
        const button = (
          <button
            key={option}
            type="button"
            onClick={() => onChange(option)}
            aria-pressed={value === option}
            aria-label={iconOnly ? text : undefined}
            className={cn(
              "flex h-8 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-medium whitespace-nowrap transition-colors pointer-coarse:h-10",
              value === option
                ? "bg-card text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {Icon && <Icon className="size-4 shrink-0" />}
            {!iconOnly && text}
          </button>
        );
        return iconOnly || shortcut ? (
          <Tooltip key={option} label={text} shortcut={shortcut}>
            {button}
          </Tooltip>
        ) : (
          button
        );
      })}
    </div>
  );
}
