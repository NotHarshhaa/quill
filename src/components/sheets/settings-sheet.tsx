"use client";

import { ArrowDownToLine, Code, DatabaseBackup, FileUp, RotateCcw } from "lucide-react";
import { ThemePicker } from "@/components/layout/theme-toggle";
import { Segmented } from "@/components/ui/segmented";
import { ListRow, Sheet } from "@/components/ui/sheet";
import { CURRENT_APP_VERSION, GITHUB_REPO } from "@/lib/updater/update-checker";

const GOALS = [0, 250, 500, 1000];

export function SettingsSheet({
  open,
  onOpenChange,
  goal,
  onGoalChange,
  onBackup,
  onRestore,
  onImport,
  onCheckForUpdates,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal: number;
  onGoalChange: (goal: number) => void;
  onBackup: () => void;
  onRestore: () => void;
  onImport: () => void;
  /** Only in the Android app. */
  onCheckForUpdates?: () => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Settings">
      <Section title="Theme">
        <ThemePicker />
      </Section>
      <Section title="Words to write per note">
        <Segmented
          label="Words to write per note"
          value={String(goal)}
          onChange={(value) => onGoalChange(Number(value))}
          segments={GOALS.map((value) => ({
            value: String(value),
            label: value ? value.toLocaleString() : "Off",
          }))}
        />
      </Section>
      <Section title="Your notes">
        <div className="group-list">
          <ListRow
            icon={DatabaseBackup}
            label="Back up all notes"
            description="One file with your notes, images and older versions"
            onClick={onBackup}
          />
          <ListRow
            icon={RotateCcw}
            label="Restore a backup"
            description="Replaces the notes that are here now"
            onClick={onRestore}
          />
          <ListRow
            icon={FileUp}
            label="Import files"
            description="Adds Markdown or text files as new notes"
            onClick={onImport}
          />
        </div>
      </Section>
      <Section title={`Quill ${CURRENT_APP_VERSION}`}>
        <div className="group-list">
          {onCheckForUpdates && (
            <ListRow icon={ArrowDownToLine} label="Check for updates" onClick={onCheckForUpdates} />
          )}
          <ListRow
            icon={Code}
            label="Source code"
            description={`github.com/${GITHUB_REPO}`}
            onClick={() => window.open(`https://github.com/${GITHUB_REPO}`, "_blank", "noopener")}
          />
        </div>
      </Section>
    </Sheet>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-6">
      <h3 className="mb-2 px-1 text-sm font-medium text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}
