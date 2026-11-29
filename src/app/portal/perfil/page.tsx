import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requirePatient } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { ALLERGEN_OPTIONS, DIET_OPTIONS, INTOLERANCE_OPTIONS, labelOf } from "@/lib/patients/constants";
import { ConsentsPanel, ContactForm, PreferencesForm } from "./profile-forms";
import { CONSENT_TYPES } from "@/lib/patients/constants";
import { describeFixedMeal, parseFixedMealRequests, parseFixedMeals, sortBySlot } from "@/lib/diet/fixed-meals";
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
          <CardTitle>Lo que consta en tu ficha</CardTitle>
          <CardDescription>Datos registrados por tu nutricionista. Se usan para preparar tus menús.</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 text-[13px] sm:grid-cols-2">
            <div>
              <dt className="text-xs text-ink-muted">Alimentación</dt>
              <dd className="mt-0.5">
                {labelOf(DIET_OPTIONS, me?.diet_type)}
                {me?.diet_type_other ? ` · ${me.diet_type_other}` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Alergias e intolerancias</dt>
              <dd className="mt-1 flex flex-wrap gap-1">
                {[...(me?.allergies ?? []).map((a) => labelOf(ALLERGEN_OPTIONS, a)), ...(me?.intolerances ?? []).map((i) => `${labelOf(INTOLERANCE_OPTIONS, i)} (intolerancia)`)].map((l) => (
                  <Badge key={l} tone="danger">
                    {l}
                  </Badge>
                ))}
                {!me?.allergies.length && !me?.intolerances.length && <span className="text-ink-faint">Ninguna registrada</span>}
              </dd>
              {me?.allergies_other && <p className="mt-1 text-xs text-ink-soft">Otras: {me.allergies_other}</p>}
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-ink-muted">Alimentos que no comes</dt>
              <dd className="mt-0.5">{me?.aversions.length ? me.aversions.join(", ") : <span className="text-ink-faint">Ninguno registrado</span>}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-ink-muted">Comidas fijas</dt>
              <dd className="mt-0.5">
                {fixedMeals.length ? (
                  <ul className="grid gap-0.5">
                    {fixedMeals.map((m) => (
                      <li key={m.slot}>
                        <span className="text-ink-muted">{MEAL_LABEL[m.slot]}:</span> {describeFixedMeal(m)}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="text-ink-faint">Ninguna registrada</span>
                )}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>¿Algo no es correcto o falta algo?</CardTitle>
          <CardDescription>
            Ajusta los datos y envía la solicitud: tu nutricionista la revisará antes de cambiar tu ficha. Añade también los alimentos que te gustan.
            {pendingRequest && " Tienes una solicitud pendiente de revisar."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PreferencesForm
            initial={
              pendingRequest && prefs
                ? { ...prefs, fixed_meals: parseFixedMealRequests(prefs.fixed_meals) }
                : {
                    allergies: me?.allergies ?? [],
                    intolerances: me?.intolerances ?? [],
                    allergies_other: me?.allergies_other ?? null,
                    dislikes: me?.aversions ?? [],
                    likes: prefs?.likes ?? [],
                    notes: null,
                    fixed_meals: fixedMeals.map((m) => ({ slot: m.slot, description: m.title })),
                  }
            }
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
