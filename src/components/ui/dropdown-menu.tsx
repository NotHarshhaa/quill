"use client";

import * as React from "react";
import { DropdownMenu as Menu } from "radix-ui";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export const DropdownMenu = Menu.Root;
export const DropdownMenuTrigger = Menu.Trigger;

export function DropdownMenuContent({
  className,
  align = "end",
  ...props
}: React.ComponentProps<typeof Menu.Content>) {
  return (
    <Menu.Portal>
      <Menu.Content
        align={align}
        sideOffset={6}
        collisionPadding={8}
        className={cn(
          "z-50 max-h-(--radix-dropdown-menu-content-available-height) min-w-52 origin-(--radix-dropdown-menu-content-transform-origin) overflow-y-auto rounded-xl bg-popover p-1.5 text-popover-foreground shadow-lg outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
          className
        )}
        {...props}
      />
    </Menu.Portal>
  );
}

export function DropdownMenuItem({
  icon: Icon,
  hint,
  danger,
  className,
  children,
  ...props
}: React.ComponentProps<typeof Menu.Item> & {
  icon?: LucideIcon;
  hint?: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <Menu.Item
      className={cn(
        "flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-3 py-1.5 text-sm outline-none select-none focus:bg-muted data-[disabled]:pointer-events-none data-[disabled]:opacity-40",
        danger && "text-destructive",
        className
      )}
      {...props}
    >
      {Icon && <Icon className={cn("size-4.5 shrink-0", !danger && "text-muted-foreground")} />}
      <span className="flex-1">{children}</span>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </Menu.Item>
  );
}

export function DropdownMenuLabel(props: React.ComponentProps<typeof Menu.Label>) {
  return (
    <Menu.Label
      className="px-3 pt-3 pb-1 text-xs font-medium text-muted-foreground first:pt-1.5"
      {...props}
    />
  );
}
