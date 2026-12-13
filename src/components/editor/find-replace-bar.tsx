"use client";

import { useEffect, useRef, useState } from "react";
import { CaseSensitive, ChevronDown, ChevronUp, Replace, WholeWord, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import type { FindOptions } from "@/lib/editor/edits";

export interface FindState extends FindOptions {
  query: string;
  index: number;
  /** Goes up each time Find is asked for, so the field takes the focus again. */
  request: number;
}

const FIELD_CLASS =
  "h-10 min-w-0 flex-1 bg-transparent px-4 text-base outline-none placeholder:text-muted-foreground sm:text-sm";
const BOX_CLASS =
  "flex min-w-48 flex-1 items-center rounded-full bg-card pr-3 focus-within:outline-2 focus-within:outline-primary";

export function FindReplaceBar({
  find,
  count,
  onChange,
  onStep,
  onReplace,
  onReplaceAll,
  onClose,
}: {
  find: FindState;
  count: number;
  onChange: (change: Partial<FindState>) => void;
  onStep: (direction: 1 | -1) => void;
  onReplace: (replacement: string) => void;
  onReplaceAll: (replacement: string) => void;
  onClose: () => void;
}) {
  const [showReplace, setShowReplace] = useState(false);
  const [replacement, setReplacement] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Wait for a menu that asked for this to give the focus back
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 50);
    return () => window.clearTimeout(timer);
  }, [find.request]);

  const onKeyDown = (onEnter: (e: React.KeyboardEvent) => void) => (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      onEnter(e);
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <div role="search" className="mx-2 mb-2 shrink-0 space-y-2 rounded-2xl bg-muted p-2 sm:mx-3">
      <div className="flex flex-wrap items-center gap-1">
        <div className={BOX_CLASS}>
          <input
            ref={inputRef}
            value={find.query}
            onChange={(e) => onChange({ query: e.target.value, index: 0 })}
            onKeyDown={onKeyDown((e) => onStep(e.shiftKey ? -1 : 1))}
            placeholder="Find in this note"
            aria-label="Find in this note"
            className={FIELD_CLASS}
          />
          {find.query && (
            <span role="status" className="text-xs whitespace-nowrap text-muted-foreground">
              {count ? `${find.index + 1} of ${count}` : "No matches"}
            </span>
          )}
        </div>
        <IconButton icon={ChevronUp} label="Previous match" shortcut="Shift+Enter" disabled={!count} onClick={() => onStep(-1)} />
        <IconButton icon={ChevronDown} label="Next match" shortcut="Enter" disabled={!count} onClick={() => onStep(1)} />
        <IconButton
          icon={CaseSensitive}
          label="Match case"
          active={find.caseSensitive}
          onClick={() => onChange({ caseSensitive: !find.caseSensitive, index: 0 })}
        />
        <IconButton
          icon={WholeWord}
          label="Whole words only"
          active={find.wholeWord}
          onClick={() => onChange({ wholeWord: !find.wholeWord, index: 0 })}
        />
        <IconButton
          icon={Replace}
          label="Replace"
          active={showReplace}
          onClick={() => setShowReplace((shown) => !shown)}
        />
        <IconButton icon={X} label="Close" shortcut="Esc" onClick={onClose} />
      </div>
      {showReplace && (
        <div className="flex flex-wrap items-center gap-1">
          <div className={BOX_CLASS}>
            <input
              value={replacement}
              onChange={(e) => setReplacement(e.target.value)}
              onKeyDown={onKeyDown(() => onReplace(replacement))}
              placeholder="Replace with"
              aria-label="Replace with"
              className={FIELD_CLASS}
            />
          </div>
          <Button variant="tonal" size="sm" disabled={!count} onClick={() => onReplace(replacement)}>
            Replace
          </Button>
          <Button variant="tonal" size="sm" disabled={!count} onClick={() => onReplaceAll(replacement)}>
            Replace all
          </Button>
        </div>
      )}
    </div>
  );
}
