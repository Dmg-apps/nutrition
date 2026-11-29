import "server-only";

/**
 * Cliente mínimo de Gemini (endpoint compatible con OpenAI, autenticación
 * Authorization: Bearer). Solo servidor: la clave nunca llega al navegador.
 *
 * AVISO: el nivel gratuito de Google puede usar los datos enviados para mejorar
 * sus productos. Úsese únicamente con datos ficticios hasta pasar a un plan de
 * pago con tratamiento en la UE.
 */
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";

export class AiUnavailableError extends Error {}
export class AiNotConfiguredError extends Error {}

export type ContentPart = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };

export function aiConfigured(): boolean {
  return !!process.env.GEMINI_API_KEY;
}

export function aiModels(): string[] {
  const primary = process.env.GEMINI_MODEL || "gemini-flash-latest";
  const fallback = process.env.GEMINI_FALLBACK_MODEL || "gemini-flash-lite-latest";
  return primary === fallback ? [primary] : [primary, fallback];
}

/**
 * Pide una respuesta JSON que cumpla `schema`. Reintenta y cae al modelo de
 * respaldo si el principal está saturado (429/503) o no responde a tiempo.
 */
export async function chatJson<T>(opts: {
  system: string;
  user: string | ContentPart[];
  schema: Record<string, unknown>;
  schemaName: string;
  temperature?: number;
  timeoutMs?: number;
  models?: string[];
}): Promise<{ data: T; model: string }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AiNotConfiguredError("Falta GEMINI_API_KEY en el servidor.");
  const errors: string[] = [];
  for (const model of opts.models ?? aiModels()) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 75_000);
      try {
        const res = await fetch(ENDPOINT, {
          method: "POST",
          signal: controller.signal,
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model,
            temperature: opts.temperature ?? 0.4,
            messages: [
              { role: "system", content: opts.system },
              { role: "user", content: opts.user },
            ],
            response_format: { type: "json_schema", json_schema: { name: opts.schemaName, schema: opts.schema } },
          }),
        });
        if (res.status === 429 || res.status === 503 || res.status >= 500) {
          errors.push(`${model}: HTTP ${res.status}`);
          await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
          continue;
        }
        const body = await res.json();
        if (!res.ok) {
          const msg: string = (Array.isArray(body) ? body[0] : body)?.error?.message ?? `HTTP ${res.status}`;
          if (/api key/i.test(msg) || res.status === 401 || res.status === 403) {
            throw new AiNotConfiguredError("La clave de la IA (GEMINI_API_KEY) no es válida o no tiene acceso. Revísala en la configuración del servidor.");
          }
          errors.push(`${model}: ${msg}`);
          break; // error no recuperable con este modelo
        }
        const content: string | undefined = body?.choices?.[0]?.message?.content;
        if (!content) {
          errors.push(`${model}: respuesta vacía`);
          continue;
        }
        return { data: JSON.parse(content) as T, model };
      } catch (e) {
        if (e instanceof AiNotConfiguredError) throw e;
        const timedOut = e instanceof Error && e.name === "AbortError";
        errors.push(`${model}: ${timedOut ? "sin respuesta a tiempo" : String(e)}`);
        if (timedOut) break; // modelo lento: pasar directamente al de respaldo
      } finally {
        clearTimeout(timer);
      }
    }
  }
  throw new AiUnavailableError(`La IA no está disponible ahora mismo (${errors.slice(-2).join("; ")}). Inténtalo en unos minutos.`);
}
