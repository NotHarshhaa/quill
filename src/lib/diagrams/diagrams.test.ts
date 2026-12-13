import { describe, expect, it } from "vitest";
import { parseFlowchart } from "./flowchart";
import { parseMindmap } from "./mindmap";
import { parsePie } from "./pie";
import { parseSequence } from "./sequence";

describe("flowchart", () => {
  it("reads chains, labels and shapes", () => {
    const chart = parseFlowchart(
      'graph LR\n  A[Idea] --> B{Ready?} -->|Yes| C[(Store)]\n  B -- no --> A\n  B -.-> D((End))\n  C ==> D & E("Last one")'
    );
    expect(chart.nodes.map((n) => [n.id, n.label, n.shape])).toEqual([
      ["A", "Idea", "rect"],
      ["B", "Ready?", "diamond"],
      ["C", "Store", "database"],
      ["D", "End", "circle"],
      ["E", "Last one", "round"],
    ]);
    expect(chart.edges.map((e) => [e.from.id, e.to.id, e.label, e.style, e.isBack])).toEqual([
      ["A", "B", undefined, "solid", false],
      ["B", "C", "Yes", "solid", false],
      ["B", "A", "no", "solid", true],
      ["B", "D", undefined, "dotted", false],
      ["C", "D", undefined, "thick", false],
      ["C", "E", undefined, "thick", false],
    ]);
    expect(chart.isHorizontal).toBe(true);
  });

  it("puts every step after the ones that lead to it", () => {
    const { nodes } = parseFlowchart("graph TD\nA --> C\nA --> B\nB --> C");
    const y = (id: string) => nodes.find((n) => n.id === id)!.y;
    expect(y("A")).toBeLessThan(y("B"));
    expect(y("B")).toBeLessThan(y("C"));
  });
});

it("reads a sequence diagram", () => {
  const { participants, steps } = parseSequence(
    "sequenceDiagram\n  actor U as User\n  U->>+App: Open\n  loop Every minute\n  App-->>U: Page\n  end\n  Note over U,App: Done"
  );
  expect(participants.map((p) => p.label)).toEqual(["User", "App"]);
  expect(steps.map((s) => [s.type, s.text])).toEqual([
    ["message", "Open"],
    ["section", "loop: Every minute"],
    ["message", "Page"],
    ["note", "Done"],
  ]);
});

it("keeps every level of a mind map", () => {
  const { nodes } = parseMindmap("mindmap\n  root((Topic))\n    One\n      Detail\n    Two");
  expect(nodes.map((n) => [n.label, n.parent?.label, n.branch])).toEqual([
    ["Topic", undefined, 0],
    ["One", "Topic", 0],
    ["Detail", "One", 0],
    ["Two", "Topic", 1],
  ]);
});

it("reads a pie chart", () => {
  expect(parsePie('pie title Pets\n  "Dogs" : 3\n  Cats : 1.5')).toEqual({
    title: "Pets",
    slices: [
      { label: "Dogs", value: 3 },
      { label: "Cats", value: 1.5 },
    ],
  });
});
