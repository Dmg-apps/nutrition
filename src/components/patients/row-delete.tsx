"use client";

import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { ActionState } from "@/lib/validation";

export function RowDelete({
  action,
  title,
  description,
  label = "Eliminar",
}: {
  action: () => Promise<ActionState>;
  title: string;
  description: string;
  label?: string;
}) {
  return (
    <ConfirmDialog
      title={title}
      description={description}
      confirmLabel="Eliminar"
      onConfirm={async () => {
        const r = await action();
        if (r.ok) toast.success(r.message ?? "Eliminado");
        else toast.error(r.message ?? "No se pudo eliminar");
      }}
      trigger={
        <button type="button" className="rounded-md p-1.5 text-ink-muted hover:bg-danger-50 hover:text-danger-600" aria-label={label} title={label}>
          <Trash2 className="size-4" />
        </button>
      }
    />
  );
}
