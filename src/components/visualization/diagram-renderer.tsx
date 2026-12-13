"use client";

import { useId, useMemo, useState } from "react";
import { ZoomIn, ZoomOut } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { FlowEdge, FlowNode, parseFlowchart } from "@/lib/diagrams/flowchart";
import { parseMindmap } from "@/lib/diagrams/mindmap";
import { parsePie } from "@/lib/diagrams/pie";
import { parseSequence } from "@/lib/diagrams/sequence";
import { textWidth } from "@/lib/diagrams/text";
import { Figure } from "./figure";
import { RingChart } from "./ring-chart";

const TITLES = [
  [/^(graph|flowchart)\b/i, "Flowchart"],
  [/^sequenceDiagram\b/i, "Sequence diagram"],
  [/^mindmap\b/i, "Mind map"],
  [/^pie\b/i, "Pie chart"],
] as const;

export function DiagramRenderer({ code }: { code: string }) {
  const [scale, setScale] = useState(1);
  const source = code.trim().replace(/^(%%.*\n\s*)+/, "");
  const kind = TITLES.find(([pattern]) => pattern.test(source))?.[1];

  if (kind === "Pie chart") {
    const { title, slices } = parsePie(source);
    return (
      <Figure title={title ?? kind} code={code}>
        <RingChart slices={slices} />
      </Figure>
    );
  }

  const View = { Flowchart: FlowchartView, "Sequence diagram": SequenceView, "Mind map": MindmapView }[
    kind ?? "Flowchart"
  ];
  const zoom = (by: number) => setScale((s) => Math.min(2.5, Math.max(0.5, s + by)));
  return (
    <Figure
      title={kind ?? "Diagram"}
      code={code}
      actions={
        kind && (
          <>
            <IconButton icon={ZoomOut} label="Smaller" size="icon-sm" disabled={scale <= 0.5} onClick={() => zoom(-0.25)} />
            <IconButton icon={ZoomIn} label="Larger" size="icon-sm" disabled={scale >= 2.5} onClick={() => zoom(0.25)} />
          </>
        )
      }
    >
      {kind ? (
        <View code={source} scale={scale} />
      ) : (
        <p className="text-sm text-muted-foreground">
          Quill can draw flowcharts, sequence diagrams, mind maps and pie charts. Start the code with{" "}
          <code>graph TD</code>, <code>sequenceDiagram</code>, <code>mindmap</code> or <code>pie</code>.
        </p>
      )}
    </Figure>
  );
}

interface ViewProps {
  code: string;
  scale: number;
}

function Canvas({
  width,
  height,
  scale,
  label,
  children,
}: {
  width: number;
  height: number;
  scale: number;
  label: string;
  children: React.ReactNode;
}) {
  if (width === 0) return <p className="text-sm text-muted-foreground">There is nothing to draw yet.</p>;
  return (
    <svg
      width={width * scale}
      height={height * scale}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
      className="mx-auto block max-w-none text-[13px] print:h-auto print:max-w-full"
    >
      {children}
    </svg>
  );
}

function ArrowHead({ id }: { id: string }) {
  return (
    <defs>
      <marker id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto">
        <path d="M0,0 L10,5 L0,10 Z" className="fill-muted-foreground" />
      </marker>
    </defs>
  );
}

/** A text on a background, so a line behind it does not cross it. */
function LineLabel({ x, y, text }: { x: number; y: number; text: string }) {
  const width = textWidth(text) + 10;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-width / 2} y={-10} width={width} height={20} rx={6} className="fill-card" />
      <text y={4.5} textAnchor="middle" className="fill-foreground">
        {text}
      </text>
    </g>
  );
}

/* -------------------------------- Flowchart ------------------------------- */

