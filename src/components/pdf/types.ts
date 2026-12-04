export interface Branding {
  clinicName: string;
  professionalName: string | null;
  professionalId: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  logoUrl: string | null;
}

export interface PdfFoodLine {
  name: string;
  grams: number;
  /** Cantidad legible en su unidad ("80 g", "230 ml"). */
  qty: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  note?: string | null;
}

export interface PdfMeal {
  day: number;
  label: string;
  time: string;
  title: string;
  items: PdfFoodLine[];
}

export interface PlanPdfData {
  branding: Branding;
  patientName: string;
  title: string;
  createdAt: string;
  startDate: string | null;
  days: number;
  targets: { kcal: number; protein: number; carbs: number; fat: number; fiber: number; water: number } | null;
  meals: PdfMeal[];
  recommendations: {
    hidratacion: string;
    habitos: string[];
    organizacion: string[];
    suplementacion: Array<{ nombre: string; motivo: string }>;
    observaciones: string;
  };
  /** Lista de la compra por periodo (semana / mes). */
  shopping: Record<"semana" | "quincena" | "mes", Array<{ label: string; repeated: boolean; groups: PdfShoppingGroup[] }>>;
}

export interface PdfShoppingGroup {
  category: string;
  items: Array<{ name: string; qty: string }>;
}

export interface EvolutionPdfData {
  branding: Branding;
  patientName: string;
  patientMeta: string;
  goals: string[];
  createdAt: string;
  rows: Array<{ date: string; weight: number | null; bmi: number | null; fat: number | null; muscle: number | null; waist: number | null; hip: number | null }>;
  notes: string;
}

export type PlanSections = { menu: boolean; recomendaciones: boolean; compra: boolean };
