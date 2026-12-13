"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Maximize, Minus, Network, Plus } from "lucide-react";
import { useTheme } from "next-themes";
import { IconButton } from "@/components/ui/icon-button";
import { EmptyState, Sheet } from "@/components/ui/sheet";
import { Note } from "@/lib/storage/schema";

interface Node {
  id: string;
  title: string;
  links: number;
  radius: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

const MIN_SCALE = 0.3;
const MAX_SCALE = 3;

/** The links between notes, each pair once. */
function findLinks(notes: Note[]): [string, string][] {
  const ids = new Map<string, string>();
  for (const note of notes) ids.set(note.title.trim().toLowerCase(), note.id);
  for (const note of notes) ids.set(note.id, note.id);
  const links = new Map<string, [string, string]>();
  for (const note of notes) {
    for (const [, target] of note.content.matchAll(/\[\[([^\]|]+)/g)) {
      const other = ids.get(target.trim().toLowerCase());
      if (!other || other === note.id) continue;
      const pair = [note.id, other].sort() as [string, string];
      links.set(pair.join(" "), pair);
    }
  }
  return Array.from(links.values());
}

/** One step of the layout: notes push each other away, links pull them together. */
function settle(nodes: Node[], links: [Node, Node][], strength: number, held: Node | null) {
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i];
      const b = nodes[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const square = dx * dx + dy * dy + 100;
      const push = (2400 / square / Math.sqrt(square)) * strength;
      a.vx -= dx * push;
      a.vy -= dy * push;
      b.vx += dx * push;
      b.vy += dy * push;
    }
  }
  for (const [a, b] of links) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const distance = Math.hypot(dx, dy) || 1;
    const pull = ((distance - 120) / distance) * 0.04 * strength;
    a.vx += dx * pull;
    a.vy += dy * pull;
    b.vx -= dx * pull;
    b.vy -= dy * pull;
  }
  for (const node of nodes) {
    if (node === held) continue;
    node.vx = (node.vx - node.x * 0.012 * strength) * 0.85;
    node.vy = (node.vy - node.y * 0.012 * strength) * 0.85;
    node.x += node.vx;
    node.y += node.vy;
  }
}

export function GraphSheet({
  open,
  onOpenChange,
  ...props
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  notes: Note[];
  activeNoteId: string;
  onOpenNote: (id: string) => void;
}) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="How your notes connect"
      description="Choose a note to open it. Link notes by writing a title in [[double brackets]]."
      desktop="dialog"
      size="xl"
      bodyClassName="flex h-[70dvh] flex-col overflow-hidden"
    >
      {props.notes.length === 0 ? (
        <EmptyState icon={Network} title="No notes yet" />
      ) : (
        <Graph {...props} />
      )}
    </Sheet>
  );
}