function FlowchartView({ code, scale }: ViewProps) {
  const { isHorizontal, nodes, edges, width, height } = useMemo(() => parseFlowchart(code), [code]);
  const arrowId = useId();
  const lines = edges.map((edge) => ({ edge, ...edgePath(edge, isHorizontal, width, height) }));
  return (
    <Canvas width={width} height={height} scale={scale} label={`Flowchart: ${nodes.map((n) => n.label).join(", ")}`}>
      <ArrowHead id={arrowId} />
      {lines.map(({ edge, path }, i) => (
        <path
          key={i}
          d={path}
          fill="none"
          className="stroke-muted-foreground"
          strokeWidth={edge.style === "thick" ? 3 : 1.5}
          strokeDasharray={edge.style === "dotted" ? "4 4" : undefined}
          markerEnd={edge.arrow ? `url(#${arrowId})` : undefined}
        />
      ))}
      {nodes.map((node) => (
        <g key={node.id}>
          <Shape node={node} />
          <text
            x={node.x + node.width / 2}
            y={node.y + node.height / 2 + (node.shape === "database" ? 8 : 4.5)}
            textAnchor="middle"
            className="fill-tonal-foreground font-medium"
          >
            {node.label}
          </text>
        </g>
      ))}
      {lines.map(({ edge, x, y }, i) => edge.label && <LineLabel key={i} x={x} y={y} text={edge.label} />)}
    </Canvas>
  );
}

/** The line of an arrow and the middle of it. */
function edgePath({ from, to, isBack }: FlowEdge, isHorizontal: boolean, width: number, height: number) {
  const centerX = (node: FlowNode) => node.x + node.width / 2;
  const centerY = (node: FlowNode) => node.y + node.height / 2;

  if (isBack) {
    // Around the side: to the right, or below when the chart runs sideways
    if (isHorizontal) {
      const bottom = height - 20;
      return {
        path: `M${centerX(from)},${from.y + from.height} C${centerX(from)},${bottom} ${centerX(to)},${bottom} ${centerX(to)},${to.y + to.height}`,
        x: (centerX(from) + centerX(to)) / 2,
        y: bottom - 12,
      };
    }
    const right = width - 12;
    return {
      path: `M${from.x + from.width},${centerY(from)} C${right + 12},${centerY(from)} ${right + 12},${centerY(to)} ${to.x + to.width},${centerY(to)}`,
      x: right - 20,
      y: (centerY(from) + centerY(to)) / 2,
    };
  }

  const isForward = isHorizontal ? from.x <= to.x : from.y <= to.y;
  const x1 = isHorizontal ? from.x + (isForward ? from.width : 0) : centerX(from);
  const y1 = isHorizontal ? centerY(from) : from.y + (isForward ? from.height : 0);
  const x2 = isHorizontal ? to.x + (isForward ? 0 : to.width) : centerX(to);
  const y2 = isHorizontal ? centerY(to) : to.y + (isForward ? 0 : to.height);
  const x = (x1 + x2) / 2;
  const y = (y1 + y2) / 2;
  return {
    path: isHorizontal
      ? `M${x1},${y1} C${x},${y1} ${x},${y2} ${x2},${y2}`
      : `M${x1},${y1} C${x1},${y} ${x2},${y} ${x2},${y2}`,
    x,
    y,
  };
}

function Shape({ node: { shape, x, y, width, height } }: { node: FlowNode }) {
  const className = "fill-tonal";
  if (shape === "diamond") {
    return (
      <polygon
        points={`${x + width / 2},${y} ${x + width},${y + height / 2} ${x + width / 2},${y + height} ${x},${y + height / 2}`}
        className="fill-warning-container stroke-warning-container"
        strokeWidth={6}
        strokeLinejoin="round"
      />
    );
  }
  if (shape === "circle") {
    return <circle cx={x + width / 2} cy={y + height / 2} r={width / 2} className={className} />;
  }
  if (shape === "database") {
    return (
      <>
        <path
          d={`M${x},${y + 7} a${width / 2},7 0 0 1 ${width},0 v${height - 14} a${width / 2},7 0 0 1 ${-width},0 Z`}
          className={className}
        />
        <path d={`M${x},${y + 7} a${width / 2},7 0 0 0 ${width},0`} fill="none" className="stroke-muted-foreground" />
      </>
    );
  }
  return <rect x={x} y={y} width={width} height={height} rx={shape === "round" ? height / 2 : 10} className={className} />;
}

/* -------------------------------- Sequence -------------------------------- */

