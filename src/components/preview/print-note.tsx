"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { parseMarkdown } from "@/lib/markdown";
import { MarkdownBlocks } from "./preview-elements";

/** The longest wait for pictures before printing, in milliseconds. */
const IMAGE_WAIT = 3000;

async function imagesReady(page: HTMLElement) {
  // Pictures of the note are read from this device first, so give them time to appear
  const loaded = async () => {
    while (page.querySelector("[data-loading]")) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    await Promise.all(
      Array.from(page.querySelectorAll("img"), (image) => image.decode().catch(() => undefined))
    );
  };
  await Promise.race([loaded(), new Promise((resolve) => setTimeout(resolve, IMAGE_WAIT))]);
}

/**
 * The paper version of the note, next to the app in the page. The style sheet
 * prints only this, whatever is open on the screen.
 */
export function PrintNote({ content, title }: { content: string; title: string }) {
  const [isPrinting, setIsPrinting] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onRequest = async () => {
      flushSync(() => setIsPrinting(true));
      if (pageRef.current) await imagesReady(pageRef.current);
      // The Android app has no window.print; it prints the page as it looks now
      if (window.AndroidBridge?.print) window.AndroidBridge.print(title);
      else window.print();
    };
    // Also covers printing from the browser's own menu
    const onBefore = () => flushSync(() => setIsPrinting(true));
    const onAfter = () => setIsPrinting(false);
    window.addEventListener("quill:print", onRequest);
    window.addEventListener("beforeprint", onBefore);
    window.addEventListener("afterprint", onAfter);
    return () => {
      window.removeEventListener("quill:print", onRequest);
      window.removeEventListener("beforeprint", onBefore);
      window.removeEventListener("afterprint", onAfter);
    };
  }, [title]);

  // The title becomes the suggested name of a PDF
  useEffect(() => {
    if (!isPrinting) return;
    const previous = document.title;
    document.title = title;
    return () => {
      document.title = previous;
    };
  }, [isPrinting, title]);

  if (!isPrinting) return null;
  return createPortal(
    <div ref={pageRef} className="print-page">
      <MarkdownBlocks blocks={parseMarkdown(content)} />
    </div>,
    document.body
  );
}

export function printNote() {
  window.dispatchEvent(new Event("quill:print"));
}
