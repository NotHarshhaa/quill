"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { highlight } from "@/lib/markdown/highlight";
import { cn } from "@/lib/utils";
import { CopyButton } from "./figure";

const COLLAPSE_AFTER = 28;

export function CodeBlockRenderer({ language, code }: { language?: string; code: string }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const tokens = useMemo(() => highlight(code, language), [code, language]);
  const lineCount = code.split("\n").length;
  const isCollapsed = lineCount > COLLAPSE_AFTER && !isExpanded;

  return (
    <div className="my-5 rounded-xl bg-card p-2">
      <div className="flex items-center justify-between pl-3">
        <span className="text-sm text-muted-foreground">{language || "Text"}</span>
        <CopyButton text={code} label="Copy code" />
      </div>
      <pre
        className={cn(
          "overflow-auto p-3 pt-1 font-mono text-sm leading-relaxed",
          isCollapsed && "max-h-120 overflow-y-hidden print:max-h-none"
        )}
      >
        {tokens.map(({ text, kind }, i) =>
          kind ? (
            <span
              key={i}
              className={cn(
                kind === "comment" && "text-muted-foreground italic",
                kind === "string" && "text-code-string",
                kind === "number" && "text-code-number",
                kind === "keyword" && "font-medium text-primary",
                kind === "function" && "text-code-function"
              )}
            >
              {text}
            </span>
          ) : (
            text
          )
        )}
      </pre>
      {lineCount > COLLAPSE_AFTER && (
        <Button variant="text" size="sm" onClick={() => setIsExpanded(!isExpanded)}>
          {isExpanded ? "Show less" : `Show all ${lineCount} lines`}
        </Button>
      )}
    </div>
  );
}
