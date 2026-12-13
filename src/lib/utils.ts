import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function countWords(text: string): number {
  const clean = text.trim();
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
}

/** True when the page is as narrow as a phone. Matches Tailwind's `md` breakpoint. */
export const PHONE_QUERY = "(max-width: 767px)";

/** Offer a file to the user: a download in the browser, "Save as" in the Android app. */
export function downloadFile(filename: string, content: string, type: string): void {
  const name = filename.replace(/[\\/:*?"<>|]/g, "-");
  if (window.AndroidBridge?.saveFile) {
    window.AndroidBridge.saveFile(name, type, content);
    return;
  }
  const url = URL.createObjectURL(new Blob([content], { type: `${type};charset=utf-8` }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Sanitize a URL to prevent XSS via javascript: or data: URIs
 * Returns null if the URL is unsafe
 */
export function sanitizeUrl(url: string): string | null {
  if (!url) return null;

  const trimmed = url.trim().toLowerCase();

  // Block javascript: and data: URIs
  if (trimmed.startsWith("javascript:") || trimmed.startsWith("data:")) {
    return null;
  }

  // Allow http:, https:, mailto:, tel:, and relative URLs
  if (/^(https?:|mailto:|tel:|\/|#)/i.test(trimmed)) {
    return url.trim();
  }

  // For other protocols, return null to be safe
  return null;
}
