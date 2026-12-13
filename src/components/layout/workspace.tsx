"use client";

import { useEffect, useRef, useState } from "react";
import { ErrorBoundary } from "@/components/error-boundary";
import { MarkdownEditor } from "@/components/editor/markdown-editor";
import { Backlink, MarkdownPreview } from "@/components/preview/markdown-preview";
import { useHorizontalSwipe } from "@/hooks/useHorizontalSwipe";
import { cn } from "@/lib/utils";

export type ViewMode = "editor" | "split" | "preview";

const RATIO_KEY = "quill.split.ratio";
const clampRatio = (ratio: number) => Math.round(Math.min(80, Math.max(20, ratio)));

/**
 * The note as text, as a page, or both next to each other. Both stay in place
 * when the view changes, so the undo steps and the place in the text remain.
 */
export function Workspace({
  viewMode,
  syncScroll,
  canSwipe,
  hideToolbar,
  onViewModeChange,
  noteId,
  content,
  onChange,
  onCaretChange,
  backlinks,
  onToggleTask,
  onOpenWikiLink,
}: {
  viewMode: ViewMode;
  syncScroll: boolean;
  /** On phones a sideways swipe switches between text and page. */
  canSwipe: boolean;
  hideToolbar: boolean;
  onViewModeChange: (mode: ViewMode) => void;
  noteId: string;
  content: string;
  onChange: (content: string) => void;
  onCaretChange: (position: { line: number; column: number }) => void;
  backlinks: Backlink[];
  onToggleTask: (index: number) => void;
  onOpenWikiLink: (target: string) => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState(50);

  useEffect(() => {
    const saved = Number(localStorage.getItem(RATIO_KEY));
    if (saved) setRatio(clampRatio(saved));
  }, []);

  useEffect(() => {
    editorRef.current?.scrollTo(0, 0);
    previewRef.current?.scrollTo(0, 0);
  }, [noteId]);

  const saveRatio = (next: number) => {
    setRatio(next);
    localStorage.setItem(RATIO_KEY, String(next));
  };

  /** The side that was scrolled from here, whose next scroll event is ours. */
  const followerRef = useRef<HTMLDivElement | null>(null);
  const follow = (from: HTMLDivElement | null, to: HTMLDivElement | null) => {
    if (followerRef.current === from) {
      followerRef.current = null;
      return;
    }
    if (!syncScroll || viewMode !== "split" || !from || !to) return;
    const range = from.scrollHeight - from.clientHeight;
    if (range <= 0) return;
    const before = to.scrollTop;
    to.scrollTop = (from.scrollTop / range) * (to.scrollHeight - to.clientHeight);
    followerRef.current = to.scrollTop !== before ? to : null;
  };

  const swipe = useHorizontalSwipe({
    enabled: canSwipe,
    onSwipeLeft: () => onViewModeChange("preview"),
    onSwipeRight: () => onViewModeChange("editor"),
  });

  return (
    <div ref={boxRef} {...swipe.bind} className="flex min-h-0 flex-1 gap-1">
      <div
        style={viewMode === "split" ? { flexBasis: `${ratio}%` } : undefined}
        className={cn("min-w-0 overflow-hidden rounded-2xl bg-card", viewMode === "split" ? "shrink" : "flex-1", viewMode === "preview" && "hidden")}
      >
        <MarkdownEditor
          noteId={noteId}
          content={content}
          onChange={onChange}
          onCaretChange={onCaretChange}
          scrollRef={editorRef}
          hideToolbar={hideToolbar}
          onScroll={() => follow(editorRef.current, previewRef.current)}
        />
      </div>

      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Space for the text"
        aria-valuemin={20}
        aria-valuemax={80}
        aria-valuenow={ratio}
        tabIndex={0}
        title="Drag to resize, double-click to reset"
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const box = boxRef.current!.getBoundingClientRect();
          setRatio(clampRatio(((e.clientX - box.left) / box.width) * 100));
        }}
        onPointerUp={() => saveRatio(ratio)}
        onDoubleClick={() => saveRatio(50)}
        onKeyDown={(e) => {
          const step = e.key === "ArrowRight" ? 5 : e.key === "ArrowLeft" ? -5 : 0;
          if (!step) return;
          e.preventDefault();
          saveRatio(clampRatio(ratio + step));
        }}
        className={cn(
          "group grid w-3 shrink-0 cursor-col-resize touch-none place-items-center rounded-full",
          viewMode !== "split" && "hidden"
        )}
      >
        <span className="h-10 w-1 rounded-full bg-border transition-colors group-hover:bg-primary group-active:bg-primary" />
      </div>

      <div
        style={viewMode === "split" ? { flexBasis: `${100 - ratio}%` } : undefined}
        className={cn("min-w-0 overflow-hidden rounded-2xl md:bg-background", viewMode === "split" ? "shrink" : "flex-1", viewMode === "editor" && "hidden")}
      >
        <ErrorBoundary
          resetKey={content}
          fallback={<p className="p-6 text-muted-foreground">This note cannot be shown as a page right now.</p>}
        >
          <MarkdownPreview
            content={content}
            backlinks={backlinks}
            onToggleTask={onToggleTask}
            onOpenWikiLink={onOpenWikiLink}
            scrollRef={previewRef}
            onScroll={() => follow(previewRef.current, editorRef.current)}
          />
        </ErrorBoundary>
      </div>
    </div>
  );
}
