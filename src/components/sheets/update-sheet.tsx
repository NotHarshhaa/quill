"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { MarkdownBlocks } from "@/components/preview/preview-elements";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { parseMarkdown } from "@/lib/markdown/parser";
import { downloadAndInstallApk, InstallProgress, openReleasePage } from "@/lib/updater/apk-installer";
import {
  checkForAppUpdate,
  CURRENT_APP_VERSION,
  dismissVersion,
  setRemindLaterUntil,
  UpdateCheckResult,
} from "@/lib/updater/update-checker";

const ONE_DAY = 24 * 60 * 60 * 1000;

/** Looks for a new version shortly after the Android app starts. */
export function useUpdateNotice(onOpen: () => void) {
  const openRef = useRef(onOpen);
  useEffect(() => {
    openRef.current = onOpen;
  });
  useEffect(() => {
    const timer = window.setTimeout(async () => {
      const { status, info } = await checkForAppUpdate();
      if (status !== "available" || !info) return;
      toast(`Quill ${info.latestVersion} is ready`, {
        duration: 12000,
        action: { label: "See", onClick: () => openRef.current() },
      });
    }, 3500);
    return () => window.clearTimeout(timer);
  }, []);
}

const STAGE_TEXT: Partial<Record<InstallProgress["stage"], string>> = {
  downloading: "Downloading the update",
  ready: "Downloaded",
  installing: "Opening the installer",
  "needs-permission": "Allow Quill to install apps in the settings that just opened, then try again.",
};

/** Updates for the Android app, which does not come from a store. */
export function UpdateSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Updates">
      <UpdateBody onClose={() => onOpenChange(false)} />
    </Sheet>
  );
}

function UpdateBody({ onClose }: { onClose: () => void }) {
  const [result, setResult] = useState<UpdateCheckResult | null>(null);
  const [progress, setProgress] = useState<InstallProgress | null>(null);

  useEffect(() => {
    let isOpen = true;
    void checkForAppUpdate({ force: true, ignoreDismissed: true }).then((next) => {
      if (isOpen) setResult(next);
    });
    return () => {
      isOpen = false;
    };
  }, []);

  const info = result?.status === "available" ? result.info : undefined;
  const notes = useMemo(() => parseMarkdown(info?.releaseNotes ?? ""), [info]);
  const isBusy = progress?.stage === "downloading" || progress?.stage === "installing";

  if (!result) {
    return (
      <p role="status" className="text-muted-foreground">
        Looking for a new version
      </p>
    );
  }
  if (!info) {
    return (
      <p role="status" className="text-muted-foreground">
        {result.status === "up-to-date" ? `Quill ${CURRENT_APP_VERSION} is the newest version.` : result.message}
      </p>
    );
  }

  return (
    <>
      <p className="text-lg font-medium">Quill {info.latestVersion} is ready</p>
      <p className="mb-4 text-sm text-muted-foreground">
        You have {info.currentVersion}.
        {info.apkSize ? ` The download is ${(info.apkSize / 1024 / 1024).toFixed(1)} MB.` : ""}
      </p>

      {notes.length > 0 && (
        <div className="mb-4 max-h-80 overflow-y-auto rounded-xl bg-card p-4 text-sm">
          <MarkdownBlocks blocks={notes} />
        </div>
      )}

      {progress && progress.stage !== "idle" && (
        <div role="status" className="mb-4 text-sm">
          <p className={progress.stage === "error" ? "text-destructive" : undefined}>
            {progress.stage === "error" ? progress.message : STAGE_TEXT[progress.stage]}
            {progress.stage === "downloading" && progress.percent >= 0 && `, ${progress.percent}%`}
          </p>
          {progress.stage === "downloading" && (
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-[width]"
                style={{ width: `${progress.percent < 0 ? 40 : progress.percent}%` }}
              />
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button
          disabled={isBusy || !info.downloadUrl}
          onClick={() => downloadAndInstallApk(info.downloadUrl, info.latestVersion, setProgress)}
        >
          {progress?.stage === "error" ? "Try again" : "Download and install"}
        </Button>
        {info.releaseUrl && (
          <Button variant="tonal" onClick={() => openReleasePage(info.releaseUrl)}>
            Release page
          </Button>
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          variant="text"
          onClick={() => {
            setRemindLaterUntil(Date.now() + ONE_DAY);
            onClose();
          }}
        >
          Remind me tomorrow
        </Button>
        <Button
          variant="text"
          onClick={() => {
            dismissVersion(info.latestVersion);
            onClose();
          }}
        >
          Skip this version
        </Button>
      </div>
    </>
  );
}
