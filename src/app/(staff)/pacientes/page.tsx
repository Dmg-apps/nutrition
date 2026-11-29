import { Plus, Search, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FlashToast } from "@/components/patients/flash-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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

      <div className="overflow-hidden rounded-[var(--radius-card)] border border-sand-200 bg-white">
        <form className="flex flex-col gap-2 border-b border-sand-200 p-2 sm:flex-row sm:items-center" role="search">
          <div className="flex gap-0.5 rounded-md bg-sand-100 p-0.5 text-xs">
            {[
              ["activos", "Activos"],
              ["archivados", "Archivados"],
            ].map(([value, label]) => (
              <Link
                key={value}
                href={{ pathname: "/pacientes", query: { estado: value, ...(q ? { q } : {}) } }}
                aria-current={estado === value ? "page" : undefined}
                className={cn(
                  "rounded px-2.5 py-1 font-medium transition-colors",
                  estado === value ? "bg-white text-ink shadow-[0_0_0_1px_var(--color-sand-200)]" : "text-ink-muted hover:text-ink",
                )}
              >
                {label}
              </Link>
            ))}
          </div>
          <div className="relative flex-1 sm:max-w-xs sm:ml-auto">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-faint" aria-hidden />
            <Input name="q" defaultValue={q} placeholder="Filtrar por nombre o correo" className="pl-8" aria-label="Buscar pacientes" />
            <input type="hidden" name="estado" value={estado} />
          </div>
        </form>

        {error ? (
          <p className="p-4 text-[13px] text-danger-600">No se pudieron cargar los pacientes.</p>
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
          <table className="w-full text-[13px]">
            <thead className="hidden border-b border-sand-200 bg-sand-50/60 text-left text-xs text-ink-muted md:table-header-group">
              <tr>
                <th className="py-2 pl-4 pr-3 font-medium">Paciente</th>
                <th className="px-3 py-2 font-medium">Edad</th>
                <th className="px-3 py-2 font-medium">Alimentación</th>
                <th className="hidden px-3 py-2 font-medium lg:table-cell">Indicadores</th>
                <th className="py-2 pl-3 pr-4 text-right font-medium">Última medición</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand-200">
              {patients.map((p) => {
                const last = p.measurements?.[0]?.measured_at;
                const fh = p.female_health as { pregnant?: boolean; lactating?: boolean };
                const href = `/pacientes/${p.id}`;
                return (
                  <tr key={p.id} className="group relative transition-colors hover:bg-sand-50">
                    <td className="py-2.5 pl-4 pr-3">
                      <Link href={href} className="flex items-center gap-2.5 after:absolute after:inset-0">
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sand-100 text-[10px] font-semibold text-ink-soft">
                          {initials(p.first_name, p.last_name)}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-ink">
                            {p.first_name} {p.last_name}
                          </span>
                          <span className="block text-xs text-ink-muted md:hidden">
                            {SEX_LABEL[p.sex]} · {ageInYears(p.birth_date)} años
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="tabular hidden px-3 py-2.5 text-ink-soft md:table-cell">
                      {ageInYears(p.birth_date)} · {p.sex === "female" ? "M" : "H"}
                    </td>
                    <td className="hidden px-3 py-2.5 text-ink-soft md:table-cell">{labelOf(DIET_OPTIONS, p.diet_type)}</td>
                    <td className="hidden px-3 py-2.5 lg:table-cell">
                      <div className="flex flex-wrap gap-1">
                        {fh?.pregnant && <Badge tone="info">Embarazo</Badge>}
                        {fh?.lactating && <Badge tone="info">Lactancia</Badge>}
                        {p.allergies.length + p.intolerances.length > 0 && <Badge tone="danger">Alergias</Badge>}
                        {p.fasting_enabled && <Badge tone="sage">Ayuno</Badge>}
                        {p.user_id && <Badge>Portal</Badge>}
                      </div>
                    </td>
                    <td className="tabular py-2.5 pl-3 pr-4 text-right text-xs text-ink-muted">{last ? formatDate(last) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      {patients && patients.length > 0 && (
        <p className="mt-2 text-xs text-ink-faint">
          {patients.length} {patients.length === 1 ? "paciente" : "pacientes"}
        </p>
      )}
    </>
  );
}
