import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/misc";
import { requireNutritionist } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ClinicForm } from "./clinic-form";
import { NameForm } from "./name-form";
import { LogoUpload } from "./logo-upload";
import { GoogleCalendarCard } from "./google-card";
import { FlashToast } from "@/components/patients/flash-toast";
import { googleConfig } from "@/lib/google/calendar";
import { Alert } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Configuración" };

const GOOGLE_MESSAGES: Record<string, string> = {
  error: "No se pudo conectar con Google. Inténtalo de nuevo.",
  cancelado: "Conexión con Google cancelada.",
  sin_permiso: "Google no concedió acceso al calendario. Vuelve a conectar y acepta el permiso de Google Calendar.",
  no_configurado: "La integración con Google aún no está configurada en el servidor.",
};

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  const { google } = await searchParams;
  const user = await requireNutritionist();
  const supabase = await createClient();
  const { data: clinic } = await supabase.from("clinics").select("*").eq("id", user.clinicId).single();
  const { data: gconn } = await supabase.rpc("my_google_connection");
  const logoSigned = clinic?.logo_path ? (await supabase.storage.from("clinic-assets").createSignedUrl(clinic.logo_path, 600)).data?.signedUrl ?? null : null;

  return (
    <>
      <PageHeader title="Configuración" />
      {google === "conectado" && <FlashToast message="Google Calendar conectado." />}
      {google && GOOGLE_MESSAGES[google] && (
        <Alert tone="warning" className="mb-6">
          {GOOGLE_MESSAGES[google]}
        </Alert>
      )}
      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Datos de la consulta</CardTitle>
            <CardDescription>Se usarán en informes, PDF y facturas.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6">
            <LogoUpload clinicId={user.clinicId} logoUrl={logoSigned} />
            {clinic && <ClinicForm clinic={clinic} />}
          </CardContent>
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
            <CardTitle>Google Calendar y Meet</CardTitle>
            <CardDescription>En el evento solo figura «Consulta NutriLife» con el nombre e inicial del paciente; nunca datos clínicos.</CardDescription>
          </CardHeader>
          <CardContent>
            <GoogleCalendarCard ready={googleConfig().ready} connection={gconn?.[0] ?? null} />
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
              <Integration name="Base de alimentos (USDA SR28 + Ciqual de Anses)" status="Conectado · 539 alimentos" ok />
              <Integration name="Correo de invitaciones (Gmail SMTP)" status="Conectado" ok />
              <Integration name="Google Calendar y Meet" status={gconn?.[0] ? "Conectado" : googleConfig().ready ? "Disponible: conéctalo arriba" : "Pendiente de credenciales de Google"} ok={!!gconn?.[0]} />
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
