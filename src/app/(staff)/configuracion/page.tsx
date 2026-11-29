import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/misc";
import { requireNutritionist } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ClinicForm } from "./clinic-form";
import { NameForm } from "./name-form";

export const metadata: Metadata = { title: "Configuración" };

export default async function SettingsPage() {
  const user = await requireNutritionist();
  const supabase = await createClient();
  const { data: clinic } = await supabase.from("clinics").select("*").eq("id", user.clinicId).single();

  return (
    <>
      <PageHeader title="Configuración" />
      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Datos de la consulta</CardTitle>
            <CardDescription>Se usarán en informes, PDF y facturas.</CardDescription>
          </CardHeader>
          <CardContent>{clinic && <ClinicForm clinic={clinic} />}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Tu perfil</CardTitle>
            <CardDescription>Tu nombre aparece en la app, en los correos a pacientes y en los informes.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <NameForm fullName={user.fullName} email={user.email} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Seguridad</CardTitle>
            <CardDescription>Sesión iniciada como {user.email}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button variant="outline" asChild>
              <Link href="/cuenta/contrasena">Cambiar contraseña</Link>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Integraciones</CardTitle>
            <CardDescription>Estado real de cada servicio externo.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-3 text-sm">
              <Integration name="Base de datos y autenticación (Supabase, UE)" status="Conectado" ok />
              <Integration name="IA para analíticas y dietas" status="Pendiente: requiere API de pago con región UE para pacientes reales" />
              <Integration name="Base de alimentos (USDA SR28)" status="Conectado · 177 alimentos" ok />
              <Integration name="Correo de invitaciones (Gmail SMTP)" status="Conectado" ok />
              <Integration name="Pagos online (Stripe)" status="Pendiente (fase 9)" />
              <Integration name="Facturación Verifactu" status="Pendiente (fase 9)" />
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function Integration({ name, status, ok }: { name: string; status: string; ok?: boolean }) {
  return (
    <li className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
      <span className="font-medium">{name}</span>
      <span className={ok ? "text-sage-700" : "text-ink-muted"}>{status}</span>
    </li>
  );
}
