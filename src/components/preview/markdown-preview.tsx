"use client";

import { useDeferredValue, useMemo } from "react";
import { FileText, Link2 } from "lucide-react";
import { EmptyState } from "@/components/ui/sheet";
import { parseMarkdown } from "@/lib/markdown";
import { MarkdownBlocks, PreviewActions } from "./preview-elements";

export interface Backlink {
  id: string;
  title: string;
}

export function MarkdownPreview({
  content,
  backlinks,
  scrollRef,
  onScroll,
  ...actions
}: {
  content: string;
  backlinks: Backlink[];
  scrollRef: React.RefObject<HTMLDivElement | null>;
  onScroll?: () => void;
} & PreviewActions) {
  // Typing stays quick in long notes: the preview catches up when there is time
  const deferred = useDeferredValue(content);
  const blocks = useMemo(() => parseMarkdown(deferred), [deferred]);

  return (
    <div
      ref={scrollRef}
      onScroll={onScroll}
      data-preview
      className="h-full overflow-y-auto overscroll-contain"
    >
      {content.trim() ? (
        <div className="mx-auto max-w-3xl px-4 pt-4 pb-16 sm:px-8 sm:pt-6">
          <MarkdownBlocks blocks={blocks} {...actions} />
          {backlinks.length > 0 && (
            <section className="mt-12">
              <h2 className="mb-2 px-1 text-sm font-medium text-muted-foreground">
                Notes that link here
              </h2>
              <div className="group-list">
                {backlinks.map(({ id, title }) => (
                  <div key={id}>
                    <button
                      type="button"
                      onClick={() => actions.onOpenWikiLink?.(title)}
                      className="state-layer flex min-h-12 w-full items-center gap-3 px-4 text-left text-sm"
                    >
                      <Link2 className="size-4.5 shrink-0 text-primary" />
                      <span className="truncate">{title}</span>
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        <EmptyState icon={FileText} title="Nothing written yet">
          What you write shows up here, with its formatting.
        </EmptyState>
      )}
    </div>
  );
}
