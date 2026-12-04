"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { respondToAppointment } from "@/app/actions/portal";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form";

/** Botones del paciente para confirmar la cita o avisar de que no puede ir. */
export function AppointmentResponse({ id, response }: { id: string; response: string | null }) {
  const [pending, start] = useTransition();
  const [declining, setDeclining] = useState(false);
  const [message, setMessage] = useState("");

  const send = (r: "confirmada" | "no_puede") =>
    start(async () => {
      const res = await respondToAppointment(id, r, r === "no_puede" ? message : undefined);
      (res.ok ? toast.success : toast.error)(res.message);
      if (res.ok) setDeclining(false);
    });

  if (response === "no_puede") {
    return <p className="text-xs text-warning-700">Has avisado de que no puedes asistir. Tu nutricionista te propondrá otra fecha.</p>;
  }
  if (declining) {
    return (
      <div className="grid w-full gap-2">
        <Textarea
          aria-label="Mensaje para tu nutricionista"
          placeholder="Opcional: cuándo te vendría bien (p. ej. «mejor por la tarde»)"
          value={message}
          maxLength={500}
          onChange={(e) => setMessage(e.target.value)}
          className="min-h-16"
        />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={pending} onClick={() => setDeclining(false)}>
            Volver
          </Button>
          <Button size="sm" disabled={pending} onClick={() => send("no_puede")}>
            {pending ? "Enviando…" : "Avisar a mi nutricionista"}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" disabled={pending} onClick={() => send("confirmada")}>
        Confirmar asistencia
      </Button>
      <Button size="sm" variant="outline" disabled={pending} onClick={() => setDeclining(true)}>
        No puedo asistir
      </Button>
    </div>
  );
}
