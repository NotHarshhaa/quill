"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

export interface RingSlice {
  label: string;
  value: number;
}

const MAX_SLICES = 6;
const SIZE = 180;
const RADIUS = 72;
const LENGTH = 2 * Math.PI * RADIUS;
/** Space between two parts, in pixels along the ring. */
const GAP = 2;

/** Parts of a whole. Anything past the sixth part is added up as "Other". */
export function RingChart({ slices, unit = "" }: { slices: RingSlice[]; unit?: string }) {
  const [hovered, setHovered] = useState<number | null>(null);

  const positive = slices.filter(({ value }) => value > 0);
  const shown =
    positive.length > MAX_SLICES
      ? [
          ...positive.slice(0, MAX_SLICES - 1),
          {
            label: "Other",
            value: positive.slice(MAX_SLICES - 1).reduce((sum, { value }) => sum + value, 0),
          },
        ]
      : positive;
  const total = shown.reduce((sum, { value }) => sum + value, 0);
  if (total === 0) return <p className="text-sm text-muted-foreground">There are no values to show.</p>;

  const active = hovered === null ? null : shown[hovered];
  const format = (value: number) => `${value.toLocaleString()}${unit && ` ${unit}`}`;

  return (
    <div className="flex flex-col items-center gap-6 py-2 sm:flex-row sm:justify-center">
      <svg
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="img"
        aria-label={shown.map(({ label, value }) => `${label}: ${format(value)}`).join(", ")}
        className="shrink-0"
      >
        {shown.map(({ label, value }, i) => {
          const before = shown.slice(0, i).reduce((sum, slice) => sum + slice.value, 0);
          const length = (value / total) * LENGTH;
          return (
            <circle
              key={i}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              stroke={`var(--chart-${i + 1})`}
              strokeWidth={hovered === i ? 30 : 24}
              strokeDasharray={`${Math.max(1, length - (shown.length > 1 ? GAP : 0))} ${LENGTH}`}
              transform={`rotate(${(before / total) * 360 - 90} ${SIZE / 2} ${SIZE / 2})`}
              onPointerEnter={() => setHovered(i)}
              onPointerLeave={() => setHovered(null)}
              className="transition-[stroke-width]"
            >
              <title>{`${label}: ${format(value)}`}</title>
            </circle>
          );
        })}
        <text x="50%" y="50%" textAnchor="middle" className="fill-foreground text-lg font-medium">
          {(active?.value ?? total).toLocaleString()}
        </text>
        <text x="50%" y="50%" dy="18" textAnchor="middle" className="fill-muted-foreground text-xs">
          {active ? `${Math.round((active.value / total) * 100)}%` : "Total"}
        </text>
      </svg>
      <ul className="w-full max-w-64 text-sm">
        {shown.map(({ label, value }, i) => (
          <li
            key={i}
            onPointerEnter={() => setHovered(i)}
            onPointerLeave={() => setHovered(null)}
            className={cn("flex items-center gap-2.5 rounded-lg px-2 py-1.5", hovered === i && "bg-muted")}
          >
            <span className="size-3 shrink-0 rounded-full" style={{ background: `var(--chart-${i + 1})` }} />
            <span className="min-w-0 flex-1 truncate">{label}</span>
            <span className="text-muted-foreground">{Math.round((value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