function Graph({
  notes,
  activeNoteId,
  onOpenNote,
}: {
  notes: Note[];
  activeNoteId: string;
  onOpenNote: (id: string) => void;
}) {
  const { resolvedTheme } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef({ x: 0, y: 0, scale: 1 });
  const hoveredRef = useRef<Node | null>(null);
  const heldRef = useRef<Node | null>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const movedRef = useRef(false);
  /** Draws again, and lets the layout settle again when `warm` is set. */
  const wakeRef = useRef<(warm?: boolean) => void>(() => undefined);
  const [query, setQuery] = useState("");

  const { nodes, links } = useMemo(() => {
    const pairs = findLinks(notes);
    const nodes = notes.map((note, i): Node => {
      const count = pairs.filter((pair) => pair.includes(note.id)).length;
      // An even spiral, so the same notes always end up in the same places
      const angle = i * 2.4;
      const distance = 40 * Math.sqrt(i + 1);
      return {
        id: note.id,
        title: note.title || "Untitled",
        links: count,
        radius: Math.min(20, 8 + count * 2),
        x: Math.cos(angle) * distance,
        y: Math.sin(angle) * distance,
        vx: 0,
        vy: 0,
      };
    });
    const byId = new Map(nodes.map((node) => [node.id, node]));
    return { nodes, links: pairs.map(([a, b]) => [byId.get(a)!, byId.get(b)!] as [Node, Node]) };
  }, [notes]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const style = getComputedStyle(canvas);
    const color = (name: string) => style.getPropertyValue(`--${name}`);
    const colors = {
      node: color("input"),
      match: color("chart-2"),
      active: color("primary"),
      link: color("border"),
      text: color("foreground"),
      surface: color("card"),
    };
    const search = query.trim().toLowerCase();

    let warmth = 1;
    let frame = 0;

    const draw = () => {
      const ratio = window.devicePixelRatio || 1;
      const { clientWidth: width, clientHeight: height } = canvas;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      const view = viewRef.current;
      const size = ratio * view.scale;
      context.setTransform(
        size,
        0,
        0,
        size,
        (width / 2 + view.x) * ratio,
        (height / 2 + view.y) * ratio
      );
      const hovered = hoveredRef.current;

      for (const [a, b] of links) {
        const isNear = [a, b].some((node) => node === hovered || node.id === activeNoteId);
        context.beginPath();
        context.moveTo(a.x, a.y);
        context.lineTo(b.x, b.y);
        context.strokeStyle = isNear ? colors.active : colors.link;
        context.lineWidth = 2;
        context.stroke();
      }
      context.textAlign = "center";
      for (const node of nodes) {
        const isMatch = !!search && node.title.toLowerCase().includes(search);
        const isStrong = node === hovered || node.id === activeNoteId || isMatch;
        context.globalAlpha = search && !isMatch ? 0.35 : 1;
        context.beginPath();
        context.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
        context.fillStyle = isMatch ? colors.match : node.id === activeNoteId ? colors.active : colors.node;
        context.fill();
        context.strokeStyle = colors.surface;
        context.lineWidth = 2;
        context.stroke();
        const title = node.title.length > 28 && node !== hovered ? `${node.title.slice(0, 27)}…` : node.title;
        context.font = `${isStrong ? 600 : 400} 13px ${style.fontFamily}`;
        context.fillStyle = colors.text;
        context.fillText(title, node.x, node.y + node.radius + 17);
      }
      context.globalAlpha = 1;
    };

    const step = () => {
      frame = 0;
      if (warmth > 0.02) {
        settle(nodes, links, warmth, heldRef.current);
        warmth *= 0.98;
      }
      draw();
      if (warmth > 0.02) wake();
    };
    const wake = (warm = false) => {
      if (warm) warmth = Math.max(warmth, 0.4);
      if (!frame) frame = requestAnimationFrame(step);
    };

    // Start from a layout that is already mostly in place
    if (nodes.every((node) => node.vx === 0 && node.vy === 0)) {
      const rounds = nodes.length > 300 ? 30 : 150;
      for (let i = 0; i < rounds; i++) settle(nodes, links, 1, null);
      warmth = 0.2;
    } else {
      warmth = 0;
    }

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const view = viewRef.current;
      const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, view.scale * Math.exp(-e.deltaY / 500)));
      const box = canvas.getBoundingClientRect();
      const x = e.clientX - box.left - box.width / 2;
      const y = e.clientY - box.top - box.height / 2;
      // Zoom around the pointer
      view.x = x - ((x - view.x) * scale) / view.scale;
      view.y = y - ((y - view.y) * scale) / view.scale;
      view.scale = scale;
      wake();
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    const observer = new ResizeObserver(() => wake());
    observer.observe(canvas);
    wakeRef.current = wake;
    wake();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("wheel", onWheel);
    };
  }, [nodes, links, activeNoteId, query, resolvedTheme]);

  const toWorld = useCallback((clientX: number, clientY: number) => {
    const box = canvasRef.current!.getBoundingClientRect();
    const { x, y, scale } = viewRef.current;
    return {
      x: (clientX - box.left - box.width / 2 - x) / scale,
      y: (clientY - box.top - box.height / 2 - y) / scale,
    };
  }, []);

  const findNode = (clientX: number, clientY: number, reach: number) => {
    const { x, y } = toWorld(clientX, clientY);
    return (
      nodes.find((node) => Math.hypot(node.x - x, node.y - y) <= node.radius + reach / viewRef.current.scale) ??
      null
    );
  };

  const zoom = (factor: number) => {
    const view = viewRef.current;
    const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, view.scale * factor));
    view.x *= scale / view.scale;
    view.y *= scale / view.scale;
    view.scale = scale;
    wakeRef.current();
  };

  return (
    <>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Find a note"
        aria-label="Find a note"
        className="field mb-3 shrink-0"
      />
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl bg-card">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`${nodes.length} notes with ${links.length} links between them`}
          className="size-full cursor-grab touch-none active:cursor-grabbing"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (pointersRef.current.size === 1) {
              movedRef.current = false;
              heldRef.current = findNode(e.clientX, e.clientY, e.pointerType === "mouse" ? 4 : 14);
            } else {
              movedRef.current = true;
              heldRef.current = null;
            }
          }}
          onPointerMove={(e) => {
            const pointers = pointersRef.current;
            const last = pointers.get(e.pointerId);
            if (!last) {
              const node = findNode(e.clientX, e.clientY, 4);
              e.currentTarget.style.cursor = node ? "pointer" : "";
              if (node !== hoveredRef.current) {
                hoveredRef.current = node;
                wakeRef.current();
              }
              return;
            }
            const dx = e.clientX - last.x;
            const dy = e.clientY - last.y;
            if (!movedRef.current && Math.hypot(dx, dy) < 5) return;
            movedRef.current = true;
            const other = Array.from(pointers).find(([id]) => id !== e.pointerId)?.[1];
            pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (other) {
              const before = Math.hypot(last.x - other.x, last.y - other.y);
              const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
              if (before > 0) zoom(after / before);
            } else if (heldRef.current) {
              Object.assign(heldRef.current, toWorld(e.clientX, e.clientY), { vx: 0, vy: 0 });
              wakeRef.current(true);
            } else {
              viewRef.current.x += dx;
              viewRef.current.y += dy;
              wakeRef.current();
            }
          }}
          onPointerUp={(e) => {
            const node = heldRef.current;
            pointersRef.current.delete(e.pointerId);
            heldRef.current = null;
            if (node && !movedRef.current) onOpenNote(node.id);
          }}
          onPointerCancel={(e) => {
            pointersRef.current.delete(e.pointerId);
            heldRef.current = null;
          }}
        />
        <div className="absolute right-3 bottom-3 flex rounded-full bg-muted">
          <IconButton icon={Minus} label="Zoom out" side="top" onClick={() => zoom(0.8)} />
          <IconButton icon={Plus} label="Zoom in" side="top" onClick={() => zoom(1.25)} />
          <IconButton
            icon={Maximize}
            label="Back to the middle"
            side="top"
            onClick={() => {
              viewRef.current = { x: 0, y: 0, scale: 1 };
              wakeRef.current();
            }}
          />
        </div>
      </div>
    </>
  );
}
