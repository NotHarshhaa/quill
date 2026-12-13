import { Feather } from "lucide-react";

export function QuillLogo() {
  return (
    <div className="flex items-center gap-3">
      <span className="shape-cookie grid size-10 shrink-0 place-items-center bg-primary text-primary-foreground">
        <Feather className="size-5" />
      </span>
      <span className="text-xl font-medium">Quill</span>
    </div>
  );
}
