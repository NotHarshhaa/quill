"use client";

import { useEffect, useState } from "react";
import { CheckSquare, FileText, Hash, Wand2, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { aiEngine } from "@/lib/ai/aiEngine";
import { AIAction, AIModelProgress, AIProvider } from "@/lib/ai/types";
import { extractTags } from "@/lib/tagging";
import { Note } from "@/lib/storage/schema";

/** The writing tools, in the order every menu shows them. */
export const AI_ACTIONS: {
  action: AIAction;
  title: string;
  description: string;
  icon: LucideIcon;
}[] = [
  { action: "summarize", title: "Summarise", description: "Put the main points at the top", icon: FileText },
  { action: "action_items", title: "Find tasks", description: "List the things to do", icon: CheckSquare },
  { action: "polish", title: "Tidy up", description: "Fix headings, lists and spacing", icon: Wand2 },
  { action: "tags", title: "Suggest tags", description: "Add tags for the main topics", icon: Hash },
];

export const PROVIDER_LABELS: Record<AIProvider, string> = {
  heuristic: "Built-in rules",
  webgpu: "Local model",
  window_ai: "Browser model",
};

const NOTHING_FOUND: Record<AIAction, string> = {
  summarize: "There is not enough text to summarise yet",
  action_items: "No tasks found in this note",
  polish: "This note is already tidy",
  tags: "No repeated topics found to use as tags",
};

const DONE: Record<AIAction, string> = {
  summarize: "Summary added",
  action_items: "Task list added",
  polish: "Note tidied",
  tags: "Tags added",
};

/** Put the result of an action into the note's current text. */
export function applyResult(action: AIAction, result: string, content: string): string {
  switch (action) {
    case "summarize": {
      const summary = `> [!NOTE] Summary\n${result
        .split("\n")
        .map((line) => `> ${line}`)
        .join("\n")}\n\n`;
      const heading = content.match(/^#\s+[^\n]+\n+/)?.[0] || "";
      return heading + summary + content.slice(heading.length);
    }
    case "action_items":
      return `${content.trimEnd()}\n\n## Tasks\n\n${result}\n`;
    case "tags":
      return `${content.trimEnd()}\n\n${result}\n`;
    case "polish":
      return result;
  }
}

/** A model may add other text around its answer; keep only the part that was asked for. */
function cleanResult(action: AIAction, result: string, content: string): string {
  if (action === "action_items") {
    return result
      .split("\n")
      .filter((line) => /^\s*[-*+]\s+\[[ xX]\]\s+\S/.test(line))
      .join("\n");
  }
  if (action === "tags") {
    const existing = extractTags(content);
    return extractTags(result)
      .filter((tag) => !existing.includes(tag))
      .slice(0, 5)
      .map((tag) => `#${tag}`)
      .join(" ");
  }
  return result.trim();
}

/**
 * Runs the writing tools on the open note. The result goes into the note it was
 * made for, on top of anything typed in the meantime.
 */
export function useAIActions(
  note: Note | undefined,
  content: string,
  editNote: (
    id: string,
    edit: (content: string) => string,
    options: { keepRevision: boolean }
  ) => void
) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<AIModelProgress>({ status: "idle" });

  useEffect(() => aiEngine.subscribe(setProgress), []);

  const run = async (action: AIAction) => {
    if (!note || isProcessing) return;
    if (!content.trim()) {
      toast.error("This note is empty. Write something first.");
      return;
    }
    setIsProcessing(true);
    try {
      const raw = await aiEngine.execute(action, content);
      const result = cleanResult(action, raw, content);
      if (!result || (action === "polish" && result === content.trim())) {
        toast.info(NOTHING_FOUND[action]);
        return;
      }
      editNote(note.id, (latest) => applyResult(action, result, latest), { keepRevision: true });
      toast.success(DONE[action]);
    } catch (error) {
      console.error(error);
      toast.error("That did not work. Your note was not changed.");
    } finally {
      setIsProcessing(false);
    }
  };

  return { isProcessing, progress, run };
}

export type AIActions = ReturnType<typeof useAIActions>;
