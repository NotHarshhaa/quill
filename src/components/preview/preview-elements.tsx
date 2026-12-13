"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Flame, ImageOff, Info, Lightbulb, LucideIcon, Star } from "lucide-react";
import { Dialog } from "radix-ui";
import { BlockNode, CalloutVariant, InlineNode, ListNode, TableCell } from "@/lib/markdown/types";
import { isStoredImage, mediaRepository } from "@/lib/storage/mediaRepository";
import { useOverlayLayer } from "@/lib/ui/overlayStack";
import { cn, sanitizeUrl } from "@/lib/utils";
import { ChartRenderer } from "@/components/visualization/chart-renderer";
import { CodeBlockRenderer } from "@/components/visualization/code-block-renderer";
import { DiagramRenderer } from "@/components/visualization/diagram-renderer";
import { InlineMathRenderer, MathBlockRenderer } from "@/components/visualization/math-renderer";

export interface PreviewActions {
  onToggleTask?: (taskIndex: number) => void;
  onOpenWikiLink?: (target: string) => void;
}

export function MarkdownBlocks({ blocks, ...actions }: { blocks: BlockNode[] } & PreviewActions) {
  return blocks.map((block, i) => <Block key={i} block={block} {...actions} />);
}

function Inline({ nodes, ...actions }: { nodes: InlineNode[] } & PreviewActions) {
  return nodes.map((node, i) => <InlinePart key={i} node={node} {...actions} />);
}

function InlinePart({ node, ...actions }: { node: InlineNode } & PreviewActions): React.ReactNode {
  switch (node.type) {
    case "text":
      return node.value;
    case "bold":
      return (
        <strong className="font-semibold">
          <Inline nodes={node.children} {...actions} />
        </strong>
      );
    case "italic":
      return (
        <em>
          <Inline nodes={node.children} {...actions} />
        </em>
      );
    case "strike":
      return (
        <del className="text-muted-foreground">
          <Inline nodes={node.children} {...actions} />
        </del>
      );
    case "code":
      return <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[0.875em]">{node.value}</code>;
    case "math":
      return <InlineMathRenderer latex={node.value} />;
    case "image":
      return <NoteImage src={node.src} alt={node.alt} />;
    case "wikilink":
      return (
        <button
          type="button"
          data-slot="wiki-link"
          onClick={() => actions.onOpenWikiLink?.(node.target)}
          title={`Open the note "${node.target}"`}
          className="rounded-md bg-tonal px-1.5 text-left font-medium text-tonal-foreground hover:underline"
        >
          {node.label}
        </button>
      );
    case "link": {
      const href = sanitizeUrl(node.href);
      if (!href) {
        return (
          <span title="This link was blocked because it is not safe" className="text-muted-foreground line-through">
            <Inline nodes={node.children} {...actions} />
          </span>
        );
      }
      return (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary"
        >
          <Inline nodes={node.children} {...actions} />
        </a>
      );
    }
  }
}

const HEADING_CLASSES = [
  "mt-10 mb-4 text-3xl font-medium sm:text-4xl",
  "mt-9 mb-3 text-2xl font-medium",
  "mt-7 mb-2 text-xl font-medium",
  "mt-6 mb-2 text-lg font-medium",
  "mt-5 mb-1 font-semibold",
  "mt-5 mb-1 text-sm font-semibold text-muted-foreground",
];

const CALLOUTS: Record<CalloutVariant, { icon: LucideIcon; title: string; className: string }> = {
  note: { icon: Info, title: "Note", className: "bg-tertiary-container text-tertiary-container-foreground" },
  tip: { icon: Lightbulb, title: "Tip", className: "bg-primary-container text-primary-container-foreground" },
  important: { icon: Star, title: "Important", className: "bg-tonal text-tonal-foreground" },
  warning: { icon: AlertTriangle, title: "Warning", className: "bg-warning-container text-warning-container-foreground" },
  caution: { icon: Flame, title: "Caution", className: "bg-error-container text-error-container-foreground" },
};

const ALIGN = { left: "text-left", center: "text-center", right: "text-right" };

