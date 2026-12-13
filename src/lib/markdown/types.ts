export type InlineNode =
  | { type: "text"; value: string }
  | { type: "bold"; children: InlineNode[] }
  | { type: "italic"; children: InlineNode[] }
  | { type: "strike"; children: InlineNode[] }
  | { type: "code"; value: string }
  | { type: "link"; href: string; children: InlineNode[] }
  | { type: "wikilink"; target: string; label: string }
  | { type: "image"; alt: string; src: string }
  | { type: "math"; value: string };

export type TableAlignment = "left" | "center" | "right";

export interface TableCell {
  children: InlineNode[];
  align: TableAlignment;
}

export type CalloutVariant = "note" | "tip" | "warning" | "important" | "caution";

export interface ListItem {
  children: InlineNode[];
  /** Only set for checklist items. */
  checked?: boolean;
  /** Position among all checklist items of the note. */
  taskIndex?: number;
  nested: ListNode[];
}

export interface ListNode {
  type: "list";
  ordered: boolean;
  /** The number an ordered list starts at. */
  start: number;
  items: ListItem[];
}

export type BlockNode =
  | { type: "heading"; level: 1 | 2 | 3 | 4 | 5 | 6; id: string; children: InlineNode[] }
  | { type: "paragraph"; children: InlineNode[] }
  | { type: "blockquote"; children: BlockNode[] }
  | { type: "callout"; variant: CalloutVariant; title?: string; children: BlockNode[] }
  | { type: "table"; headers: TableCell[]; rows: TableCell[][] }
  | { type: "code_block"; language?: string; code: string }
  | ListNode
  | { type: "thematic_break" };

export type MarkdownDocument = BlockNode[];
