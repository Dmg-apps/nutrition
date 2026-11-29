import { CalendarDays, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FlashToast } from "@/components/patients/flash-toast";
import { Button } from "@/components/ui/button";
import { Alert, EmptyState, PageHeader } from "@/components/ui/misc";
import { requireNutritionist } from "@/lib/auth";
import { KIND_OPTIONS, MODE_OPTIONS, STATUS_OPTIONS, STATUS_STYLE, type AppointmentStatus } from "@/lib/agenda/constants";
import {
  addDays,
  DEFAULT_TZ,
  daysInMonth,
  formatIsoDate,
  startOfMonth,
  startOfWeek,
  todayIn,
  zonedParts,
  zonedToUtc,
} from "@/lib/agenda/time";
import { labelOf } from "@/lib/patients/constants";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Agenda" };

type View = "dia" | "semana" | "mes";
type Search = { vista?: string; fecha?: string; guardada?: string; eliminada?: string; google?: string };

const HOUR_START = 7;
const HOUR_END = 22;
const HOUR_PX = 56;

interface Appt {
  id: string;
  starts_at: string;
  duration_min: number;
  status: AppointmentStatus;
  kind: string;
  mode: string;
  patient: { id: string; first_name: string; last_name: string } | null;
  local: ReturnType<typeof zonedParts>;
}

export default async function AgendaPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const user = await requireNutritionist();
  const supabase = await createClient();
  const { data: clinic } = await supabase.from("clinics").select("timezone").eq("id", user.clinicId).single();
  const tz = clinic?.timezone ?? DEFAULT_TZ;
  const today = todayIn(tz);
  const view: View = sp.vista === "dia" || sp.vista === "mes" ? sp.vista : "semana";
  const anchor = /^\d{4}-\d{2}-\d{2}$/.test(sp.fecha ?? "") ? sp.fecha! : today;

  // Rango visible (fechas locales) → instantes UTC
  let from: string;
  let days: number;
  if (view === "dia") {
    from = anchor;
    days = 1;
  } else if (view === "semana") {
    from = startOfWeek(anchor);
    days = 7;
  } else {
    from = startOfWeek(startOfMonth(anchor));
    const lastOfMonth = addDays(startOfMonth(anchor), daysInMonth(anchor) - 1);
    days = Math.round((Date.parse(addDays(startOfWeek(lastOfMonth), 7)) - Date.parse(from)) / 86_400_000);
  }
  const to = addDays(from, days);
  const { data } = await supabase
    .from("appointments")
    .select("id, starts_at, duration_min, status, kind, mode, patient:patients(id, first_name, last_name)")
    .gte("starts_at", zonedToUtc(from, "00:00", tz).toISOString())
    .lt("starts_at", zonedToUtc(to, "00:00", tz).toISOString())
    .order("starts_at");
  const appts: Appt[] = (data ?? []).map((a) => ({ ...(a as unknown as Omit<Appt, "local">), local: zonedParts(a.starts_at, tz) }));

  const step = view === "dia" ? 1 : view === "semana" ? 7 : 0;
  const prev = view === "mes" ? addDays(startOfMonth(anchor), -1) : addDays(anchor, -step);
  const next = view === "mes" ? addDays(startOfMonth(anchor), daysInMonth(anchor)) : addDays(anchor, step);
  const href = (v: View, f: string) => `/agenda?vista=${v}&fecha=${f}`;

  const title =
    view === "dia"
      ? formatIsoDate(anchor, { weekday: "long", day: "numeric", month: "long", year: "numeric" })
      : view === "semana"
        ? `${formatIsoDate(from, { day: "numeric", month: "short" })} – ${formatIsoDate(addDays(from, 6), { day: "numeric", month: "short", year: "numeric" })}`
        : formatIsoDate(anchor, { month: "long", year: "numeric" });

  return (
    <>
      {sp.guardada && <FlashToast message="Cita guardada." />}
      {sp.eliminada && <FlashToast message="Cita eliminada." />}
      {sp.google === "error" && (
        <Alert tone="warning" className="mb-4">
          La cita se ha guardado, pero no se pudo sincronizar con Google Calendar. Revisa la conexión en Configuración.
        </Alert>
      )}
      <PageHeader
        title="Agenda"
        description={<span className="capitalize">{title}</span>}
        actions={
          <Button asChild>
            <Link href={`/agenda/nueva?fecha=${view === "mes" ? today : anchor}`}>
              <Plus /> Nueva cita
            </Link>
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" asChild>
            <Link href={href(view, prev)} aria-label="Anterior">
              <ChevronLeft />
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={href(view, today)}>Hoy</Link>
          </Button>
          <Button variant="outline" size="icon" asChild>
            <Link href={href(view, next)} aria-label="Siguiente">
              <ChevronRight />
            </Link>
          </Button>
        </div>
        <div className="flex gap-0.5 rounded-md bg-sand-100 p-0.5 text-xs" role="tablist" aria-label="Vista">
          {(
            [
              ["dia", "Día"],
              ["semana", "Semana"],
              ["mes", "Mes"],
            ] as const
          ).map(([v, l]) => (
            <Link
              key={v}
              href={href(v, anchor)}
              role="tab"
              aria-selected={view === v}
              className={cn(
                "rounded px-3 py-1 font-medium",
                view === v ? "bg-white text-ink shadow-[0_0_0_1px_var(--color-sand-200)]" : "text-ink-muted hover:text-ink",
              )}
            >
              {l}
            </Link>
          ))}
        </div>
      </div>

      {view === "mes" ? (
        <MonthGrid from={from} days={days} anchor={anchor} today={today} appts={appts} />
      ) : (
        <TimeGrid from={from} days={days} today={today} appts={appts} />
      )}

      {appts.length === 0 && view !== "mes" && (
        <EmptyState icon={CalendarDays} title="Sin citas en este periodo" description="Haz clic en un hueco del calendario o en «Nueva cita»." className="py-8" />
      )}

      <ul className="mt-4 flex flex-wrap gap-3 text-[11px] text-ink-muted" aria-label="Leyenda">
        {STATUS_OPTIONS.map((s) => (
          <li key={s.value} className="flex items-center gap-1.5">
            <span className={cn("inline-block size-3 rounded-sm border", STATUS_STYLE[s.value])} aria-hidden /> {s.label}
          </li>
        ))}
      </ul>
    </>
  );
}

