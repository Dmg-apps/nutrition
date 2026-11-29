import type { Metadata } from "next";
import { ModulePending } from "@/components/layout/module-pending";

export const metadata: Metadata = { title: "Facturación" };

export default function Page() {
  return (
    <ModulePending
      title="Facturación"
      phase="Fase 9"
      features={[
        "Pagos completos y parciales vinculados a consultas",
        "Efectivo, transferencia y pago online",
        "Bonos y paquetes de consultas",
        "Ingresos mensuales y pagos pendientes",
        "Historial financiero por paciente",
        "Facturas legales mediante proveedor certificado Verifactu",
      ]}
      requires={["Proveedor de facturación certificado (Verifactu)", "Stripe para pagos online", "Confirmar exención de IVA con tu gestor"]}
    />
  );
}
