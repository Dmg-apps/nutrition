// Prueba de humo de punta a punta (Playwright). Requiere Supabase local + `npm run seed:demo` + app en marcha.
// Uso: npm run build && npm start  (otra terminal)  →  npm run test:e2e
const { chromium } = require("playwright");
const OUT = process.env.E2E_SHOTS ?? "e2e/screenshots";
const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const fs = require("fs");
fs.mkdirSync(OUT, { recursive: true });

function check(cond, msg) {
  console.log(`${cond ? "PASS" : "FAIL"} ${msg}`);
  if (!cond) process.exitCode = 1;
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  // Login incorrecto
  await page.goto(`${BASE}/login`);
  await page.fill("#email", "demo@nutrilife.local");
  await page.fill("#password", "mala");
  await page.click("button[type=submit]");
  await page.waitForSelector("text=Correo o contraseña incorrectos");
  check(true, "login incorrecto muestra error genérico");
  await page.screenshot({ path: `${OUT}/01-login.png` });

  // Login correcto
  await page.fill("#password", "Demo-Nutri2026");
  await page.click("button[type=submit]");
  await page.waitForURL("**/dashboard", { waitUntil: "commit" });
  await page.waitForSelector("text=Pacientes activos");
  check((await page.textContent("main")).includes("Necesitan seguimiento"), "dashboard con KPIs");
  await page.screenshot({ path: `${OUT}/02-dashboard.png`, fullPage: true });

  // Lista y búsqueda
  await page.goto(`${BASE}/pacientes`);
  check((await page.locator("tbody tr a[href^='/pacientes/']").count()) === 7, "lista de 7 pacientes demo");
  await page.fill("input[name=q]", "javier");
  await page.press("input[name=q]", "Enter");
  await page.waitForURL("**q=javier**", { waitUntil: "commit" });
  check((await page.locator("tbody tr a[href^='/pacientes/']").count()) === 1, "búsqueda filtra");
  await page.screenshot({ path: `${OUT}/03-pacientes.png` });

  // Crear paciente con lógica condicional
  await page.goto(`${BASE}/pacientes/nuevo`);
  await page.click("button:has-text('Crear paciente')");
  await page.waitForSelector("text=Revisa los campos marcados");
  check(true, "validación de formulario vacío");
  await page.fill("#first_name", "Elena");
  await page.fill("#occupation", "Texto que no debe perderse");
  await page.fill("#last_name", "Prueba E2E");
  await page.fill("#birth_date", "1974-05-10");
  await page.selectOption("#sex", "female");
  check((await page.inputValue("#occupation")) === "Texto que no debe perderse", "el formulario conserva datos tras un error");
  check(await page.isVisible("text=Etapa hormonal"), "mujer 52 años: aparece etapa hormonal");
  check(await page.isVisible("text=Salud ósea"), "mujer 52 años: aparece salud ósea");
  await page.selectOption("#sex", "male");
  check(await page.isVisible("text=Salud prostática"), "hombre 52 años: aparece salud prostática");
  check(!(await page.isVisible("text=Etapa hormonal")), "hombre: no aparece etapa hormonal");
  await page.selectOption("#sex", "female");
  await page.click("label:has-text('Gluten') >> nth=0");
  await page.click("#fasting_switch");
  await page.click("button:has-text('18:6')");
  check((await page.inputValue("#eating_window_end")) === "18:00", "preset 18:6 calcula fin de ventana");
  check(await page.isVisible("text=Ventana de alimentación: 6 h"), "horas de alimentación calculadas");
  await page.click("label:has-text('Pérdida de grasa')");
  await page.screenshot({ path: `${OUT}/04-nuevo.png`, fullPage: true });
  await page.click("button:has-text('Crear paciente')");
  await page.waitForURL(/\/pacientes\/[0-9a-f-]{36}/, { waitUntil: "commit" });
  await page.waitForSelector("text=Elena Prueba E2E");
  check(await page.isVisible("text=Alergias e intolerancias"), "alerta de alergias en la ficha");
  const patientUrl = page.url().split("?")[0];

  // Antropometría
  await page.goto(`${patientUrl}?tab=antropometria`);
  await page.fill("#m_weight_kg", "70,5");
  await page.fill("#m_height_cm", "164");
  await page.fill("#m_waist_cm", "84");
  await page.click("button:has-text('Guardar medición')");
  await page.waitForSelector("td:has-text('26,2')");
  check(true, "medición guardada e IMC calculado (26,2)");

  // Requerimientos
  await page.goto(`${patientUrl}?tab=requerimientos`);
  await page.waitForSelector("text=Requerimientos estimados");
  const txt = await page.textContent("main");
  check(/Metabolismo basal/.test(txt) && /kcal/.test(txt), "requerimientos calculados");
  check(txt.includes("ventana de ayuno intermitente (12:00–18:00)"), "reparto respeta ventana de ayuno");
  await page.screenshot({ path: `${OUT}/05-requerimientos.png`, fullPage: true });

  // Notas
  await page.goto(`${patientUrl}?tab=notas`);
  await page.fill("#n_content", "Primera consulta de prueba E2E.");
  await page.click("button:has-text('Guardar nota')");
  await page.waitForSelector("text=Primera consulta de prueba E2E.");
  check(true, "nota guardada");

  // Consentimiento + auditoría
  await page.goto(`${patientUrl}?tab=privacidad`);
  await page.click("button:has-text('Registrar consentimiento') >> nth=0");
  await page.waitForSelector("text=Otorgado el");
  check((await page.textContent("main")).includes("Creación · Ficha"), "auditoría visible");
  await page.screenshot({ path: `${OUT}/06-privacidad.png`, fullPage: true });

  // Editar
  await page.goto(`${patientUrl}/editar`);
  await page.fill("#occupation", "Profesora");
  await page.click("button:has-text('Guardar cambios')");
  await page.waitForSelector("text=Profesora");
  check(true, "edición guardada");

  // Archivar
  await page.goto(patientUrl);
  await page.click("button[aria-label='Más acciones']");
  await page.click("text=Archivar paciente");
  await page.waitForSelector("text=Archivado");
  check(true, "paciente archivado");

  // Eliminar (RGPD)
  await page.click("button[aria-label='Eliminar paciente']");
  await page.click("button:has-text('Eliminar para siempre')");
  await page.waitForURL("**/pacientes?eliminado=1", { waitUntil: "commit" });
  check(true, "paciente eliminado definitivamente");

  // Ficha demo con gráficos
  await page.goto(`${BASE}/pacientes?q=Javier`);
  await page.click("tbody tr a[href^='/pacientes/']");
  await page.waitForURL(/\/pacientes\/[0-9a-f-]{36}/, { waitUntil: "commit" });
  await page.goto(`${page.url()}?tab=antropometria`);
  await page.waitForSelector(".recharts-line");
  await page.screenshot({ path: `${OUT}/07-antropometria.png`, fullPage: true });

  // Módulo pendiente es honesto
  await page.goto(`${BASE}/agenda`);
  check(await page.isVisible("text=todavía no está conectado"), "módulo pendiente sin simulación");

  // Paciente
  await ctx.clearCookies();
  await page.goto(`${BASE}/login`);
  await page.fill("#email", "paciente@nutrilife.local");
  await page.fill("#password", "Demo-Nutri2026");
  await page.click("button[type=submit]");
  await page.waitForURL("**/portal", { waitUntil: "commit" });
  await page.fill("#p_weight", "68,9");
  await page.click("button:has-text('Registrar')");
  await page.waitForSelector("td:has-text('68,9 kg')");
  check(true, "paciente registra su peso");
  await page.goto(`${BASE}/pacientes`);
  check(page.url().endsWith("/portal"), "paciente no accede al área profesional");
  await page.goto(`${BASE}/dashboard`);
  check(page.url().endsWith("/portal"), "paciente no accede al dashboard");

  // Móvil
  const mobile = await browser.newContext({ ...require("playwright").devices["iPhone 13"] });
  const mp = await mobile.newPage();
  await mp.goto(`${BASE}/login`);
  await mp.fill("#email", "demo@nutrilife.local");
  await mp.fill("#password", "Demo-Nutri2026");
  await mp.click("button[type=submit]");
  await mp.waitForURL("**/dashboard", { waitUntil: "commit" });
  await mp.waitForSelector("text=Pacientes activos");
  await mp.screenshot({ path: `${OUT}/08-movil-dashboard.png`, fullPage: true });
  await mp.click("button[aria-label='Abrir menú']");
  await mp.screenshot({ path: `${OUT}/09-movil-menu.png` });
  await mp.click("[role=dialog] a:has-text('Pacientes')");
  await mp.waitForURL("**/pacientes", { waitUntil: "commit" });
  check(!(await mp.isVisible("button[aria-label='Cerrar menú']")), "menú móvil se cierra al navegar");

  check(errors.length === 0, `sin errores de consola${errors.length ? ": " + errors.slice(0, 3).join(" | ") : ""}`);
  await browser.close();
})().catch((e) => {
  console.error("ERROR", e.message);
  process.exit(1);
});
