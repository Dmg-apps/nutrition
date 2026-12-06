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
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true });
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
  await page.goto(`${BASE}/facturacion`);
  check(await page.isVisible("text=todavía no está conectado"), "módulo pendiente sin simulación");

  // Agenda
  await page.goto(`${BASE}/agenda/nueva?fecha=2030-03-12&hora=10:00`);
  await page.selectOption("#a_patient", { label: "López Ejemplo, Javier" });
  await page.click("button:has-text('Crear cita')");
  await page.waitForURL("**/agenda?vista=semana&fecha=2030-03-12**", { waitUntil: "commit" });
  await page.waitForSelector("a[href^='/agenda/'] >> text=Javier López Ejemplo");
  check(true, "cita creada y visible en la semana");
  await page.goto(`${BASE}/agenda/nueva?fecha=2030-03-12&hora=10:15`);
  await page.selectOption("#a_patient", { label: "Ruiz Inventada, Carmen" });
  await page.click("button:has-text('Crear cita')");
  await page.waitForSelector("text=Ya hay otra cita en ese horario");
  check(true, "la agenda impide solapar citas");
  await page.goto(`${BASE}/agenda?vista=semana&fecha=2030-03-12`);
  await page.click("a[href^='/agenda/'] >> text=Javier López Ejemplo");
  await page.waitForSelector("text=Recordatorio");
  await page.click("button:has-text('Confirmar')");
  await page.waitForSelector("text=Cita confirmada");
  check(true, "cita confirmada");
  await page.goto(`${BASE}/agenda?vista=mes&fecha=2030-03-12`);
  check((await page.locator("a[href^='/agenda/'] >> text=Javier").count()) >= 1, "vista mensual");

  // Recetario
  await page.goto(`${BASE}/recetario`);
  check((await page.locator("ul li a[href^='/recetario/']").count()) === 3, "recetario con 3 recetas demo");
  await page.fill("input[name=q]", "brócoli");
  await page.press("input[name=q]", "Enter");
  await page.waitForURL("**q=br**", { waitUntil: "commit" });
  await page.waitForSelector("text=Salmón al horno");
  check((await page.locator("ul li a[href^='/recetario/']").count()) === 1, "búsqueda de recetas por ingrediente");

  await page.goto(`${BASE}/recetario/alimentos`);
  await page.fill("#f_name", "Pan de espelta E2E");
  await page.fill("#f_kcal", "900");
  await page.fill("#f_protein_g", "10");
  await page.fill("#f_carbs_g", "45");
  await page.fill("#f_fat_g", "3");
  await page.click("button:has-text('Añadir alimento')");
  await page.waitForSelector("text=No cuadra con los macronutrientes");
  check(true, "alimento propio con energía incoherente rechazado");
  await page.fill("#f_kcal", "250");
  await page.click("button:has-text('Añadir alimento')");
  await page.waitForSelector("td:has-text('Pan de espelta E2E')");
  check(true, "alimento propio creado");

  await page.goto(`${BASE}/recetario/nueva`);
  await page.fill("#r_name", "Tostada E2E");
  await page.click("label:has-text('Desayuno')");
  await page.fill("input[aria-label='Buscar alimento']", "espelta");
  await page.click("[role=option]:has-text('Pan de espelta E2E')");
  await page.fill("input[aria-label='Cantidad (g) de Pan de espelta E2E']", "60");
  await page.fill("input[aria-label='Buscar alimento']", "aceite de oliva");
  await page.click("[role=option]:has-text('Aceite de oliva')");
  await page.fill("input[aria-label='Cantidad (ml) de Aceite de oliva']", "10");
  // 60 g × 250/100 + 10 ml de aceite (×0,915 g/ml = 9,15 g) × 884/100 = 150 + 80,9 = 231
  await page.waitForSelector("text=231");
  check(true, "cálculo en vivo de la receta (231 kcal, aceite en ml)");
  await page.click("button:has-text('Guardar receta')");
  await page.waitForURL(/\/recetario\/[0-9a-f-]{36}/, { waitUntil: "commit" });
  await page.waitForSelector("h1:has-text('Tostada E2E')");
  check((await page.textContent("main")).includes("231"), "receta guardada con sus valores");
  await page.click("button:has-text('Duplicar')");
  await page.waitForURL("**/editar?duplicada=1", { waitUntil: "commit" });
  check((await page.inputValue("#r_name")) === "Tostada E2E (copia)", "receta duplicada");
  await page.fill("input[aria-label='Cantidad (g) de Pan de espelta E2E']", "120");
  await page.click("button:has-text('Guardar cambios')");
  await page.waitForSelector("h1:has-text('Tostada E2E (copia)')");
  check((await page.textContent("main")).includes("381"), "edición recalcula (381 kcal)");
  await page.click("button[aria-label='Eliminar receta']");
  await page.click("button:has-text('Eliminar') >> nth=-1");
  await page.waitForURL("**/recetario?eliminada=1", { waitUntil: "commit" });
  check(true, "receta eliminada");

  // Generador de dietas (plantilla sin IA para no depender de un servicio externo)
  await page.goto(`${BASE}/dietas/nuevo`);
  await page.selectOption("#np_patient", { label: "Martín Ficticia, Lucía" });
  await page.click("button[role=radio]:has-text('Plantilla vacía')");
  await page.selectOption("#np_days", "1");
  await page.click("button:has-text('Crear plantilla')");
  await page.waitForURL(/\/dietas\/[0-9a-f-]{36}/, { waitUntil: "commit" });
  await page.waitForSelector("text=Lista de la compra");
  const planUrl = page.url().split("?")[0];
  check((await page.locator("section header").count()) === 3, "plantilla con 3 comidas (ventana de ayuno del paciente)");
  await page.click("button:has-text('Añadir alimento o receta') >> nth=0");
  await page.fill("input[aria-label='Buscar alimento']", "copos de avena");
  await page.click("[role=option]:has-text('Copos de avena')");
  await page.fill("input[aria-label='Cantidad (g) de Copos de avena']", "60");
  await page.waitForSelector("text=Cambios sin guardar");
  await page.click("button:has-text('Guardar cambios')");
  await page.waitForSelector("text=todos los cambios guardados");
  check(true, "plan editado y guardado");
  await page.click("button:has-text('Revisar y aprobar')");
  await page.click("[role=alertdialog] button:has-text('Aprobar plan')");
  await page.waitForSelector("text=Aprobado: visible para el paciente");
  check(true, "plan aprobado y bloqueado");
  await page.click("button:has-text('Lista de la compra')");
  check(await page.isVisible("text=Copos de avena"), "lista de la compra generada");
  await page.click("button:has-text('PDF')");
  const [pdfDl] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), page.click("button:has-text('Descargar PDF')")]);
  const pdfPath = await pdfDl.path();
  check(fs.readFileSync(pdfPath).subarray(0, 5).toString() === "%PDF-", "PDF del plan generado y descargado");
  await page.goto(planUrl);
  await page.click("button:has-text('Crear nueva versión')");
  await page.waitForURL("**version=1", { waitUntil: "commit" });
  await page.waitForSelector("text=v2");
  check(true, "nueva versión en borrador");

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
  await page.reload();
  await page.waitForSelector("text=Tu próximo registro estará disponible");
  check(!(await page.isVisible("#p_weight")), "frecuencia semanal: no puede volver a registrar hoy");
  await page.goto(`${BASE}/portal/plan`);
  await page.waitForSelector("text=Copos de avena");
  check(true, "el paciente ve su plan aprobado (y no el borrador)");
  await page.goto(`${BASE}/portal/perfil`);
  await page.waitForSelector("text=Mi alimentación");
  check(await page.isVisible("[class*=bg-danger] >> text=Frutos de cáscara"), "el paciente ve las alergias que constan en su ficha");
  check(!(await page.isVisible("input[name=allergies]")), "lo que ya consta en la ficha no es editable sin pulsar Editar");
  await page.click("li:has-text('Comunicaciones y recordatorios') >> button:has-text('Dar consentimiento')");
  await page.waitForSelector("text=Recibirás recordatorios de tus citas");
  check(await page.isVisible("li:has-text('Comunicaciones y recordatorios') >> button:has-text('Retirar')"), "el paciente gestiona sus consentimientos");
  await page.click("button:has-text('Añadir')");
  check(!(await page.isVisible("input[name=allergies][value=frutos_cascara]")), "al añadir no se ofrece lo que ya consta");
  await page.click("label:has-text('Cacahuete')");
  await page.fill("#pf_likes", "salmón, avena");
  await page.fill("#pf_dislikes", "berenjena");
  await page.click("button:has-text('Enviar a mi nutricionista')");
  await page.waitForSelector("text=Solicitud enviada");
  await page.waitForSelector("text=en revisión");
  check(await page.isVisible("span:has-text('Cacahuete'):has-text('en revisión')"), "lo enviado figura como en revisión");
  check(!(await page.isVisible("input[name=allergies]")), "tras enviar vuelve a la vista sin edición");
  await page.click("button:has-text('Editar')");
  check(await page.isChecked("input[name=allergies][value=frutos_cascara]") && (await page.isChecked("input[name=allergies][value=cacahuete]")), "Editar parte de lo vigente (ficha + en revisión)");
  await page.click("button:has-text('Cancelar')");
  check(true, "el paciente declara alergias y gustos");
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

  // El profesional revisa e incorpora las preferencias declaradas
  await ctx.clearCookies();
  await page.goto(`${BASE}/login`);
  await page.fill("#email", "demo@nutrilife.local");
  await page.fill("#password", "Demo-Nutri2026");
  await page.click("button[type=submit]");
  await page.waitForURL("**/dashboard", { waitUntil: "commit" });
  await page.waitForSelector("text=Requiere tu atención");
  check(await page.isVisible("text=Ha pedido cambios en sus alergias o gustos"), "el inicio avisa de las solicitudes de los pacientes");
  check(await page.isVisible("text=Ha registrado una medición"), "el inicio avisa de las mediciones del paciente");
  await page.click("li:has-text('Ha registrado una medición') >> button:has-text('Revisado')");
  await page.waitForTimeout(800);
  await page.reload({ waitUntil: "networkidle" });
  check(!(await page.isVisible("text=Ha registrado una medición")), "el aviso desaparece al marcarlo como revisado");
  await page.goto(`${BASE}/pacientes?q=Lucía`);
  await page.click("tbody tr a[href^='/pacientes/']");
  await page.waitForSelector("text=Pendiente de revisar");
  await page.click("button:has-text('Aplicar cambios a la ficha')");
  await page.waitForSelector("text=Cambios aplicados a la ficha");
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[role=alert] >> text=Cacahuete");
  check(true, "alergia declarada incorporada a la ficha");
  await page.goto(`${page.url().split("?")[0]}?tab=antropometria&periodo=3m&origen=paciente`);
  await page.waitForSelector("text=Del paciente");
  check((await page.locator("tbody tr").count()) === 1, "filtro del historial por origen y periodo");

  check(errors.length === 0, `sin errores de consola${errors.length ? ": " + errors.slice(0, 3).join(" | ") : ""}`);
  await browser.close();
})().catch((e) => {
  console.error("ERROR", e.message);
  process.exit(1);
});