const STEP_HEIGHT = 52;

function SequenceView({ code, scale }: ViewProps) {
  const { participants, steps, width } = useMemo(() => parseSequence(code), [code]);
  const arrowId = useId();
  const height = 80 + steps.length * STEP_HEIGHT;
  return (
    <Canvas
      width={participants.length ? width : 0}
      height={height}
      scale={scale}
      label={`Sequence diagram: ${steps.map((step) => (step.type === "message" ? `${step.from.label} to ${step.to.label}: ${step.text}` : step.text)).join(", ")}`}
    >
      <ArrowHead id={arrowId} />
      {participants.map((p) => (
        <g key={p.id}>
          <line x1={p.x} x2={p.x} y1={46} y2={height - 8} className="stroke-border" strokeWidth={2} />
          <rect x={p.x - p.width / 2} y={10} width={p.width} height={36} rx={18} className="fill-tonal" />
          <text x={p.x} y={32.5} textAnchor="middle" className="fill-tonal-foreground font-medium">
            {p.label}
          </text>
        </g>
      ))}
      {steps.map((step, i) => {
        const y = 92 + i * STEP_HEIGHT;
        if (step.type === "section") {
          return (
            <g key={i}>
              <line x1={8} x2={width - 8} y1={y - 8} y2={y - 8} className="stroke-border" strokeDasharray="4 4" />
              <LineLabel x={width / 2} y={y - 8} text={step.text} />
            </g>
          );
        }
        const middle = (step.from.x + step.to.x) / 2;
        if (step.type === "note") {
          const noteWidth = Math.max(textWidth(step.text) + 24, Math.abs(step.from.x - step.to.x) + 24);
          return (
            <g key={i}>
              <rect x={middle - noteWidth / 2} y={y - 24} width={noteWidth} height={32} rx={8} className="fill-warning-container" />
              <text x={middle} y={y - 3.5} textAnchor="middle" className="fill-warning-container-foreground">
                {step.text}
              </text>
            </g>
          );
        }
        const isSelf = step.from === step.to;
        const x = step.from.x;
        return (
          <g key={i}>
            <path
              d={isSelf ? `M${x},${y - 12} h32 v20 h-30` : `M${x},${y} H${step.to.x}`}
              fill="none"
              className="stroke-muted-foreground"
              strokeWidth={1.5}
              strokeDasharray={step.dashed ? "4 4" : undefined}
              markerEnd={`url(#${arrowId})`}
            />
            <text x={isSelf ? x + 40 : middle} y={isSelf ? y + 2 : y - 9} textAnchor={isSelf ? "start" : "middle"} className="fill-foreground">
              {step.text}
            </text>
          </g>
        );
      })}
    </Canvas>
  );
}

/* -------------------------------- Mind map -------------------------------- */

function MindmapView({ code, scale }: ViewProps) {
  const { nodes, width, height } = useMemo(() => parseMindmap(code), [code]);
  return (
    <Canvas width={width} height={height} scale={scale} label={`Mind map: ${nodes.map((n) => n.label).join(", ")}`}>
      {nodes.map((node, i) => {
        if (!node.parent) return null;
        const x1 = node.parent.x + node.parent.width;
        const middle = (x1 + node.x) / 2;
        return (
          <path
            key={i}
            d={`M${x1},${node.parent.y} C${middle},${node.parent.y} ${middle},${node.y} ${node.x},${node.y}`}
            fill="none"
            stroke={`var(--chart-${(node.branch % 6) + 1})`}
            strokeWidth={2}
          />
        );
      })}
      {nodes.map((node, i) => (
        <g key={i}>
          <rect
            x={node.x}
            y={node.y - 16}
            width={node.width}
            height={32}
            rx={16}
            className={node.parent ? "fill-muted" : "fill-primary"}
          />
          <text
            x={node.x + node.width / 2}
            y={node.y + 4.5}
            textAnchor="middle"
            className={node.parent ? "fill-foreground" : "fill-primary-foreground font-medium"}
          >
            {node.label}
          </text>
        </g>
      ))}
    </Canvas>
  );
}
