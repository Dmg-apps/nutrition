import "server-only";
import { aiModels, chatJson, type ContentPart } from "@/lib/ai/gemini";

export interface ExtractedResult {
  biomarcador: string;
  valor: string;
  unidad: string;
  rango_referencia: string;
  pagina: number;
}
export interface Extraction {
  tipo_documento: "analitica_sangre" | "analitica_orina" | "informe_medico" | "otro";
  fecha_informe: string;
  laboratorio: string;
  resultados: ExtractedResult[];
}

const EXTRACTION_SCHEMA = {
  type: "object",
  properties: {
    tipo_documento: { type: "string", enum: ["analitica_sangre", "analitica_orina", "informe_medico", "otro"] },
    fecha_informe: { type: "string", description: "AAAA-MM-DD o cadena vacía si no aparece" },
    laboratorio: { type: "string" },
    resultados: {
      type: "array",
      items: {
        type: "object",
        properties: {
          biomarcador: { type: "string" },
          valor: { type: "string", description: "Tal cual aparece, incluidos símbolos como < o >" },
          unidad: { type: "string" },
          rango_referencia: { type: "string", description: "Tal cual aparece; cadena vacía si no hay" },
          pagina: { type: "integer" },
        },
        required: ["biomarcador", "valor", "unidad", "rango_referencia", "pagina"],
      },
    },
  },
  required: ["tipo_documento", "fecha_informe", "laboratorio", "resultados"],
};

/** Paso 1: transcripción literal del documento. Sin interpretación. */
export async function extractLabDocument(base64: string, mime: string) {
  const user: ContentPart[] = [
    {
      type: "text",
      text: [
        "Transcribe los resultados de este documento clínico.",
        "- Copia LITERALMENTE cada prueba, su resultado, su unidad y el rango de referencia que indique el laboratorio.",
        "- No calcules, no corrijas, no completes rangos que no aparezcan y no interpretes.",
        "- Si un valor no se lee con claridad, omite esa prueba.",
        "- No incluyas datos identificativos del paciente.",
      ].join("\n"),
    },
    { type: "image_url", image_url: { url: `data:${mime};base64,${base64}` } },
  ];
  return chatJson<Extraction>({
    system: "Eres un sistema de transcripción de documentos de laboratorio. Solo transcribes; nunca interpretas ni diagnosticas.",
    user,
    schema: EXTRACTION_SCHEMA,
    schemaName: "transcripcion_analitica",
    temperature: 0,
    timeoutMs: 45_000,
    // La transcripción es una tarea sencilla: el modelo ligero es rápido y suficiente.
    models: [process.env.GEMINI_EXTRACTION_MODEL || "gemini-flash-lite-latest", ...aiModels()].filter((m, i, a) => a.indexOf(m) === i),
  });
}

export interface Interpretation {
  resumen: string;
  puntos: Array<{ biomarcador: string; comentario: string }>;
  a_valorar: string[];
}

const INTERPRETATION_SCHEMA = {
  type: "object",
  properties: {
    resumen: { type: "string" },
    puntos: {
      type: "array",
      items: { type: "object", properties: { biomarcador: { type: "string" }, comentario: { type: "string" } }, required: ["biomarcador", "comentario"] },
    },
    a_valorar: { type: "array", items: { type: "string" } },
  },
  required: ["resumen", "puntos", "a_valorar"],
};

/** Paso 2: interpretación nutricional sobre datos YA CONFIRMADOS por el profesional. */
export async function interpretLabResults(input: {
  profile: Record<string, unknown>;
  results: Array<{ biomarcador: string; valor: string; unidad: string; rango: string; estado: string }>;
}) {
  return chatJson<Interpretation>({
    system: [
      "Asistes a un dietista-nutricionista colegiado en España. Los datos ya han sido verificados por el profesional.",
      "Reglas: no diagnostiques enfermedades ni sustituyas el criterio sanitario. Usa lenguaje prudente («podría», «compatible con», «conviene valorar»).",
      "Relaciona los hallazgos con la edad, el sexo, la etapa vital, la dieta y los objetivos.",
      "Si un hallazgo requiere valoración médica, indícalo como derivación.",
      "En «a_valorar» propón posibles actuaciones nutricionales para que el profesional decida; nunca como prescripción.",
      "Escribe en español de España, conciso.",
    ].join("\n"),
    user: `PERFIL (seudonimizado): ${JSON.stringify(input.profile)}\nRESULTADOS VERIFICADOS: ${JSON.stringify(input.results)}\nComenta solo los resultados fuera de rango o relevantes para la nutrición (máximo 2 frases por punto).`,
    schema: INTERPRETATION_SCHEMA,
    schemaName: "interpretacion_analitica",
    temperature: 0.3,
    timeoutMs: 45_000,
  });
}
