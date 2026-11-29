import type { Metadata } from "next";
import { ModulePending } from "@/components/layout/module-pending";

export const metadata: Metadata = { title: "Agenda" };

export default function Page() {
  return (
    <ModulePending
      title="Agenda"
      phase="Fase 8"
      features={[
        "Vistas diaria, semanal y mensual",
        "Primeras consultas y seguimientos",
        "Estados: pendiente, confirmada, cancelada, completada",
        "Acceso directo a la ficha del paciente",
        "Recordatorios automáticos por correo",
        "Integración preparada con WhatsApp Business",
      ]}
      requires={["Cuenta de Resend (gratuita) para el envío de correos", "WhatsApp Business API (opcional, de pago)"]}
    />
  );
}
