"use client";

import { Check, CheckCheck, Trash2, X } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteAppointment, setAppointmentStatus } from "@/app/actions/agenda";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/form";
import type { ActionState } from "@/lib/validation";

function notify(r: ActionState | undefined) {
  if (!r) return;
  (r.ok ? toast.success : toast.error)(r.message ?? (r.ok ? "Hecho" : "Error"));
}

export function AppointmentStatusActions({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  const [reason, setReason] = useState("");
  const run = (s: string, r?: string) => start(async () => notify(await setAppointmentStatus(id, s, r)));

  return (
    <div className="flex flex-wrap gap-2">
      {status === "pendiente" && (
        <Button variant="outline" disabled={pending} onClick={() => run("confirmada")}>
          <Check /> Confirmar
        </Button>
      )}
      {(status === "pendiente" || status === "confirmada") && (
        <>
          <Button variant="outline" disabled={pending} onClick={() => run("completada")}>
            <CheckCheck /> Marcar como completada
          </Button>
          <ConfirmDialog
            title="Cancelar cita"
            description="La cita quedará cancelada y el hueco volverá a estar libre. Puedes indicar el motivo (opcional) en el campo de abajo antes de confirmar."
            confirmLabel="Cancelar cita"
            onConfirm={async () => notify(await setAppointmentStatus(id, "cancelada", reason))}
            trigger={
              <Button variant="outline" disabled={pending}>
                <X /> Cancelar
              </Button>
            }
          />
          <Input
            aria-label="Motivo de cancelación (opcional)"
            placeholder="Motivo de cancelación (opcional)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-56"
          />
        </>
      )}
      {(status === "cancelada" || status === "completada") && (
        <Button variant="outline" disabled={pending} onClick={() => run("pendiente")}>
          Reabrir como pendiente
        </Button>
      )}
      <ConfirmDialog
        title="Eliminar cita"
        description="La cita se borrará del calendario. Si solo no va a celebrarse, es mejor cancelarla para conservar el historial."
        confirmLabel="Eliminar"
        onConfirm={async () => notify(await deleteAppointment(id))}
        trigger={
          <Button variant="ghost" size="icon" aria-label="Eliminar cita" className="text-danger-600 hover:bg-danger-50">
            <Trash2 />
          </Button>
        }
      />
    </div>
  );
}
