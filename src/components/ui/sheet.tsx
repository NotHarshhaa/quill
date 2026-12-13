"use client";

import * as React from "react";
import { Dialog } from "radix-ui";
import { X, type LucideIcon } from "lucide-react";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { hapticTap } from "@/lib/ui/haptics";
import { useOverlayLayer } from "@/lib/ui/overlayStack";
import { cn } from "@/lib/utils";

/** Let go below this distance (px), or faster than this speed (px/ms), to close. */
const DISMISS_DISTANCE = 110;
const FLICK_VELOCITY = 0.55;

const WIDTHS = { sm: "25rem", md: "30rem", lg: "46rem", xl: "60rem" };

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: React.ReactNode;
  /** Shown next to the title, such as a count. */
  badge?: React.ReactNode;
  /** Buttons in the header, before the close button. */
  actions?: React.ReactNode;
  /** Stays in place below the scrolling part. */
  footer?: React.ReactNode;
  /** How it looks on larger screens. On phones it always comes up from the bottom. */
  desktop?: "drawer" | "dialog";
  size?: keyof typeof WIDTHS;
  bodyClassName?: string;
  children: React.ReactNode;
}

/**
 * Every window of the app: from the bottom on phones, at the side or in the
 * middle on larger screens. Esc, a click outside, the Android back button and
 * (on phones) pulling it down all close it.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  badge,
  actions,
  footer,
  desktop = "drawer",
  size = "md",
  bodyClassName,
  children,
}: SheetProps) {
  const isPhone = useIsPhone();
  const contentRef = React.useRef<HTMLDivElement>(null);
  /** Gets the focus back when the sheet closes. */
  const openerRef = React.useRef<Element | null>(null);
  const gesture = React.useRef<{ startY: number; lastY: number; time: number; speed: number } | null>(
    null
  );
  useOverlayLayer(open, () => onOpenChange(false));

  // The sheet follows the finger without rendering its contents again
  const drag = isPhone
    ? {
        onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
          if ((e.target as HTMLElement).closest("button")) return;
          gesture.current = { startY: e.clientY, lastY: e.clientY, time: e.timeStamp, speed: 0 };
          e.currentTarget.setPointerCapture(e.pointerId);
        },
        onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
          const g = gesture.current;
          if (!g || !contentRef.current) return;
          g.speed = (e.clientY - g.lastY) / Math.max(1, e.timeStamp - g.time);
          g.lastY = e.clientY;
          g.time = e.timeStamp;
          contentRef.current.style.transition = "none";
          contentRef.current.style.translate = `0 ${Math.max(0, e.clientY - g.startY)}px`;
        },
        onPointerUp: () => {
          const g = gesture.current;
          gesture.current = null;
          if (!g || !contentRef.current) return;
          const distance = g.lastY - g.startY;
          if (distance > DISMISS_DISTANCE || (distance > 24 && g.speed > FLICK_VELOCITY)) {
            hapticTap();
            onOpenChange(false);
            return;
          }
          contentRef.current.style.transition = "translate 200ms";
          contentRef.current.style.translate = "";
        },
        onPointerCancel: () => {
          gesture.current = null;
          if (contentRef.current) contentRef.current.style.translate = "";
        },
      }
    : undefined;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <Dialog.Content
          ref={contentRef}
          {...(description ? {} : { "aria-describedby": undefined })}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            openerRef.current = document.activeElement;
            const content = contentRef.current;
            (content?.querySelector<HTMLElement>("[data-autofocus]") ?? content)?.focus();
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            // Something else may have taken the focus already, such as the find bar
            const { activeElement, body } = document;
            if (activeElement !== body && !contentRef.current?.contains(activeElement)) return;
            if (openerRef.current instanceof HTMLElement) openerRef.current.focus({ preventScroll: true });
          }}
          style={{
            maxWidth: isPhone ? undefined : WIDTHS[size],
            paddingBottom: isPhone || desktop === "drawer" ? "var(--safe-bottom)" : undefined,
          }}
          className={cn(
            "fixed z-50 flex flex-col overflow-hidden bg-background text-foreground outline-none duration-200 data-open:animate-in data-closed:animate-out",
            isPhone
              ? "inset-x-0 bottom-0 max-h-[90dvh] rounded-t-2xl data-open:slide-in-from-bottom data-closed:slide-out-to-bottom"
              : desktop === "drawer"
                ? "inset-y-3 right-3 w-[calc(100%-1.5rem)] rounded-2xl data-open:slide-in-from-right data-closed:slide-out-to-right"
                : "top-1/2 left-1/2 max-h-[min(88dvh,52rem)] w-[calc(100%-2rem)] -translate-1/2 rounded-2xl data-open:fade-in-0 data-open:zoom-in-95 data-closed:fade-out-0 data-closed:zoom-out-95"
          )}
        >
          <div {...drag} className={cn("shrink-0 px-5 pb-3 md:pt-4", isPhone && "touch-none")}>
            {isPhone && <div className="mx-auto my-3 h-1 w-8 rounded-full bg-input" />}
            <div className="flex min-h-10 items-center gap-2">
              <Dialog.Title className="min-w-0 truncate text-xl font-medium">{title}</Dialog.Title>
              {badge !== undefined && (
                <span className="shrink-0 rounded-full bg-tonal px-2.5 py-0.5 text-xs font-medium text-tonal-foreground">
                  {badge}
                </span>
              )}
              <div className="ml-auto flex shrink-0 items-center gap-1">
                {actions}
                <Dialog.Close
                  aria-label="Close"
                  className="state-layer -mr-2 grid size-10 place-items-center rounded-full text-muted-foreground pointer-coarse:size-11"
                >
                  <X className="size-5" />
                </Dialog.Close>
              </div>
            </div>
            {description && (
              <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                {description}
              </Dialog.Description>
            )}
          </div>
          <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5", bodyClassName)}>
            {children}
          </div>
          {footer && <div className="flex shrink-0 justify-end gap-2 px-5 pt-1 pb-5">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** A row of a `group-list`, at least 48px tall. */
export function ListRow({
  icon: Icon,
  label,
  description,
  hint,
  danger,
  active,
  ...props
}: {
  icon: LucideIcon;
  label: string;
  description?: string;
  hint?: React.ReactNode;
  danger?: boolean;
  active?: boolean;
} & Omit<React.ComponentProps<"button">, "children">) {
  return (
    <div>
      <button
        type="button"
        aria-pressed={active}
        className={cn(
          "state-layer flex min-h-12 w-full items-center gap-4 px-4 py-2.5 text-left text-sm disabled:pointer-events-none disabled:opacity-40",
          danger && "text-destructive"
        )}
        {...props}
      >
        <Icon className={cn("size-5 shrink-0", !danger && "text-primary")} />
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{label}</span>
          {description && <span className="block text-muted-foreground">{description}</span>}
        </span>
        {hint && <span className="shrink-0 text-xs text-muted-foreground">{hint}</span>}
      </button>
    </div>
  );
}

/** Shown where a list has nothing in it. */
export function EmptyState({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="shape-cookie mb-4 grid size-16 place-items-center bg-tonal text-tonal-foreground">
        <Icon className="size-6" />
      </span>
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1 max-w-xs text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}
