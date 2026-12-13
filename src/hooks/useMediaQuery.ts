"use client";

import { useSyncExternalStore } from "react";
import { PHONE_QUERY } from "@/lib/utils";

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false
  );
}

/** True on phone-sized screens, where one part of the app fills the screen. */
export function useIsPhone(): boolean {
  return useMediaQuery(PHONE_QUERY);
}
