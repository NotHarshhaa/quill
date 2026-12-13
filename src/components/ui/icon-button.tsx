"use client";

import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** An icon-only button. The label is its tooltip and its accessible name. */
export function IconButton({
  icon: Icon,
  label,
  shortcut,
  side,
  active,
  size = "icon",
  className,
  ...props
}: {
  icon: LucideIcon;
  label: string;
  shortcut?: string;
  side?: React.ComponentProps<typeof Tooltip>["side"];
  /** Set for a button that switches something on and off. */
  active?: boolean;
  size?: "icon" | "icon-sm";
} & Omit<React.ComponentProps<typeof Button>, "size" | "children">) {
  return (
    <Tooltip label={label} shortcut={shortcut} side={side}>
      <Button
        variant="ghost"
        size={size}
        aria-label={label}
        aria-pressed={active}
        className={cn(active && "bg-tonal text-tonal-foreground hover:text-tonal-foreground", className)}
        {...props}
      >
        <Icon />
      </Button>
    </Tooltip>
  );
}
