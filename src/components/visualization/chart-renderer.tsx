"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BarChart3, ChartPie, LineChart } from "lucide-react";
import { Segmented } from "@/components/ui/segmented";
import { Figure } from "./figure";
import { RingChart } from "./ring-chart";

type ChartType = "bar" | "line" | "donut";

const TYPES: Record<string, ChartType> = {
  bar: "bar",
  line: "line",
  area: "line",
  donut: "donut",
  pie: "donut",
};

const COLORS: Record<string, string> = {
  amber: "var(--chart-2)",
  blue: "var(--chart-3)",
  rose: "var(--chart-4)",
  emerald: "var(--chart-5)",
  purple: "var(--chart-6)",
};

const HEIGHT = 240;
const TOP = 24;
const BOTTOM = 30;
const CHAR_WIDTH = 7;

function parseChart(code: string) {
  const fields = new Map<string, string>();
  for (const line of code.split("\n")) {
    const match = line.match(/^\s*([\w-]+)\s*:\s*(.*)$/);
    if (match) fields.set(match[1].toLowerCase(), match[2].trim());
  }
  const list = (value = "") => value.split(",").map((item) => item.trim()).filter(Boolean);
  const labels = list(fields.get("labels") ?? fields.get("categories"));
  const points = list(fields.get("data") ?? fields.get("values")).map((value, i) => ({
    label: labels[i]?.replace(/^["']|["']$/g, "") ?? `Item ${i + 1}`,
    value: Number.parseFloat(value) || 0,
  }));
  return {
    type: TYPES[fields.get("type")?.toLowerCase() ?? ""] ?? "bar",
    title: fields.get("title") || "Chart",
    unit: fields.get("unit") ?? "",
    color: COLORS[fields.get("color")?.toLowerCase() ?? ""] ?? "var(--chart-1)",
    points,
  };
}

/** Round numbers for the scale, from below the lowest value to above the highest. */
function getTicks(values: number[]): number[] {
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  const rough = (high - low || 1) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough)!;
  const ticks: number[] = [];
  for (let i = Math.floor(low / step); i <= Math.ceil(high / step); i++) {
    ticks.push(Number((i * step).toPrecision(10)));
  }
  return ticks;
}

export function ChartRenderer({ code }: { code: string }) {
  const chart = useMemo(() => parseChart(code), [code]);
  const [chosenType, setChosenType] = useState<ChartType | null>(null);
  const type = chosenType ?? chart.type;
  const values = chart.points.map(({ value }) => value);
  const total = values.reduce((sum, value) => sum + value, 0);
  const format = (value: number) =>
    `${value.toLocaleString(undefined, { maximumFractionDigits: 1 })}${chart.unit && ` ${chart.unit}`}`;

  return (
    <Figure
      title={chart.title}
      code={code}
      actions={
        <Segmented
          label="Chart type"
          iconOnly
          value={type}
          onChange={setChosenType}
          segments={[
            { value: "bar", label: "Bars", icon: BarChart3 },
            { value: "line", label: "Line", icon: LineChart },
            { value: "donut", label: "Ring", icon: ChartPie },
          ]}
        />
      }
    >
      {chart.points.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          This chart has no values yet. Add a line such as <code>data: 3, 5, 2</code>.
        </p>
      ) : (
        <>
          {type === "donut" ? (
            <RingChart slices={chart.points} unit={chart.unit} />
          ) : (
            <AxisChart {...chart} type={type} format={format} />
          )}
          <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
            <span>Total {format(total)}</span>
            <span>Average {format(total / values.length)}</span>
            <span>Highest {format(Math.max(...values))}</span>
            <span>Lowest {format(Math.min(...values))}</span>
          </p>
        </>
      )}
    </Figure>
  );
}

