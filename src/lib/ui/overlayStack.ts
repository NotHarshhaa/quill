"use client";

import { useEffect, useRef } from "react";

interface OverlayEntry {
  id: symbol;
  close: () => void;
}

/** The windows that are open now, newest last. The Android back button closes them in order. */
const stack: OverlayEntry[] = [];

/** Close the newest window. Returns false when none is open. */
export function closeTopOverlay(): boolean {
  const top = stack[stack.length - 1];
  if (!top) return false;
  stack.pop();
  top.close();
  return true;
}

export function isOverlayOpen(): boolean {
  return stack.length > 0;
}

/**
 * Register `close` on the overlay stack while `open` is true. `close` is read
 * through a ref so callers can pass an inline arrow without re-ordering the
 * stack on every render.
 */
export function useOverlayLayer(open: boolean, close: () => void): void {
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });

  useEffect(() => {
    if (!open) return;
    const entry: OverlayEntry = {
      id: Symbol("overlay"),
      close: () => closeRef.current(),
    };
    stack.push(entry);
    return () => {
      const index = stack.indexOf(entry);
      if (index >= 0) stack.splice(index, 1);
    };
  }, [open]);
}
