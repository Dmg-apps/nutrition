import {
  CalendarDays,
  ChefHat,
  FileText,
  FlaskConical,
  LayoutDashboard,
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
}

export const STAFF_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/pacientes", label: "Pacientes", icon: Users },
  { href: "/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/analiticas", label: "Analíticas", icon: FlaskConical },
  { href: "/dietas", label: "Generador de dietas", icon: Sparkles },
  { href: "/recetario", label: "Recetario", icon: ChefHat },
  { href: "/facturacion", label: "Facturación", icon: Receipt },
  { href: "/informes", label: "Informes", icon: FileText },
  { href: "/configuracion", label: "Configuración", icon: Settings },
];
