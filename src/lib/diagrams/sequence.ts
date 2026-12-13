import { cleanLabel, diagramLines, textWidth } from "./text";

interface Participant {
  id: string;
  label: string;
  x: number;
  width: number;
}

type SequenceStep =
  | { type: "message"; from: Participant; to: Participant; text: string; dashed: boolean }
  | { type: "note"; from: Participant; to: Participant; text: string }
  /** The start of a loop, choice or similar. */
  | { type: "section"; text: string };

export interface SequenceDiagram {
  participants: Participant[];
  steps: SequenceStep[];
  width: number;
}

const MARGIN = 16;
const SELF_WIDTH = 40;

export function parseSequence(code: string): SequenceDiagram {
  const participants = new Map<string, Participant>();
  const steps: SequenceStep[] = [];

  const participant = (id: string, label?: string) => {
    const name = id.trim();
    let entry = participants.get(name);
    if (!entry) {
      entry = { id: name, label: name, x: 0, width: 0 };
      participants.set(name, entry);
    }
    if (label) entry.label = cleanLabel(label);
    return entry;
  };

  for (const line of diagramLines(code).slice(1)) {
    const declared = line.match(/^(?:participant|actor)\s+(.+?)(?:\s+as\s+(.+))?$/i);
    if (declared) {
      participant(declared[1], declared[2]);
      continue;
    }
    const note = line.match(/^note\s+(?:over|right of|left of)\s+([^:,]+)(?:,([^:]+))?:\s*(.*)$/i);
    if (note) {
      const from = participant(note[1]);
      steps.push({ type: "note", from, to: note[2] ? participant(note[2]) : from, text: note[3] });
      continue;
    }
    const section = line.match(/^(loop|alt|else|opt|par|and|critical|break)\b\s*(.*)$/i);
    if (section) {
      const [, kind, text] = section;
      steps.push({ type: "section", text: text ? `${kind}: ${text}` : kind });
      continue;
    }
    const message = line.match(/^([^:]+?)\s*(--?)(?:>>|>|x|\))\s*[+-]?\s*([^:]+?)\s*:\s*(.*)$/);
    if (message) {
      steps.push({
        type: "message",
        from: participant(message[1]),
        to: participant(message[3]),
        text: message[4],
        dashed: message[2] === "--",
      });
    }
  }

  // Far enough apart for the names and for the texts between neighbours
  const list = [...participants.values()];
  let x = MARGIN;
  list.forEach((entry, i) => {
    entry.width = Math.max(72, textWidth(entry.label) + 28);
    const previous = list[i - 1];
    if (!previous) {
      entry.x = x + entry.width / 2;
    } else {
      let gap = previous.width / 2 + entry.width / 2 + 24;
      for (const step of steps) {
        if (step.type !== "message") continue;
        const width = textWidth(step.text) + 24;
        const isBetween =
          (step.from === previous && step.to === entry) ||
          (step.from === entry && step.to === previous);
        if (isBetween) gap = Math.max(gap, width);
        else if (step.from === previous && step.to === previous) {
          gap = Math.max(gap, width + SELF_WIDTH);
        }
      }
      entry.x = previous.x + gap;
    }
    x = entry.x + entry.width / 2;
  });

  const ends = steps.map((step) => {
    if (step.type === "section") return 0;
    const width = textWidth(step.text);
    if (step.from === step.to) {
      return step.from.x + (step.type === "note" ? width / 2 + 12 : width + SELF_WIDTH + 12);
    }
    return (step.from.x + step.to.x + width) / 2;
  });
  return { participants: list, steps, width: Math.max(x, ...ends) + MARGIN };
}
