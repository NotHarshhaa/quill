import { CalendarCheck, ClipboardList, Rocket, Sun, type LucideIcon } from "lucide-react";

export interface NoteTemplate {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  tags: string[];
  /** Built when it is used, so the dates in it are right. */
  build: () => { title: string; content: string };
}

function today(options: Intl.DateTimeFormatOptions): string {
  return new Date().toLocaleDateString(undefined, options);
}

export const NOTE_TEMPLATES: NoteTemplate[] = [
  {
    id: "meeting",
    title: "Meeting notes",
    description: "Who was there, what was decided and what happens next.",
    icon: ClipboardList,
    tags: ["meeting"],
    build: () => ({
      title: "Meeting notes",
      content: `# Meeting notes

**Date:** ${today({ day: "numeric", month: "long", year: "numeric" })}

**People:**

## Agenda

1. 

## Decisions

- 

## Next steps

- [ ] 

#meeting
`,
    }),
  },
  {
    id: "journal",
    title: "Daily journal",
    description: "Plan the morning, then look back in the evening.",
    icon: Sun,
    tags: ["journal"],
    build: () => {
      const title = `Journal, ${today({ day: "numeric", month: "long", year: "numeric" })}`;
      return {
        title,
        content: `# ${title}

## Today

- [ ] Most important:
- [ ] 

## Notes

## Looking back

- What went well:
- What I learned:

#journal
`,
      };
    },
  },
  {
    id: "project",
    title: "Project plan",
    description: "The goal, the main choices and the steps to get there.",
    icon: Rocket,
    tags: ["project"],
    build: () => ({
      title: "Project plan",
      content: `# Project plan

## Goal

## Choices

| Part | Choice | Why |
| :--- | :--- | :--- |
|  |  |  |

## Steps

- [ ] 

## Open questions

- 

#project
`,
    }),
  },
  {
    id: "weekly",
    title: "Weekly review",
    description: "What went well, what got in the way and what comes next.",
    icon: CalendarCheck,
    tags: ["review"],
    build: () => ({
      title: `Weekly review, ${today({ day: "numeric", month: "long" })}`,
      content: `# Weekly review, ${today({ day: "numeric", month: "long" })}

## Went well

- 

## Got in the way

- 

## Next week

1. 
2. 
3. 

#review
`,
    }),
  },
];
