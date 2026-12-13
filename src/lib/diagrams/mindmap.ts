import { cleanLabel, textWidth } from "./text";

interface MindNode {
  label: string;
  parent: MindNode | null;
  children: MindNode[];
  /** Which main branch it belongs to; it decides the colour. */
  branch: number;
  x: number;
  y: number;
  width: number;
}

export interface MindMap {
  nodes: MindNode[];
  width: number;
  height: number;
}

const MARGIN = 16;
const ROW = 44;
const COLUMN_GAP = 48;

export function parseMindmap(code: string): MindMap {
  const nodes: MindNode[] = [];
  const open: { node: MindNode; indent: number }[] = [];

  for (const line of code.split("\n")) {
    if (!line.trim() || /^\s*(mindmap\b|%%|::)/.test(line)) continue;
    const indent = line.search(/\S/);
    while (open.length > 0 && open[open.length - 1].indent >= indent) open.pop();
    // A second line without a parent still belongs to the middle
    const parent = open[open.length - 1]?.node ?? nodes[0] ?? null;
    const text = line.trim();
    const label = cleanLabel(text.match(/^[\w-]*[[({]+(.*?)[\])}]+$/)?.[1] ?? text);
    const node: MindNode = {
      label,
      parent,
      children: [],
      branch: !parent ? 0 : parent.parent ? parent.branch : parent.children.length,
      x: 0,
      y: 0,
      width: textWidth(label) + 28,
    };
    parent?.children.push(node);
    nodes.push(node);
    open.push({ node, indent });
  }
  if (nodes.length === 0) return { nodes, width: 0, height: 0 };

  // The last words of each branch get a row each; the rest is centred on its children
  let row = 0;
  let width = 0;
  const place = (node: MindNode, x: number) => {
    node.x = x;
    width = Math.max(width, x + node.width);
    const childX = x + node.width + COLUMN_GAP;
    node.children.forEach((child) => place(child, childX));
    node.y =
      node.children.length > 0
        ? (node.children[0].y + node.children[node.children.length - 1].y) / 2
        : MARGIN + ROW / 2 + ROW * row++;
  };
  place(nodes[0], MARGIN);
  return { nodes, width: width + MARGIN, height: MARGIN * 2 + row * ROW };
}
