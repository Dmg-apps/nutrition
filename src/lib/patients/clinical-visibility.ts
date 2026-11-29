/**
 * Lógica clínica condicional: qué bloques de la ficha se muestran según
 * sexo biológico y edad. Nunca impide registrar datos: el profesional puede
 * forzar "mostrar todos", y un bloque con datos ya guardados siempre se ve.
 */
export interface VisibilityInput {
  sex: "female" | "male" | null;
  age: number | null;
  showAll: boolean;
}

export interface ClinicalVisibility {
  female: {
    section: boolean;
    menstrualCycle: boolean;
    pregnancyLactation: boolean;
    menopause: boolean;
    boneHealth: boolean;
  };
  male: {
    section: boolean;
    prostate: boolean;
    energyLibido: boolean;
    cardiovascular: boolean;
    visceralFat: boolean;
  };
}

export function clinicalVisibility({ sex, age, showAll }: VisibilityInput): ClinicalVisibility {
  const a = age ?? 0;
  const isFemale = sex === "female";
  const isMale = sex === "male";
  return {
    female: {
      section: isFemale,
      menstrualCycle: isFemale && (showAll || (a >= 10 && a <= 55)),
      pregnancyLactation: isFemale && (showAll || (a >= 14 && a <= 55)),
      menopause: isFemale && (showAll || a >= 40),
      boneHealth: isFemale && (showAll || a >= 40),
    },
    male: {
      section: isMale,
      prostate: isMale && (showAll || a >= 45),
      energyLibido: isMale && (showAll || a >= 18),
      cardiovascular: isMale,
      visceralFat: isMale,
    },
  };
}
