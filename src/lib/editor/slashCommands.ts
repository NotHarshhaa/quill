import {
  AlertTriangle,
  BarChart3,
  Brackets,
  Brain,
  Calendar,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Info,
  Lightbulb,
  Link2,
  List,
  ListOrdered,
  ListTodo,
  Minus,
  Network,
  Quote,
  Sigma,
  SquareCode,
  Strikethrough,
  Table,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { insertAround, TextState, toggleLinePrefix, toggleMark } from "./edits";

export interface InsertCommand {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  /** Extra words that find this command. */
  keywords?: string;
  /** Missing for the image, which asks for a file first. */
  edit?: (state: TextState) => TextState;
}

const line = (prefix: string) => (state: TextState) => toggleLinePrefix(state, prefix);

/** Insert text at the end of the selection, with the caret after it. */
function insertAfter(state: TextState, text: string): TextState {
  const result = insertAround({ ...state, start: state.end }, text);
  return { ...result, start: result.end };
}

/** A block with empty lines around it. */
const block = (markdown: string) => (state: TextState) => {
  const before = state.text.slice(0, state.end);
  const gap = !before || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
  return insertAfter(state, `${gap}${markdown}\n\n`);
};

/** A link around the selection, with the address selected next. */
export function insertLink(state: TextState): TextState {
  const label = state.text.slice(state.start, state.end) || "link";
  const result = insertAround(state, "[", "](https://)", "link");
  const address = state.start + label.length + 3;
  return { ...result, start: address, end: address + "https://".length };
}

export const INSERT_COMMANDS: InsertCommand[] = [
  { id: "h1", title: "Heading 1", description: "Large title", icon: Heading1, edit: line("# ") },
  { id: "h2", title: "Heading 2", description: "Section title", icon: Heading2, edit: line("## ") },
  { id: "h3", title: "Heading 3", description: "Small title", icon: Heading3, edit: line("### ") },
  {
    id: "todo",
    title: "Checklist",
    description: "Tasks to tick off",
    icon: ListTodo,
    keywords: "task checkbox",
    edit: line("- [ ] "),
  },
  { id: "bullet", title: "Bullet list", description: "Simple list", icon: List, edit: line("- ") },
  {
    id: "ordered",
    title: "Numbered list",
    description: "Steps in order",
    icon: ListOrdered,
    edit: line("1. "),
  },
  { id: "quote", title: "Quote", description: "Quoted text", icon: Quote, edit: line("> ") },
  {
    id: "table",
    title: "Table",
    description: "Rows and columns",
    icon: Table,
    edit: block("| Column 1 | Column 2 |\n| --- | --- |\n| Cell | Cell |\n| Cell | Cell |"),
  },
  {
    id: "image",
    title: "Image",
    description: "Picture from this device",
    icon: ImageIcon,
    keywords: "photo picture",
  },
  {
    id: "code",
    title: "Code block",
    description: "Code with colours",
    icon: SquareCode,
    edit: block("```js\n\n```"),
  },
  {
    id: "note",
    title: "Note box",
    description: "Something to remember",
    icon: Info,
    keywords: "callout",
    edit: block("> [!NOTE]\n> Good to know."),
  },
  {
    id: "tip",
    title: "Tip box",
    description: "Helpful advice",
    icon: Lightbulb,
    keywords: "callout",
    edit: block("> [!TIP]\n> Try this."),
  },
  {
    id: "warning",
    title: "Warning box",
    description: "Something to watch out for",
    icon: AlertTriangle,
    keywords: "callout",
    edit: block("> [!WARNING]\n> Be careful here."),
  },
  {
    id: "flowchart",
    title: "Flowchart",
    description: "Steps and decisions",
    icon: Workflow,
    keywords: "mermaid diagram",
    edit: block(
      "```mermaid\ngraph TD\n  Start[Idea] --> Draft(Write)\n  Draft --> Check{Ready?}\n  Check -->|Yes| Done[(Publish)]\n  Check -->|No| Draft\n```"
    ),
  },
  {
    id: "sequence",
    title: "Sequence diagram",
    description: "Who sends what to whom",
    icon: Network,
    keywords: "mermaid",
    edit: block(
      "```mermaid\nsequenceDiagram\n  User->>App: Open page\n  App->>Server: Ask for data\n  Server-->>App: Send data\n  App-->>User: Show page\n```"
    ),
  },
  {
    id: "mindmap",
    title: "Mind map",
    description: "Ideas around a topic",
    icon: Brain,
    keywords: "mermaid diagram",
    edit: block(
      "```mermaid\nmindmap\n  root((Topic))\n    First idea\n      Detail\n    Second idea\n      Detail\n```"
    ),
  },
  {
    id: "chart",
    title: "Chart",
    description: "Bars, a line or a ring",
    icon: BarChart3,
    keywords: "graph data bar line donut",
    edit: block(
      "```chart\ntype: bar\ntitle: Words per day\nlabels: Mon, Tue, Wed, Thu, Fri\ndata: 320, 450, 280, 610, 520\nunit: words\n```"
    ),
  },
  {
    id: "math",
    title: "Formula",
    description: "Maths in LaTeX",
    icon: Sigma,
    keywords: "math latex equation",
    edit: block("```math\nE = mc^2\n```"),
  },
  {
    id: "divider",
    title: "Divider",
    description: "Line across the page",
    icon: Minus,
    edit: block("---"),
  },
  {
    id: "wiki-link",
    title: "Link to a note",
    description: "Opens another note",
    icon: Brackets,
    keywords: "wiki",
    edit: (state) => insertAround(state, "[[", "]]", "Note title"),
  },
  {
    id: "link",
    title: "Web link",
    description: "Opens a website",
    icon: Link2,
    keywords: "url",
    edit: insertLink,
  },
  {
    id: "strikethrough",
    title: "Strikethrough",
    description: "Crossed-out text",
    icon: Strikethrough,
    edit: (state) => toggleMark(state, "~~", "text"),
  },
  {
    id: "inline-code",
    title: "Inline code",
    description: "Code inside a sentence",
    icon: Code,
    edit: (state) => toggleMark(state, "`", "code"),
  },
  {
    id: "date",
    title: "Today's date",
    description: "Adds the date as text",
    icon: Calendar,
    edit: (state) =>
      insertAfter(state, `${new Date().toLocaleDateString(undefined, { dateStyle: "medium" })} `),
  },
];

export function filterInsertCommands(query: string): InsertCommand[] {
  const text = query.toLowerCase();
  const score = ({ id, title, keywords = "" }: InsertCommand) => {
    const name = title.toLowerCase();
    if (id.startsWith(text) || name.startsWith(text)) return 2;
    return `${name.replace(/\s/g, "")} ${name} ${keywords}`.includes(text) ? 1 : 0;
  };
  return INSERT_COMMANDS.filter((command) => score(command) > 0).sort(
    (a, b) => score(b) - score(a)
  );
}
