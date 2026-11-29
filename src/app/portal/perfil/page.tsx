import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requirePatient } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";
import { CommunicationsToggle, ContactForm, PreferencesForm } from "./profile-forms";

export const metadata: Metadata = { title: "Mi perfil" };

export default async function PortalProfilePage() {
  const user = await requirePatient();
  const supabase = await createClient();
  const { data: me } = await supabase.from("patients").select("id, email, phone").maybeSingle();
  const [{ data: prefs }, { data: consents }] = await Promise.all([
    supabase.from("patient_preferences").select("allergies, intolerances, allergies_other, likes, dislikes, notes, updated_at, reviewed_at").maybeSingle(),
    supabase.from("consents").select("consent_type, granted, recorded_at").order("recorded_at", { ascending: false }),
  ]);
  const latestComms = consents?.find((c) => c.consent_type === "comunicaciones");

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-xl font-semibold tracking-[-0.015em]">Mi perfil</h1>
        <p className="mt-1 text-[13px] text-ink-muted">Tus datos, tus preferencias alimentarias y tus permisos.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Datos de contacto</CardTitle>
        </CardHeader>
        <CardContent>
          <ContactForm fullName={user.fullName} email={me?.email ?? user.email} phone={me?.phone ?? null} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Mis alergias y gustos</CardTitle>
          <CardDescription>
            Ayudan a que tus menús se ajusten a ti. Tu nutricionista los revisará.
            {prefs?.updated_at && ` Última actualización: ${formatDate(prefs.updated_at)}.`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PreferencesForm initial={prefs ?? null} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Comunicaciones y privacidad</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <CommunicationsToggle granted={latestComms?.granted === true} />
          <p className="text-[11px] leading-relaxed text-ink-faint">
            Tus datos de salud los trata tu nutricionista como responsable, alojados en la Unión Europea. Para ejercer tus derechos de acceso,
            rectificación o supresión, contacta con tu nutricionista.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
