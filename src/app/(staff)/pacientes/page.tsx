import { Plus, Search, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FlashToast } from "@/components/patients/flash-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { ageInYears } from "@/lib/nutrition/anthropometry";
import { DIET_OPTIONS, labelOf, SEX_LABEL } from "@/lib/patients/constants";
import { createClient } from "@/lib/supabase/server";
import { cn, formatDate, initials } from "@/lib/utils";

export const metadata: Metadata = { title: "Pacientes" };

type Search = { q?: string; estado?: string; eliminado?: string };

export default async function PatientsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { q = "", estado = "activos", eliminado } = await searchParams;
  const archived = estado === "archivados";
  const supabase = await createClient();

  let query = supabase
    .from("patients")
    .select("id, first_name, last_name, birth_date, sex, diet_type, allergies, intolerances, fasting_enabled, user_id, female_health, created_at, measurements(measured_at)")
    .order("last_name")
    .order("measured_at", { referencedTable: "measurements", ascending: false })
    .limit(1, { referencedTable: "measurements" })
    .limit(200);
  query = archived ? query.not("archived_at", "is", null) : query.is("archived_at", null);

  const term = q.trim().slice(0, 60).replace(/[%_,()]/g, " ");
  if (term) {
    const like = `%${term}%`;
    query = query.or(`first_name.ilike.${like},last_name.ilike.${like},email.ilike.${like}`);
  }
  const { data: patients, error } = await query;

  return (
    <>
      {eliminado && <FlashToast message="Paciente eliminado definitivamente." />}
      <PageHeader
        title="Pacientes"
        description="Fichas clínicas, evolución y seguimiento."
        actions={
          <Button asChild>
            <Link href="/pacientes/nuevo">
              <Plus /> Nuevo paciente
            </Link>
          </Button>
        }
      />

      <form className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center" role="search">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
          <Input name="q" defaultValue={q} placeholder="Buscar por nombre, apellidos o correo" className="pl-9" aria-label="Buscar pacientes" />
          <input type="hidden" name="estado" value={estado} />
        </div>
        <div className="flex gap-1 rounded-lg bg-sand-100 p-1 text-sm">
          {[
            ["activos", "Activos"],
            ["archivados", "Archivados"],
          ].map(([value, label]) => (
            <Link
              key={value}
              href={{ pathname: "/pacientes", query: { estado: value, ...(q ? { q } : {}) } }}
              className={cn("rounded-md px-3 py-1.5", estado === value ? "bg-white font-medium shadow-sm" : "text-ink-muted")}
            >
              {label}
            </Link>
          ))}
        </div>
      </form>

      {error ? (
        <p className="text-sm text-danger-600">No se pudieron cargar los pacientes.</p>
      ) : !patients?.length ? (
        <EmptyState
          icon={Users}
          title={term ? "Sin resultados" : archived ? "No hay pacientes archivados" : "Aún no tienes pacientes"}
          description={term ? "Prueba con otro término de búsqueda." : "Crea la primera ficha clínica para empezar."}
          action={
            !term && !archived ? (
              <Button asChild>
                <Link href="/pacientes/nuevo">
                  <Plus /> Nuevo paciente
                </Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-sand-200">
            {patients.map((p) => {
              const last = p.measurements?.[0]?.measured_at;
              const fh = p.female_health as { pregnant?: boolean; lactating?: boolean };
              return (
                <li key={p.id}>
                  <Link href={`/pacientes/${p.id}`} className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-sage-50 sm:px-5">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sage-100 text-sm font-semibold text-sage-800">
                      {initials(p.first_name, p.last_name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">
                        {p.first_name} {p.last_name}
                      </p>
                      <p className="truncate text-sm text-ink-muted">
                        {SEX_LABEL[p.sex]} · {ageInYears(p.birth_date)} años · {labelOf(DIET_OPTIONS, p.diet_type)}
                      </p>
                    </div>
                    <div className="hidden flex-wrap justify-end gap-1.5 md:flex">
                      {fh?.pregnant && <Badge tone="info">Embarazo</Badge>}
                      {fh?.lactating && <Badge tone="info">Lactancia</Badge>}
                      {p.allergies.length + p.intolerances.length > 0 && <Badge tone="danger">Alergias/intol.</Badge>}
                      {p.fasting_enabled && <Badge tone="sage">Ayuno</Badge>}
                      {p.user_id && <Badge>Portal</Badge>}
                    </div>
                    <p className="hidden w-36 text-right text-xs text-ink-muted lg:block">
                      {last ? `Última medición ${formatDate(last)}` : "Sin mediciones"}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </>
  );
}
