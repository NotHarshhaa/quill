"use client";

import { useRef } from "react";
import type { PointerEvent } from "react";

/** Movement before a swipe starts, and how much more sideways than upwards it must be. */
const SLOP = 12;
const RATIO = 1.4;

/**
 * Sideways swipes with a finger or pen. Scrolling up and down always wins, and
 * a mouse never swipes. The element needs `touch-pan-y`.
 */
export function useHorizontalSwipe({
  enabled = true,
  threshold = 72,
  onMove,
  onSwipeLeft,
  onSwipeRight,
}: {
  enabled?: boolean;
  threshold?: number;
  /** The distance while swiping, and 0 when it ends. */
  onMove?: (distance: number) => void;
  onSwipeLeft: () => void;
  onSwipeRight: () => void;
}) {
  const gesture = useRef<{ x: number; y: number; distance: number; active: boolean } | null>(null);
  /** True right after a swipe, so the click that follows it can be ignored. */
  const swipedRef = useRef(false);

  const stop = () => {
    const last = gesture.current;
    gesture.current = null;
    if (!last?.active) return null;
    onMove?.(0);
    return last;
  };

  return {
    swipedRef,
    bind: {
      onPointerDown: (e: PointerEvent) => {
        swipedRef.current = false;
        gesture.current =
          enabled && e.pointerType !== "mouse" && e.isPrimary
            ? { x: e.clientX, y: e.clientY, distance: 0, active: false }
            : null;
      },
      onPointerMove: (e: PointerEvent) => {
        const g = gesture.current;
        if (!g) return;
        g.distance = e.clientX - g.x;
        if (!g.active) {
          if (Math.abs(g.distance) < SLOP) return;
          if (Math.abs(g.distance) < Math.abs(e.clientY - g.y) * RATIO) {
            gesture.current = null;
            return;
          }
          g.active = true;
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        onMove?.(g.distance);
      },
      onPointerUp: () => {
        const g = stop();
        if (!g) return;
        swipedRef.current = true;
        if (g.distance <= -threshold) onSwipeLeft();
        else if (g.distance >= threshold) onSwipeRight();
      },
      // The browser took over to scroll, so nothing may happen
      onPointerCancel: () => {
        if (stop()) swipedRef.current = true;
      },
    },
  };
}