function AxisChart({
  type,
  points,
  color,
  title,
  format,
}: ReturnType<typeof parseChart> & { format: (value: number) => string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  // Drawn at its real width, so the text keeps its size on phones
  const [width, setWidth] = useState(560);
  const [hovered, setHovered] = useState<number | null>(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setWidth(entry.contentRect.width);
    });
    observer.observe(boxRef.current!);
    return () => observer.disconnect();
  }, []);

  const ticks = getTicks(points.map(({ value }) => value));
  const low = ticks[0];
  const high = ticks[ticks.length - 1];
  const left = Math.max(...ticks.map((tick) => tick.toLocaleString().length)) * CHAR_WIDTH + 12;
  const band = (width - left) / points.length;
  const y = (value: number) => TOP + ((high - value) / (high - low)) * (HEIGHT - TOP - BOTTOM);
  const x = (i: number) => left + band * (i + 0.5);
  const barWidth = Math.max(2, Math.min(40, band - 4));

  // Leave out names that would run into each other
  const longest = Math.max(...points.map(({ label }) => label.length));
  const every = Math.ceil(Math.min(longest * CHAR_WIDTH + 8, 110) / band);
  const maxChars = Math.max(3, Math.floor((band * every) / CHAR_WIDTH));

  const line = points.map(({ value }, i) => `${x(i)},${y(value)}`).join(" L");
  const active = hovered === null ? null : points[hovered];
  const tipWidth = active ? format(active.value).length * CHAR_WIDTH + 20 : 0;

  return (
    <div ref={boxRef} className="min-w-0">
      <svg
        width={width}
        height={HEIGHT}
        viewBox={`0 0 ${width} ${HEIGHT}`}
        role="img"
        aria-label={`${title}. ${points.map(({ label, value }) => `${label}: ${format(value)}`).join(", ")}`}
        onPointerLeave={() => setHovered(null)}
        className="block max-w-full text-xs"
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={left} x2={width} y1={y(tick)} y2={y(tick)} className="stroke-border" />
            <text x={left - 8} y={y(tick) + 4} textAnchor="end" className="fill-muted-foreground">
              {tick.toLocaleString()}
            </text>
          </g>
        ))}

        {type === "bar" &&
          points.map(({ value }, i) => {
            const top = y(Math.max(0, value));
            const height = Math.abs(y(value) - y(0));
            const r = Math.min(4, height, barWidth / 2);
            const l = x(i) - barWidth / 2;
            // Only the end away from zero is rounded
            const path =
              value >= 0
                ? `M${l},${top + height} V${top + r} Q${l},${top} ${l + r},${top} H${l + barWidth - r} Q${l + barWidth},${top} ${l + barWidth},${top + r} V${top + height} Z`
                : `M${l},${top} V${top + height - r} Q${l},${top + height} ${l + r},${top + height} H${l + barWidth - r} Q${l + barWidth},${top + height} ${l + barWidth},${top + height - r} V${top} Z`;
            return <path key={i} d={path} fill={color} opacity={hovered === null || hovered === i ? 1 : 0.5} />;
          })}

        {type === "line" && (
          <>
            <path d={`M${x(0)},${y(0)} L${line} L${x(points.length - 1)},${y(0)} Z`} fill={color} opacity={0.15} />
            <path d={`M${line}`} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
            {points.map(({ value }, i) =>
              points.length <= 20 || hovered === i ? (
                <circle key={i} cx={x(i)} cy={y(value)} r={hovered === i ? 6 : 4} fill={color} className="stroke-card" strokeWidth={2} />
              ) : null
            )}
          </>
        )}

        {points.map(({ label }, i) => (
          <g key={i}>
            {i % every === 0 && (
              <text x={x(i)} y={HEIGHT - 8} textAnchor="middle" className="fill-muted-foreground">
                {label.length > maxChars ? `${label.slice(0, maxChars - 1)}…` : label}
              </text>
            )}
            {/* The whole column reacts, not only the mark */}
            <rect
              x={x(i) - band / 2}
              y={0}
              width={band}
              height={HEIGHT}
              fill="transparent"
              onPointerEnter={() => setHovered(i)}
              onPointerDown={() => setHovered(i)}
            />
          </g>
        ))}

        {active && (
          <g
            className="pointer-events-none"
            transform={`translate(${Math.max(tipWidth / 2, Math.min(width - tipWidth / 2, x(hovered!)))}, ${Math.max(22, y(Math.max(0, active.value)) - 8)})`}
          >
            <rect x={-tipWidth / 2} y={-22} width={tipWidth} height={22} rx={8} className="fill-foreground" />
            <text y={-7} textAnchor="middle" className="fill-background font-medium">
              {format(active.value)}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}
