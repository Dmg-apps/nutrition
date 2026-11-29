"use client";

import { Archive, ArchiveRestore, Mail, MoreHorizontal, Pencil, Trash2, UserX } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";
import { toast } from "sonner";
import { DropdownMenu } from "radix-ui";
import { deletePatient, invitePatient, revokePortalAccess, setPatientArchived } from "@/app/actions/patients";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { ActionState } from "@/lib/validation";

function notify(r: ActionState | undefined) {
  if (!r) return;
  if (r.ok) toast.success(r.message ?? "Hecho");
  else toast.error(r.message ?? "Ha ocurrido un error");
}

export function PatientActions({
  patientId,
  archived,
  hasPortal,
  hasEmail,
  fullName,
}: {
  patientId: string;
  archived: boolean;
  hasPortal: boolean;
  hasEmail: boolean;
  fullName: string;
}) {
  const [pending, start] = useTransition();
  const itemCls =
    "flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm outline-none data-[highlighted]:bg-sand-100";

  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" asChild>
        <Link href={`/pacientes/${patientId}/editar`}>
          <Pencil /> Editar ficha
        </Link>
      </Button>
      {!hasPortal && (
        <ConfirmDialog
          tone="primary"
          title="Invitar al portal del paciente"
          description={
            hasEmail
              ? `${fullName} recibirá un correo para crear su contraseña. Podrá ver su evolución y registrar mediciones, pero nunca tus notas internas.`
              : "Añade primero un correo electrónico en la ficha."
          }
          confirmLabel="Enviar invitación"
          onConfirm={async () => notify(await invitePatient(patientId))}
          trigger={
            <Button variant="secondary" disabled={pending}>
              <Mail /> Invitar al portal
            </Button>
          }
        />
      )}
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Button variant="ghost" size="icon" aria-label="Más acciones">
            <MoreHorizontal />
          </Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="end" sideOffset={6} className="z-50 min-w-52 rounded-xl border border-sand-200 bg-white p-1 shadow-lg">
            <DropdownMenu.Item className={itemCls} onSelect={() => start(async () => notify(await setPatientArchived(patientId, !archived)))}>
              {archived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
              {archived ? "Restaurar paciente" : "Archivar paciente"}
            </DropdownMenu.Item>
            {hasPortal && (
              <DropdownMenu.Item className={itemCls} onSelect={() => start(async () => notify(await revokePortalAccess(patientId)))}>
                <UserX className="size-4" /> Retirar acceso al portal
              </DropdownMenu.Item>
            )}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <ConfirmDialog
        title="Eliminar definitivamente"
        description={`Se borrarán la ficha de ${fullName}, sus mediciones, notas y consentimientos, y su acceso al portal. Esta acción no se puede deshacer. Úsala solo para ejercer el derecho de supresión; si solo quieres ocultarlo, archívalo.`}
        confirmLabel="Eliminar para siempre"
        onConfirm={async () => notify(await deletePatient(patientId))}
        trigger={
          <Button variant="ghost" size="icon" aria-label="Eliminar paciente" className="text-danger-600 hover:bg-danger-50">
            <Trash2 />
          </Button>
        }
      />
    </div>
  );
}
