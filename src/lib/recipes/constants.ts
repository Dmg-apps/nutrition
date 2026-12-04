export const MEAL_TYPE_OPTIONS = [
  { value: "desayuno", label: "Desayuno" },
  { value: "almuerzo", label: "Almuerzo / media mañana" },
  { value: "comida", label: "Comida" },
  { value: "merienda", label: "Merienda" },
  { value: "cena", label: "Cena" },
  { value: "snack", label: "Snack" },
] as const;

export const FOOD_CATEGORY_OPTIONS = [
  { value: "cereales", label: "Cereales y derivados" },
  { value: "tuberculos", label: "Tubérculos" },
  { value: "legumbres", label: "Legumbres" },
  { value: "proteina_vegetal", label: "Proteína vegetal" },
  { value: "verduras", label: "Verduras y hortalizas" },
  { value: "frutas", label: "Frutas" },
  { value: "frutos_secos", label: "Frutos secos y semillas" },
  { value: "lacteos", label: "Lácteos" },
  { value: "bebidas_vegetales", label: "Bebidas vegetales" },
  { value: "huevos", label: "Huevos" },
  { value: "carnes", label: "Carnes" },
  { value: "pescados", label: "Pescados y mariscos" },
  { value: "grasas", label: "Aceites y grasas" },
  { value: "azucares", label: "Azúcares y dulces" },
  { value: "bebidas", label: "Bebidas" },
  { value: "condimentos", label: "Condimentos y especias" },
  { value: "suplementos", label: "Suplementos" },
  { value: "otros", label: "Otros" },
] as const;

export const FOOD_ORIGIN_OPTIONS = [
  { value: "vegetal", label: "Vegetal" },
  { value: "lacteo", label: "Lácteo" },
  { value: "huevo", label: "Huevo" },
  { value: "pescado", label: "Pescado" },
  { value: "marisco", label: "Marisco" },
  { value: "carne", label: "Carne" },
  { value: "miel", label: "Miel" },
] as const;

export const SUGGESTED_TAGS = ["Batch cooking", "Rápida", "Económica", "Sin horno", "Apta para llevar", "Infantil", "Post-entreno"];

/** Columnas de composición que necesita el cálculo. */
export const FOOD_COMPOSITION_COLUMNS =
  "id, name, category, origin, source, kcal, protein_g, carbs_g, sugars_g, fat_g, sat_fat_g, fiber_g, salt_g, allergens, clinic_id, unit, density_g_ml";
