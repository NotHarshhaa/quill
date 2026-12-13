"use client";

import { ListRow, Sheet } from "@/components/ui/sheet";
import { ACTION_GROUPS, AppAction } from "@/lib/actions";

/** The More menu on phones. */
export function MoreSheet({
  open,
  onOpenChange,
  actions,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actions: AppAction[];
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="More">
      {ACTION_GROUPS.map((group) => {
        const items = actions.filter((action) => action.group === group);
        if (items.length === 0) return null;
        return (
          <section key={group} className="mb-4">
            <h3 className="mb-2 px-1 text-sm font-medium text-muted-foreground">{group}</h3>
            <div className="group-list">
              {items.map(({ id, icon, label, active, danger, disabled, run }) => (
                <ListRow
                  key={id}
                  icon={icon}
                  label={label}
                  active={active}
                  hint={active ? "On" : undefined}
                  danger={danger}
                  disabled={disabled}
                  onClick={() => {
                    // What it opens takes the place of this sheet
                    onOpenChange(false);
                    run();
                  }}
                />
              ))}
            </div>
          </section>
        );
      })}
    </Sheet>
  );
}
