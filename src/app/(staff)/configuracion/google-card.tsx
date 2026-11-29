"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { disconnectGoogle, setGoogleInvitePatients } from "@/app/actions/google";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Switch } from "@/components/ui/switch";
import { formatDate } from "@/lib/utils";

export function GoogleCalendarCard({
  ready,
  connection,
}: {
  ready: boolean;
  connection: { google_email: string | null; invite_patients: boolean; connected_at: string } | null;
}) {
  const [invite, setInvite] = useState(connection?.invite_patients ?? true);
  const [pending, start] = useTransition();
  if (!ready) {
    return (
      <p className="text-[13px] text-ink-muted">
        Pendiente de configurar en el servidor: faltan <code className="rounded bg-sand-100 px-1">GOOGLE_CLIENT_ID</code>,{" "}
        <code className="rounded bg-sand-100 px-1">GOOGLE_CLIENT_SECRET</code> o <code className="rounded bg-sand-100 px-1">GOOGLE_TOKEN_KEY</code>.
      </p>
    );
  }
  if (!connection) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-ink-soft">Conecta tu cuenta para que las citas aparezcan en tu Google Calendar y las online tengan enlace de Meet automático.</p>
        <Button asChild>
          <a href="/api/google/connect">Conectar Google Calendar</a>
        </Button>
      </div>
    );
  }
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-ink-soft">
          Conectado como <strong className="text-ink">{connection.google_email ?? "cuenta de Google"}</strong> desde el {formatDate(connection.connected_at)}.
        </p>
        <ConfirmDialog
          title="Desconectar Google Calendar"
          description="Las citas dejarán de sincronizarse. Los eventos ya creados permanecerán en tu calendario."
          confirmLabel="Desconectar"
          onConfirm={async () => {
            const r = await disconnectGoogle();
            (r.ok ? toast.success : toast.error)(r.message);
          }}
          trigger={<Button variant="outline">Desconectar</Button>}
        />
      </div>
      <div className="flex items-start gap-3">
        <Switch
          id="g_invite"
          checked={invite}
          onCheckedChange={(v) => {
            setInvite(v);
            start(async () => {
              const r = await setGoogleInvitePatients(v);
              (r.ok ? toast.success : toast.error)(r.message);
            });
          }}
        />
        <label htmlFor="g_invite" className="text-[13px] leading-snug text-ink-soft">
          Enviar la invitación de Google Calendar al paciente
          <span className="block text-[11px] text-ink-faint">Solo a pacientes con consentimiento de comunicaciones. {pending ? "Guardando…" : ""}</span>
        </label>
      </div>
    </div>
  );
}
