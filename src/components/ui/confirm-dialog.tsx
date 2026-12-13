"use client";

import { AlertDialog } from "radix-ui";
import { Button } from "@/components/ui/button";
import { useOverlayLayer } from "@/lib/ui/overlayStack";

export interface ConfirmRequest {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
}

/** Asks before something that cannot be undone. */
export function ConfirmDialog({
  request,
  onClose,
}: {
  request: ConfirmRequest | null;
  onClose: () => void;
}) {
  useOverlayLayer(!!request, onClose);

  return (
    <AlertDialog.Root open={!!request} onOpenChange={(open) => !open && onClose()}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-60 bg-black/40 animate-in fade-in-0" />
        <AlertDialog.Content className="fixed top-1/2 left-1/2 z-60 w-[calc(100%-2rem)] max-w-sm -translate-1/2 rounded-2xl bg-popover p-6 outline-none animate-in fade-in-0 zoom-in-95">
          <AlertDialog.Title className="text-xl font-medium">{request?.title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-sm text-muted-foreground">
            {request?.description}
          </AlertDialog.Description>
          <div className="mt-6 flex justify-end gap-2">
            <AlertDialog.Cancel asChild>
              <Button variant="text">Cancel</Button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <Button variant="danger" onClick={() => request?.onConfirm()}>
                {request?.confirmLabel}
              </Button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
