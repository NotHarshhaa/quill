"use client";

import { ListRow, Sheet } from "@/components/ui/sheet";

import { NOTE_TEMPLATES } from "@/lib/templates/noteTemplates";

type NoteTemplate = (typeof NOTE_TEMPLATES)[number];

export function TemplatesSheet({
  open,
  onOpenChange,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (template: NoteTemplate) => void;
}) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Templates"
      description="Start a new note with its parts already in place."
      desktop="dialog"
    >
      <div className="group-list">
        {NOTE_TEMPLATES.map((template) => (
          <ListRow
            key={template.id}
            icon={template.icon}
            label={template.title}
            description={template.description}
            onClick={() => onSelect(template)}
          />
        ))}
      </div>
    </Sheet>
  );
}
