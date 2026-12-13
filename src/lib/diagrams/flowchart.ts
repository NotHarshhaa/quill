import { cleanLabel, diagramLines, textWidth } from "./text";

type NodeShape = "rect" | "round" | "circle" | "diamond" | "database";

export interface FlowNode {
  id: string;
  label: string;
  shape: NodeShape;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FlowEdge {
  from: FlowNode;
  to: FlowNode;
  label?: string;
  style: "solid" | "dotted" | "thick";
  arrow: boolean;
  /** Goes back to an earlier step, so it is drawn around the side. */
  isBack: boolean;
}

export interface Flowchart {
  isHorizontal: boolean;
  nodes: FlowNode[];
  edges: FlowEdge[];
  width: number;
  height: number;
}

const SHAPES: [RegExp, NodeShape][] = [
  [/^\[\((.*)\)\]$/, "database"],
  [/^\(\((.*)\)\)$/, "circle"],
  [/^\(\[(.*)\]\)$/, "round"],
  [/^\{\{?(.*?)\}?\}$/, "diamond"],
  [/^\((.*)\)$/, "round"],
  [/^\[(.*)\]$/, "rect"],
];

// "-->", "---", "-.->", "==>", with a text inside as in "-- yes -->"
const ARROW =
  /\s*(?:(--|==|-\.)\s+([^|>]+?)\s+)?(-{2,}>|={2,}>|-\.+->|-{3,}|={3,}|-\.+-)\s*(?:\|([^|]*)\|\s*)?/;

const MARGIN = 16;
const LAYER_GAP = 64;
const NODE_GAP = 28;

function measure(label: string, shape: NodeShape): [number, number] {
  const width = Math.max(56, textWidth(label) + 32);
  if (shape === "circle") return [width, width];
  if (shape === "diamond") return [width * 1.35, 68];
  return [width, shape === "database" ? 52 : 42];
}

export function parseFlowchart(code: string): Flowchart {
  const [first = "", ...lines] = diagramLines(code);
  const direction = first.match(/\b(TD|TB|BT|LR|RL)\b/)?.[1] ?? "TD";
  const nodes = new Map<string, FlowNode>();
  const links: Omit<FlowEdge, "isBack">[] = [];

  const readNode = (text: string): FlowNode | null => {
    const match = text.trim().match(/^([\w.-]+?)(?::::?\w+)?\s*([[({].*)?$/);
    if (!match) return null;
    const [, id, body] = match;
    let node = nodes.get(id);
    if (!node) {
      const [width, height] = measure(id, "rect");
      node = { id, label: id, shape: "rect", x: 0, y: 0, width, height };
      nodes.set(id, node);
    }
    if (body) {
      for (const [pattern, shape] of SHAPES) {
        const inner = body.replace(/:::\w+$/, "").match(pattern)?.[1];
        if (inner === undefined) continue;
        const label = cleanLabel(inner);
        const [width, height] = measure(label, shape);
        Object.assign(node, { label, shape, width, height });
        break;
      }
    }
    return node;
  };
  const readNodes = (text: string) =>
    text.split(/\s+&\s+/).flatMap((part) => readNode(part) ?? []);

  for (const statement of lines.flatMap((line) => line.split(/;\s*/))) {
    if (!statement || /^(subgraph|end|direction|style|classDef|class|linkStyle|click)\b/.test(statement)) {
      continue;
    }
    let rest = statement;
    let from: FlowNode[] | null = null;
    let arrow: { label?: string; style: FlowEdge["style"]; arrow: boolean } | null = null;
    // One line can have several steps: A --> B --> C
    while (rest) {
      const match = rest.match(ARROW);
      const part = match ? rest.slice(0, match.index) : rest;
      const to = readNodes(part);
      if (from && arrow) {
        for (const a of from) for (const b of to) links.push({ from: a, to: b, ...arrow });
      }
      if (!match) break;
      from = to;
      const label = match[2] ?? match[4];
      arrow = {
        label: label ? cleanLabel(label) : undefined,
        style: match[3].includes(".") ? "dotted" : match[3].includes("=") ? "thick" : "solid",
        arrow: match[3].endsWith(">"),
      };
      rest = rest.slice(match.index! + match[0].length);
    }
  }

  return layOut([...nodes.values()], links, direction);
}

function layOut(
  nodes: FlowNode[],
  links: Omit<FlowEdge, "isBack">[],
  direction: string
): Flowchart {
  const isHorizontal = direction === "LR" || direction === "RL";
  if (nodes.length === 0) return { isHorizontal, nodes, edges: [], width: 0, height: 0 };

  // Arrows that lead back to a step on the way to them must not affect the order
  const state = new Map<FlowNode, "open" | "done">();
  const back = new Set<object>();
  const sorted: FlowNode[] = [];
  const visit = (node: FlowNode) => {
    state.set(node, "open");
    for (const link of links) {
      if (link.from !== node) continue;
      if (state.get(link.to) === "open") back.add(link);
      else if (!state.has(link.to)) visit(link.to);
    }
    state.set(node, "done");
    sorted.unshift(node);
  };
  for (const node of nodes) if (!state.has(node)) visit(node);

  // Every step comes after all steps that lead to it
  const layerOf = new Map(nodes.map((node) => [node, 0]));
  for (const node of sorted) {
    for (const link of links) {
      if (link.from === node && !back.has(link)) {
        layerOf.set(link.to, Math.max(layerOf.get(link.to)!, layerOf.get(node)! + 1));
      }
    }
  }
  const layers: FlowNode[][] = [];
  for (const node of nodes) (layers[layerOf.get(node)!] ??= []).push(node);

  // Put steps near the ones that lead to them, so fewer arrows cross
  const order = new Map<FlowNode, number>();
  for (const layer of layers) {
    const rank = (node: FlowNode) => {
      const parents = links.filter((link) => link.to === node && order.has(link.from));
      return parents.length
        ? parents.reduce((sum, link) => sum + order.get(link.from)!, 0) / parents.length
        : 0.5;
    };
    const ranks = new Map(layer.map((node) => [node, rank(node)]));
    layer.sort((a, b) => ranks.get(a)! - ranks.get(b)!);
    layer.forEach((node, i) => order.set(node, (i + 0.5) / layer.length));
  }

  if (direction === "BT" || direction === "RL") layers.reverse();

  const along = isHorizontal ? "width" : "height";
  const across = isHorizontal ? "height" : "width";
  const breadth = (layer: FlowNode[]) =>
    layer.reduce((sum, node) => sum + node[across], (layer.length - 1) * NODE_GAP);
  const widest = Math.max(...layers.map(breadth));

  let offset = MARGIN;
  for (const layer of layers) {
    const depth = Math.max(...layer.map((node) => node[along]));
    let position = MARGIN + (widest - breadth(layer)) / 2;
    for (const node of layer) {
      const start = offset + (depth - node[along]) / 2;
      node.x = isHorizontal ? start : position;
      node.y = isHorizontal ? position : start;
      position += node[across] + NODE_GAP;
    }
    offset += depth + LAYER_GAP;
  }

  const length = offset - LAYER_GAP + MARGIN;
  // Room at the side for arrows that go back
  const side = widest + MARGIN * 2 + (back.size > 0 ? 56 : 0);
  return {
    isHorizontal,
    nodes,
    edges: links.map((link) => ({ ...link, isBack: back.has(link) })),
    width: isHorizontal ? length : side,
    height: isHorizontal ? side : length,
  };
}
