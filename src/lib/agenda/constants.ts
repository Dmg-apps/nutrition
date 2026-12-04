export const STATUS_OPTIONS = [
  { value: "pendiente", label: "Pendiente de confirmar" },
  { value: "confirmada", label: "Confirmada" },
  { value: "completada", label: "Completada" },
  { value: "cancelada", label: "Cancelada" },
] as const;

export const KIND_OPTIONS = [
  { value: "primera", label: "Primera consulta" },
  { value: "seguimiento", label: "Seguimiento" },
  { value: "revision", label: "Revisión" },
  { value: "otra", label: "Otra" },
] as const;

export const MODE_OPTIONS = [
  { value: "presencial", label: "Presencial" },
  { value: "online", label: "Online" },
  { value: "telefono", label: "Teléfono" },
] as const;

export const DURATION_PRESETS = [30, 45, 60, 90] as const;

export type AppointmentStatus = (typeof STATUS_OPTIONS)[number]["value"];

/** Clases visuales por estado (el estado nunca se comunica solo con color: siempre va con texto). */
export const STATUS_STYLE: Record<AppointmentStatus, string> = {
  pendiente: "border-warning-700/30 bg-warning-50 text-warning-700",
  confirmada: "border-sage-300 bg-sage-50 text-sage-800",
  completada: "border-sand-300 bg-sand-100 text-ink-soft",
  cancelada: "border-sand-200 bg-white text-ink-faint line-through",
};
