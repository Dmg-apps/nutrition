import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requirePatient } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { ALLERGEN_OPTIONS, DIET_OPTIONS, INTOLERANCE_OPTIONS, labelOf } from "@/lib/patients/constants";
import { ConsentsPanel, ContactForm, MyDiet } from "./profile-forms";
import { CONSENT_TYPES } from "@/lib/patients/constants";
import { parseFixedMealRequests, parseFixedMeals, sortBySlot } from "@/lib/diet/fixed-meals";
import { MEAL_LABEL } from "@/lib/nutrition/schedule";

export const metadata: Metadata = { title: "Mi perfil" };

export default async function PortalProfilePage() {
  const user = await requirePatient();
  const supabase = await createClient();
  const { data: me } = await supabase
    .from("patients")
    .select("id, email, phone, diet_type, diet_type_other, allergies, intolerances, allergies_other, aversions, fixed_meals")
    .maybeSingle();
  const [{ data: prefs }, { data: consents }] = await Promise.all([
    supabase.from("patient_preferences").select("allergies, intolerances, allergies_other, likes, dislikes, notes, fixed_meals, updated_at, reviewed_at").maybeSingle(),
    supabase.from("consents").select("consent_type, granted, recorded_at").order("recorded_at", { ascending: false }),
  ]);
  const consentStates = CONSENT_TYPES.map((t) => {
    const latest = consents?.find((c) => c.consent_type === t.value);
    return { type: t.value, label: t.label, description: t.description, granted: latest ? latest.granted : null, recordedAt: latest?.recorded_at ?? null };
  });
  const fixedMeals = sortBySlot(parseFixedMeals(me?.fixed_meals));
  const pendingRequest = !!prefs && (!prefs.reviewed_at || prefs.reviewed_at < prefs.updated_at);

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
          <CardTitle>Mi alimentación</CardTitle>
          <CardDescription>Lo que tu nutricionista tiene en cuenta para preparar tus menús.</CardDescription>
        </CardHeader>
        <CardContent>
          <MyDiet
            dietLabel={`${labelOf(DIET_OPTIONS, me?.diet_type)}${me?.diet_type_other ? ` · ${me.diet_type_other}` : ""}`}
            recorded={{
              allergies: me?.allergies ?? [],
              intolerances: me?.intolerances ?? [],
              allergies_other: me?.allergies_other ?? null,
              dislikes: me?.aversions ?? [],
              fixed_meals: fixedMeals.map((m) => ({ slot: m.slot, description: m.title })),
            }}
            requested={
              pendingRequest && prefs
                ? {
                    allergies: prefs.allergies,
                    intolerances: prefs.intolerances,
                    allergies_other: prefs.allergies_other,
                    dislikes: prefs.dislikes,
                    fixed_meals: parseFixedMealRequests(prefs.fixed_meals),
                  }
                : null
            }
            likes={prefs?.likes ?? []}
            sentAt={pendingRequest ? (prefs?.updated_at ?? null) : null}
          />
        </CardContent>
      </Card>
      <Card id="consentimientos">
        <CardHeader>
          <CardTitle>Consentimientos y privacidad</CardTitle>
          <CardDescription>Puedes dar o retirar cada consentimiento cuando quieras. Cada cambio queda registrado con fecha.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 py-0 pb-4">
          <ConsentsPanel consents={consentStates} />
          <p className="text-[11px] leading-relaxed text-ink-faint">
            Tus datos de salud los trata tu nutricionista como responsable del tratamiento, alojados en la Unión Europea. Para ejercer tus derechos de acceso,
            rectificación, supresión o portabilidad, contacta con tu nutricionista.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
