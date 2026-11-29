// Prueba con IA real (requiere GEMINI_API_KEY en el servidor). Documento 100 % ficticio.
// Uso: npm run test:e2e:ia
const { chromium } = require("playwright");
const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3000";
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  p.on("pageerror", e => console.log("pageerror", e.message));
  await p.goto(`${BASE}/login`);
  await p.fill("#email", "demo@nutrilife.local"); await p.fill("#password", "Demo-Nutri2026");
  await p.click("button:has-text('Entrar')"); await p.waitForSelector("text=Pacientes activos");
  await p.goto(`${BASE}/analiticas`);
  await p.selectOption("#lab_patient", { label: "Martín Ficticia, Lucía" });
  await p.setInputFiles("#lab_file", require("path").join(__dirname, "fixtures/analitica-ficticia.pdf"));
  await p.click("button:has-text('Subir documento')");
  await p.waitForURL(/\/analiticas\/[0-9a-f-]{36}/, { timeout: 30000, waitUntil: "commit" });
  console.log("PASS subida privada");
  await p.click("button:has-text('Extraer datos con IA')");

  await p.waitForSelector("input[aria-label='Resultado de Ferritina']", { timeout: 90000 });
  const n = await p.locator("tbody tr").count();
  console.log("PASS extracción:", n, "filas");
  const txt = (await p.textContent("main")).replace(/\s+/g, " ");
  console.log("altos/bajos:", txt.match(/\d+ altos/)?.[0], txt.match(/\d+ bajos/)?.[0]);
  await p.click("button:has-text('Confirmar resultados')");
  await p.click("[role=alertdialog] button:has-text('Confirmar')");
  await p.waitForSelector("text=Resultados confirmados", { timeout: 30000 });
  console.log("PASS confirmación");
  await p.click("button:has-text('Generar interpretación IA')");
  await p.waitForSelector("h3:has-text('Interpretación (IA)')", { timeout: 120000 });
  console.log("PASS interpretación");
  
  await b.close();
})().catch(e => { console.log("ERR", e.message); process.exit(1); });
