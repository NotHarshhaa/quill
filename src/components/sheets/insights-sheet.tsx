"use client";

import { useMemo, useState } from "react";
import { Sheet } from "@/components/ui/sheet";
import { activityTracker, DayActivity } from "@/lib/storage/activityTracker";
import { Note } from "@/lib/storage/schema";
import { cn, countWords } from "@/lib/utils";

const WEEKS = 24;

function formatDay(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function countSyllables(word: string): number {
  if (word.length <= 3) return 1;
  const core = word.replace(/(?:[^laeiouy]|ed|es|e)$/, "").replace(/^y/, "");
  return core.match(/[aeiouy]{1,2}/g)?.length ?? 1;
}

/** Flesch reading ease, which only means something for English text. */
function readingEase(text: string): { score: number; label: string } | null {
  const words = text.toLowerCase().match(/\b[a-z]+\b/g) ?? [];
  if (words.length < 30) return null;
  const sentences = Math.max(1, text.match(/[^.!?]+[.!?]+(\s|$)/g)?.length ?? 1);
  const syllables = words.reduce((sum, word) => sum + countSyllables(word), 0);
  const raw = 206.835 - 1.015 * (words.length / sentences) - 84.6 * (syllables / words.length);
  const score = Math.round(Math.min(100, Math.max(0, raw)));
  const label =
    score >= 80 ? "very easy" : score >= 60 ? "plain English" : score >= 30 ? "fairly hard" : "hard to read";
  return { score, label };
}

export function InsightsSheet({
  open,
  onOpenChange,
  note,
  notes,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  note?: Note;
  notes: Note[];
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Writing insights">
      <Insights note={note} notes={notes} />
    </Sheet>
  );
}

/** Only there while the window is open, so the numbers are read when it opens. */
function Insights({ note, notes }: { note?: Note; notes: Note[] }) {
  // Whole weeks from Sunday, up to today
  const [days] = useState(() => activityTracker.getDays((WEEKS - 1) * 7 + new Date().getDay() + 1));
  const recent = days.slice(-14);

  const text = note?.content ?? "";
  const words = countWords(text);
  const ease = useMemo(() => readingEase(text), [text]);
  const totals = useMemo(
    () => ({
      words: notes.reduce((sum, n) => sum + countWords(n.content), 0),
      links: notes.reduce((sum, n) => sum + (n.content.match(/\[\[[^\]]+\]\]/g)?.length ?? 0), 0),
    }),
    [notes]
  );

  return (
    <>
      <h3 className="mb-2 px-1 text-sm font-medium text-muted-foreground">Words per day</h3>
      <WeekBars days={recent} />
      <ActivityMap days={days} />

      {note && (
        <>
          <h3 className="mt-6 mb-2 truncate px-1 text-sm font-medium text-muted-foreground">
            {note.title || "Untitled"}
          </h3>
          <div className="grid grid-cols-3 gap-1">
            <Stat value={words.toLocaleString()} label="words" />
            <Stat value={`${Math.max(1, Math.ceil(words / 200))} min`} label="to read" />
            <Stat value={`${Math.max(1, Math.ceil(words / 130))} min`} label="to say aloud" />
          </div>
          {ease && (
            <p className="mt-2 px-1 text-sm text-muted-foreground">
              Reading ease {ease.score} of 100: {ease.label}.
            </p>
          )}
        </>
      )}

      <h3 className="mt-6 mb-2 px-1 text-sm font-medium text-muted-foreground">All notes</h3>
      <div className="grid grid-cols-3 gap-1">
        <Stat value={notes.length.toLocaleString()} label={notes.length === 1 ? "note" : "notes"} />
        <Stat value={totals.words.toLocaleString()} label="words" />
        <Stat value={totals.links.toLocaleString()} label="links" />
      </div>
    </>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl bg-card p-4">
      <p className="text-2xl font-medium">{value}</p>
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  );
}

const describe = ({ date, wordsWritten }: DayActivity) =>
  `${formatDay(date)}: ${wordsWritten.toLocaleString()} ${wordsWritten === 1 ? "word" : "words"}`;

function WeekBars({ days }: { days: DayActivity[] }) {
  const [hovered, setHovered] = useState<DayActivity | null>(null);
  const total = days.reduce((sum, day) => sum + day.wordsWritten, 0);
  const max = Math.max(1, ...days.map((day) => day.wordsWritten));

  return (
    <div className="rounded-xl bg-card p-4">
      <p className="text-2xl font-medium">{(hovered ? hovered.wordsWritten : total).toLocaleString()}</p>
      <p className="text-sm text-muted-foreground">
        {hovered ? formatDay(hovered.date) : "in the last 14 days"}
      </p>
      <div
        role="img"
        aria-label={`Words added per day. ${days.filter((day) => day.wordsWritten).map(describe).join(", ") || "None yet"}`}
        className="mt-4 flex h-24 border-b border-border"
        onPointerLeave={() => setHovered(null)}
      >
        {days.map((day) => (
          <div
            key={day.date}
            onPointerEnter={() => setHovered(day)}
            className="flex h-full flex-1 items-end justify-center px-px"
          >
            <div
              style={{ height: day.wordsWritten ? `max(4px, ${(day.wordsWritten / max) * 100}%)` : 0 }}
              className={cn(
                "w-full max-w-5 rounded-t-sm bg-chart-1",
                hovered && hovered.date !== day.date && "opacity-50"
              )}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-muted-foreground">
        <span>{formatDay(days[0].date)}</span>
        <span>Today</span>
      </div>
    </div>
  );
}

/** One colour, from light to strong. */
const LEVELS = [
  "var(--muted)",
  "color-mix(in oklab, var(--chart-1) 35%, var(--card))",
  "color-mix(in oklab, var(--chart-1) 60%, var(--card))",
  "color-mix(in oklab, var(--chart-1) 80%, var(--card))",
  "var(--chart-1)",
];

function getLevel(words: number): number {
  return words === 0 ? 0 : words < 150 ? 1 : words < 400 ? 2 : words < 800 ? 3 : 4;
}

function ActivityMap({ days }: { days: DayActivity[] }) {
  const [hovered, setHovered] = useState<DayActivity | null>(null);
  const active = days.filter((day) => day.wordsWritten > 0).length;
  return (
    <div className="mt-1 rounded-xl bg-card p-4">
      <p className="mb-3 text-sm text-muted-foreground">
        {hovered ? describe(hovered) : `You wrote on ${active} ${active === 1 ? "day" : "days"} in the last ${WEEKS} weeks`}
      </p>
      <div
        role="img"
        aria-label={`Writing activity: ${active} active days in the last ${WEEKS} weeks`}
        onPointerLeave={() => setHovered(null)}
        className="grid grid-flow-col grid-rows-7 gap-[2px]"
        style={{ gridTemplateColumns: `repeat(${WEEKS}, minmax(0, 1fr))` }}
      >
        {days.map((day) => (
          <div
            key={day.date}
            onPointerEnter={() => setHovered(day)}
            style={{ backgroundColor: LEVELS[getLevel(day.wordsWritten)] }}
            className="aspect-square rounded-xs"
          />
        ))}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1 text-xs text-muted-foreground">
        <span className="mr-1">Less</span>
        {LEVELS.map((color) => (
          <span key={color} style={{ backgroundColor: color }} className="size-3 rounded-xs" />
        ))}
        <span className="ml-1">More</span>
      </div>
    </div>
  );
}
