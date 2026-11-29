import {
  CalendarDays,
  ChefHat,
  FileText,
  FlaskConical,
  Home,
  Receipt,
  Settings,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Módulo aún no conectado. */
  soon?: boolean;
}

export const NAV_GROUPS: Array<{ label: string; items: NavItem[] }> = [
  {
    label: "Consulta",
    items: [
      { href: "/dashboard", label: "Inicio", icon: Home },
      { href: "/pacientes", label: "Pacientes", icon: Users },
      { href: "/agenda", label: "Agenda", icon: CalendarDays },
    ],
  },
  {
    label: "Herramientas clínicas",
    items: [
      { href: "/analiticas", label: "Analíticas", icon: FlaskConical },
      { href: "/dietas", label: "Generador de dietas", icon: Sparkles },
      { href: "/recetario", label: "Recetario", icon: ChefHat },
    ],
  },
  {
    label: "Gestión",
    items: [
      { href: "/facturacion", label: "Facturación", icon: Receipt, soon: true },
      { href: "/informes", label: "Informes", icon: FileText, soon: true },
    ],
  },
];

export const SETTINGS_ITEM: NavItem = { href: "/configuracion", label: "Configuración", icon: Settings };

export const ALL_NAV: NavItem[] = [...NAV_GROUPS.flatMap((g) => g.items), SETTINGS_ITEM];

const SEGMENT_LABEL: Record<string, string> = {
  dashboard: "Inicio",
  pacientes: "Pacientes",
  editar: "Editar",
  agenda: "Agenda",
  analiticas: "Analíticas",
  dietas: "Generador de dietas",
  recetario: "Recetario",
  facturacion: "Facturación",
  informes: "Informes",
  configuracion: "Configuración",
  nueva: "Nueva",
  nuevo: "Nuevo",
  alimentos: "Alimentos",
};

export function breadcrumbsFor(pathname: string): Array<{ href: string; label: string }> {
  const parts = pathname.split("/").filter(Boolean);
  return parts.map((seg, i) => ({
    href: `/${parts.slice(0, i + 1).join("/")}`,
    label: SEGMENT_LABEL[seg] ?? (/^[0-9a-f-]{36}$/.test(seg) ? (parts[i - 1] === "recetario" ? "Receta" : parts[i - 1] === "dietas" ? "Plan" : parts[i - 1] === "agenda" ? "Cita" : parts[i - 1] === "analiticas" ? "Documento" : "Ficha") : seg),
  }));
}