function TimeGrid({ from, days, today, appts }: { from: string; days: number; today: string; appts: Appt[] }) {
  const dates = Array.from({ length: days }, (_, i) => addDays(from, i));
  const hours = Array.from({ length: HOUR_END - HOUR_START }, (_, i) => HOUR_START + i);
  return (
    <div className="overflow-x-auto rounded-[var(--radius-card)] border border-sand-200 bg-white">
      <div className={cn("grid", days === 1 ? "min-w-0" : "min-w-[760px]")} style={{ gridTemplateColumns: `56px repeat(${days}, minmax(0, 1fr))` }}>
        <div className="sticky top-0 z-10 border-b border-sand-200 bg-white" />
        {dates.map((d) => (
          <div key={d} className="sticky top-0 z-10 border-b border-l border-sand-200 bg-white px-2 py-2 text-center">
            <p className="text-[11px] capitalize text-ink-muted">{formatIsoDate(d, { weekday: "short" })}</p>
            <p className={cn("tabular mx-auto mt-0.5 flex size-7 items-center justify-center rounded-full text-sm font-semibold", d === today && "bg-ink text-white")}>
              {Number(d.slice(8))}
            </p>
          </div>
        ))}

        <div className="relative">
          {hours.map((h) => (
            <div key={h} className="tabular relative border-b border-sand-100 pr-2 text-right text-[10px] text-ink-faint" style={{ height: HOUR_PX }}>
              <span className="relative top-1">{String(h).padStart(2, "0")}:00</span>
            </div>
          ))}
        </div>
        {dates.map((d) => {
          const dayAppts = appts.filter((a) => a.local.date === d);
          return (
            <div key={d} className={cn("relative border-l border-sand-200", d === today && "bg-sage-50/30")}>
              {hours.map((h) => (
                <Link
                  key={h}
                  href={`/agenda/nueva?fecha=${d}&hora=${String(h).padStart(2, "0")}:00`}
                  className="block border-b border-sand-100 transition-colors hover:bg-sand-50"
                  style={{ height: HOUR_PX }}
                  aria-label={`Nueva cita el ${formatIsoDate(d)} a las ${h}:00`}
                />
              ))}
              {dayAppts.map((a) => {
                const top = ((a.local.minutesOfDay - HOUR_START * 60) / 60) * HOUR_PX;
                const height = Math.max(22, (a.duration_min / 60) * HOUR_PX - 2);
                const outside = a.local.minutesOfDay < HOUR_START * 60 || a.local.minutesOfDay >= HOUR_END * 60;
                return (
                  <Link
                    key={a.id}
                    href={`/agenda/${a.id}`}
                    className={cn(
                      "absolute inset-x-1 overflow-hidden rounded-md border px-1.5 py-1 text-[11px] leading-tight transition-shadow hover:shadow-[var(--shadow-pop)]",
                      STATUS_STYLE[a.status],
                    )}
                    style={{ top: outside ? 0 : top + 1, height: outside ? 22 : height }}
                    title={`${a.local.time} · ${a.patient?.first_name} ${a.patient?.last_name} · ${labelOf(STATUS_OPTIONS, a.status)}`}
                  >
                    <p className="truncate font-semibold">
                      <span className="tabular">{a.local.time}</span> {a.patient ? `${a.patient.first_name} ${a.patient.last_name}` : "—"}
                    </p>
                    {height > 34 && (
                      <p className="truncate opacity-80">
                        {labelOf(KIND_OPTIONS, a.kind)} · {labelOf(MODE_OPTIONS, a.mode)} · {labelOf(STATUS_OPTIONS, a.status)}
                      </p>
                    )}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MonthGrid({ from, days, anchor, today, appts }: { from: string; days: number; anchor: string; today: string; appts: Appt[] }) {
  const dates = Array.from({ length: days }, (_, i) => addDays(from, i));
  const month = anchor.slice(0, 7);
  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border border-sand-200 bg-white">
      <div className="grid grid-cols-7 border-b border-sand-200 bg-sand-50/60 text-center text-[11px] text-ink-muted">
        {["lun", "mar", "mié", "jue", "vie", "sáb", "dom"].map((d) => (
          <div key={d} className="py-1.5">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {dates.map((d, i) => {
          const dayAppts = appts.filter((a) => a.local.date === d);
          return (
            <div key={d} className={cn("min-h-24 border-sand-200 p-1.5", i % 7 !== 0 && "border-l", i >= 7 && "border-t", d.slice(0, 7) !== month && "bg-sand-50/50")}>
              <Link
                href={`/agenda?vista=dia&fecha=${d}`}
                className={cn(
                  "tabular inline-flex size-6 items-center justify-center rounded-full text-xs font-medium hover:bg-sand-100",
                  d === today && "bg-ink text-white hover:bg-ink-soft",
                  d.slice(0, 7) !== month && "text-ink-faint",
                )}
              >
                {Number(d.slice(8))}
              </Link>
              <ul className="mt-1 grid gap-0.5">
                {dayAppts.slice(0, 3).map((a) => (
                  <li key={a.id}>
                    <Link href={`/agenda/${a.id}`} className={cn("block truncate rounded border px-1 py-0.5 text-[10px]", STATUS_STYLE[a.status])}>
                      <span className="tabular">{a.local.time}</span> {a.patient?.first_name}
                    </Link>
                  </li>
                ))}
                {dayAppts.length > 3 && (
                  <li>
                    <Link href={`/agenda?vista=dia&fecha=${d}`} className="text-[10px] text-ink-muted hover:text-ink">
                      +{dayAppts.length - 3} más
                    </Link>
                  </li>
                )}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
