"use client";

import { Clock, CloudRain, Disc, LucideIcon, Pause, Play, RotateCcw, Volume2, Waves, Wind } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Segmented } from "@/components/ui/segmented";
import { ListRow, Sheet } from "@/components/ui/sheet";
import { focusSession, useFocusSession } from "@/lib/audio/focusSession";
import type { SoundscapeType } from "@/lib/audio/soundscapes";

const SOUNDS: { type: SoundscapeType; label: string; icon: LucideIcon }[] = [
  { type: "rain", label: "Rain", icon: CloudRain },
  { type: "waves", label: "Waves", icon: Waves },
  { type: "wind", label: "Wind", icon: Wind },
  { type: "vinyl", label: "Vinyl crackle", icon: Disc },
  { type: "clock", label: "Clock", icon: Clock },
];

/** A focus timer and background sounds. Both go on when this is closed. */
export function FocusSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const session = useFocusSession();
  const minutes = String(Math.floor(session.timeLeft / 60)).padStart(2, "0");
  const seconds = String(session.timeLeft % 60).padStart(2, "0");

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Focus timer and sounds">
      <Segmented
        label="Timer"
        value={session.timerMode}
        onChange={(mode) => focusSession.setMode(mode)}
        segments={[
          { value: "focus", label: "Focus" },
          { value: "shortBreak", label: "Short break" },
          { value: "longBreak", label: "Long break" },
        ]}
      />
      <div className="my-4 flex flex-col items-center gap-4 rounded-2xl bg-card py-6">
        <p className="text-6xl font-medium tabular-nums">
          {minutes}:{seconds}
        </p>
        <div className="flex gap-2">
          <Button onClick={() => focusSession.toggleTimer()}>
            {session.isTimerRunning ? <Pause /> : <Play />}
            {session.isTimerRunning ? "Pause" : "Start"}
          </Button>
          <IconButton icon={RotateCcw} label="Start over" onClick={() => focusSession.resetTimer()} />
        </div>
        {session.completedSessions > 0 && (
          <p className="text-sm text-muted-foreground">
            {session.completedSessions} {session.completedSessions === 1 ? "session" : "sessions"} done
          </p>
        )}
      </div>

      <h3 className="mb-2 px-1 text-sm font-medium text-muted-foreground">Background sound</h3>
      <div className="group-list">
        {SOUNDS.map(({ type, label, icon }) => {
          const isPlaying = session.isPlayingAudio && session.selectedSound === type;
          return (
            <ListRow
              key={type}
              icon={icon}
              label={label}
              active={isPlaying}
              hint={isPlaying ? "Playing" : undefined}
              onClick={() => focusSession.toggleSound(type)}
            />
          );
        })}
      </div>
      <label className="mt-4 flex h-11 items-center gap-3 px-1">
        <Volume2 className="size-5 shrink-0 text-muted-foreground" />
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={session.volume}
          onChange={(e) => focusSession.setVolume(Number(e.target.value))}
          aria-label="Volume"
          className="w-full accent-primary"
        />
      </label>
    </Sheet>
  );
}
