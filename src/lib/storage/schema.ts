export interface NoteRevision {
  id: string;
  content: string;
  /** When this version was replaced by a newer one. */
  savedAt: number;
  wordCount: number;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  createdAt: number;
  updatedAt: number;
  isPinned?: boolean;
  tags?: string[];
  isDeleted?: boolean;
  deletedAt?: number;
  revisions?: NoteRevision[];
}

export const STORAGE_KEY = "quill_notes_data_v1";
export const ACTIVE_NOTE_KEY = "quill_active_note_id_v1";

const now = Date.now();
const HOUR = 60 * 60 * 1000;

/** The notes a new user starts with. */
export const INITIAL_NOTES: Note[] = [
  {
    id: "welcome-note",
    title: "Welcome to Quill",
    content: `# Welcome to Quill

Write in Markdown on one side and see the result on the other. Your notes stay in this browser; nothing is sent to a server.

> [!NOTE] Where your notes live
> Notes, images and older versions are all stored on this device. Make a backup now and then, from **Settings** in the library.

## Try it out

- [x] Open a note
- [ ] Tick this box in the preview
- [ ] Type \`/\` on an empty line to insert headings, tables and more
- [ ] Press **Ctrl+K** to search notes and run any command
- [ ] Press **Ctrl+F** to find and replace
- [ ] Press **Ctrl+Shift+F** to write without distractions

## Link your notes

Put a title in double brackets to link to it: [[Market Checklist]] or [[Ideas & Projects]]. If the note does not exist yet, clicking the link creates it. The knowledge graph shows how everything connects.

## Diagrams, charts and formulas

\`\`\`mermaid
graph TD
  Idea[An idea] --> Draft(Write it down)
  Draft --> Review{Ready?}
  Review -->|Not yet| Draft
  Review -->|Yes| Done[Share it]
\`\`\`

\`\`\`chart
type: bar
title: Words written this week
labels: Mon, Tue, Wed, Thu, Fri, Sat, Sun
data: 450, 620, 540, 850, 700, 920, 1100
unit: words
\`\`\`

\`\`\`math
x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}
\`\`\`

Formulas also work inside a sentence, like $E = mc^2$.

## Good to know

| To do this | Use |
| :--- | :--- |
| Add an image | Paste it, or drop it on the editor |
| Filter notes | Write a tag anywhere, like #guide |
| Go back to an older version | More, then Version history |
| Block out noise | More, then Ambient sounds |

> [!TIP] Every action in one place
> Press **Ctrl+K** and start typing. You do not have to remember where anything is.`,
    createdAt: now - 72 * HOUR,
    updatedAt: now - 72 * HOUR,
    isPinned: true,
    tags: ["guide"],
  },
  {
    id: "groceries-note",
    title: "Market Checklist",
    content: `# Market Checklist

For Sunday brunch:

- [x] Sourdough loaf
- [x] Salted butter
- [ ] Sea salt flakes
- [ ] Earl Grey tea
- [ ] Clover honey

#groceries #recipes`,
    createdAt: now - 48 * HOUR,
    updatedAt: now - 48 * HOUR,
    tags: ["groceries", "recipes"],
  },
  {
    id: "ideas-note",
    title: "Ideas & Projects",
    content: `# Someday ideas

## Big

A reading lamp that gently dims as your tea cools.

## Small

A notebook with **no** last page.

#ideas #creative`,
    createdAt: now - 4 * HOUR,
    updatedAt: now - HOUR,
    tags: ["ideas", "creative"],
  },
];