function Block({ block, ...actions }: { block: BlockNode } & PreviewActions): React.ReactNode {
  switch (block.type) {
    case "heading": {
      const Heading = `h${block.level}` as const;
      return (
        <Heading
          id={block.id}
          className={cn("scroll-mt-4 rounded-lg first:mt-0", HEADING_CLASSES[block.level - 1])}
        >
          <Inline nodes={block.children} {...actions} />
        </Heading>
      );
    }
    case "paragraph":
      return (
        <p className="my-3 leading-7 [overflow-wrap:anywhere] first:mt-0 last:mb-0">
          <Inline nodes={block.children} {...actions} />
        </p>
      );
    case "blockquote":
      return (
        <blockquote className="my-4 border-l-4 border-primary pl-4 text-muted-foreground">
          <MarkdownBlocks blocks={block.children} {...actions} />
        </blockquote>
      );
    case "callout": {
      const { icon: Icon, title, className } = CALLOUTS[block.variant];
      return (
        <div className={cn("my-5 flex gap-3 rounded-xl p-4", className)}>
          <Icon className="mt-0.5 size-5 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="mb-1 font-medium">{block.title || title}</p>
            <MarkdownBlocks blocks={block.children} {...actions} />
          </div>
        </div>
      );
    }
    case "table": {
      const cell = (Tag: "th" | "td", { children, align }: TableCell, i: number) => (
        <Tag key={i} className={cn("px-4 py-2.5", ALIGN[align], Tag === "th" && "font-medium")}>
          <Inline nodes={children} {...actions} />
        </Tag>
      );
      return (
        <div className="my-5 w-fit max-w-full overflow-x-auto rounded-xl bg-card">
          <table className="text-sm">
            <thead className="bg-muted whitespace-nowrap">
              <tr>{block.headers.map((header, i) => cell("th", header, i))}</tr>
            </thead>
            <tbody>
              {block.rows.map((row, i) => (
                <tr key={i} className="border-t">
                  {row.map((value, j) => cell("td", value, j))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    case "code_block":
      switch (block.language?.trim().toLowerCase()) {
        case "mermaid":
          return <DiagramRenderer code={block.code} />;
        case "chart":
          return <ChartRenderer code={block.code} />;
        case "math":
        case "latex":
          return <MathBlockRenderer code={block.code} />;
        default:
          return <CodeBlockRenderer language={block.language} code={block.code} />;
      }
    case "list":
      return <List list={block} {...actions} />;
    case "thematic_break":
      return <hr className="my-8 border-t-2" />;
  }
}

function List({ list, ...actions }: { list: ListNode } & PreviewActions) {
  const Tag = list.ordered ? "ol" : "ul";
  return (
    <Tag
      start={list.ordered ? list.start : undefined}
      className={cn("my-3 space-y-1.5 pl-6 leading-7 marker:text-primary", list.ordered ? "list-decimal" : "list-disc")}
    >
      {list.items.map(({ children, checked, taskIndex, nested }, i) => {
        const text = <Inline nodes={children} {...actions} />;
        return (
          <li key={i} className={cn("[overflow-wrap:anywhere]", checked !== undefined && "list-none")}>
            {checked === undefined ? (
              text
            ) : (
              <div className="-ml-6 flex items-start gap-3">
                <input
                  type="checkbox"
                  id={`task-${taskIndex}`}
                  checked={checked}
                  disabled={!actions.onToggleTask}
                  onChange={() => taskIndex !== undefined && actions.onToggleTask?.(taskIndex)}
                  aria-label="Done"
                  className="mt-1 size-5 shrink-0 cursor-pointer accent-primary"
                />
                <span
                  // The text ticks it too, but links in it keep working
                  onClick={(e) => {
                    if (taskIndex === undefined || (e.target as HTMLElement).closest("a, button")) return;
                    actions.onToggleTask?.(taskIndex);
                  }}
                  className={cn("min-w-0 flex-1 cursor-pointer", checked && "text-muted-foreground line-through")}
                >
                  {text}
                </span>
              </div>
            )}
            {nested.map((child, j) => (
              <List key={j} list={child} {...actions} />
            ))}
          </li>
        );
      })}
    </Tag>
  );
}

function NoteImage({ src, alt }: { src: string; alt: string }) {
  const [url, setUrl] = useState<string | null | undefined>(isStoredImage(src) ? undefined : src);
  const [isZoomed, setIsZoomed] = useState(false);
  useOverlayLayer(isZoomed, () => setIsZoomed(false));

  useEffect(() => {
    let isCurrent = true;
    setUrl(isStoredImage(src) ? undefined : src);
    mediaRepository
      .resolveMediaUrl(src)
      .catch(() => null)
      .then((resolved) => {
        if (isCurrent) setUrl(resolved);
      });
    return () => {
      isCurrent = false;
    };
  }, [src]);

  if (url === undefined) {
    return <span data-loading className="my-3 block h-40 max-w-sm animate-pulse rounded-xl bg-muted" />;
  }
  if (url === null) {
    return (
      <span className="my-3 flex w-fit items-center gap-3 rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
        <ImageOff className="size-5 shrink-0" />
        {alt ? `"${alt}" is not available on this device` : "This image is not available on this device"}
      </span>
    );
  }

  // eslint-disable-next-line @next/next/no-img-element
  const image = <img src={url} alt={alt} onError={() => setUrl(null)} className="max-h-120 max-w-full rounded-xl object-contain" />;
  return (
    <>
      {/* Paper has no button, so it gets the picture alone */}
      <span className="hidden in-[.print-page]:block">{image}</span>
      <Dialog.Root open={isZoomed} onOpenChange={setIsZoomed}>
        <Dialog.Trigger
          aria-label={`Enlarge ${alt || "image"}`}
          className="my-3 block max-w-full cursor-zoom-in rounded-xl in-[.print-page]:hidden"
        >
          {image}
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/85 animate-in fade-in-0" />
          <Dialog.Content
            aria-describedby={undefined}
            onClick={() => setIsZoomed(false)}
            className="fixed inset-0 z-50 grid cursor-zoom-out place-items-center p-4 outline-none animate-in fade-in-0"
          >
            <Dialog.Title className="sr-only">{alt || "Image"}</Dialog.Title>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={alt} className="max-h-full max-w-full rounded-lg object-contain" />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
