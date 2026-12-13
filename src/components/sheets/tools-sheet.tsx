"use client";

import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ListRow, Sheet } from "@/components/ui/sheet";
import { aiEngine } from "@/lib/ai/aiEngine";
import { AIProvider } from "@/lib/ai/types";
import { AI_ACTIONS, AIActions, PROVIDER_LABELS } from "@/lib/ai/useAIActions";

const DESCRIPTIONS: Record<AIProvider, string> = {
  heuristic: "Works at once and needs no download",
  webgpu: "A small AI model. Downloads 85 MB once, then also works offline",
  window_ai: "The AI model that is built into this browser",
};

export function ToolsSheet({
  open,
  onOpenChange,
  tools,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tools: AIActions;
}) {
  const [provider, setProvider] = useState<AIProvider>("heuristic");
  const [hasBrowserModel, setHasBrowserModel] = useState(false);
  const { isProcessing, progress, run } = tools;
  const percent = Math.round(progress.progress ?? 0);

  useEffect(() => {
    if (!open) return;
    setProvider(aiEngine.getPreferredProvider());
    void aiEngine.hasBrowserModel().then(setHasBrowserModel);
  }, [open]);

  const providers: AIProvider[] = ["heuristic", "webgpu"];
  if (hasBrowserModel) providers.push("window_ai");

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Writing tools"
      description="They work on the open note, and your text never leaves this device."
    >
      <div className="group-list">
        {AI_ACTIONS.map(({ action, title, description, icon }) => (
          <ListRow
            key={action}
            icon={icon}
            label={title}
            description={description}
            disabled={isProcessing}
            onClick={async () => {
              await run(action);
              onOpenChange(false);
            }}
          />
        ))}
      </div>

      {isProcessing && (
        <p role="status" className="mt-4 flex items-center gap-3 px-1 text-sm">
          <LoaderCircle className="size-5 animate-spin text-primary" />
          {progress.status === "downloading" ? `Downloading the model, ${percent}%` : "Working on your note"}
        </p>
      )}

      <fieldset className="mt-6" disabled={isProcessing}>
        <legend className="mb-2 px-1 text-sm font-medium text-muted-foreground">How they work</legend>
        <div className="group-list">
          {providers.map((value) => (
            <label key={value} className="flex cursor-pointer items-center gap-4 px-4 py-3 text-sm">
              <input
                type="radio"
                name="provider"
                checked={provider === value}
                onChange={() => {
                  setProvider(value);
                  aiEngine.setPreferredProvider(value);
                }}
                className="size-5 shrink-0 accent-primary"
              />
              <span>
                <span className="block font-medium">{PROVIDER_LABELS[value]}</span>
                <span className="text-muted-foreground">{DESCRIPTIONS[value]}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {provider === "webgpu" && !isProcessing && (
        <div className="mt-3 px-1 text-sm">
          {progress.status === "ready" ? (
            <p className="text-muted-foreground">The model is ready.</p>
          ) : progress.status === "downloading" || progress.status === "loading" ? (
            <p role="status" className="text-muted-foreground">
              Downloading the model, {percent}%
            </p>
          ) : (
            <Button variant="tonal" size="sm" onClick={() => void aiEngine.preloadModel()}>
              Download the model now
            </Button>
          )}
          {progress.status === "error" && (
            <p className="mt-2 text-destructive">The download did not work. Check your connection and try again.</p>
          )}
        </div>
      )}
    </Sheet>
  );
}
