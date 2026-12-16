# NutriLife

Plataforma SaaS para la gestión de consultas de nutrición, con la inteligencia artificial como apoyo y el criterio profesional siempre al mando.

> Estado: **beta en desarrollo**. Ver [Estado de los módulos](#estado-de-los-módulos).

## Stack

| Capa | Tecnología |
|---|---|
| Frontend + servidor | Next.js 16 (App Router, Server Actions), React 19, TypeScript estricto |
| Estilos | Tailwind CSS 4 + componentes propios (Radix UI para accesibilidad) |
| Base de datos y auth | Supabase (PostgreSQL 17, región UE `eu-west-1`), Row Level Security |
| Validación | Zod (servidor y formularios) |
| Gráficos | Recharts |
| Despliegue | Cloudflare Workers mediante OpenNext |
| Tests | Vitest (lógica), pgTAP (RLS), Playwright (punta a punta) |

## Principios de seguridad (RGPD, datos de salud)

- **Aislamiento por consulta con RLS**: cada fila clínica pertenece a una `clinic`. Ni un fallo en el código de la app permite leer otra consulta (24 tests pgTAP en `supabase/tests`).
- **El servidor fija la propiedad** (`clinic_id`, `created_by`) mediante triggers; nunca se confía en el cliente.
- **Dos roles**: `nutritionist` (gestiona su consulta) y `patient` (portal: solo ve sus datos, nunca las notas internas).
- **Auditoría** de altas, cambios y bajas **sin copiar datos clínicos** (solo tabla, registro y nombres de campo).
- **Consentimientos** versionados y **derecho de supresión** (borrado definitivo en cascada).
- **Acceso solo por autorización**: el registro público está desactivado en Supabase. Los pacientes solo entran por invitación del profesional y los profesionales solo pueden registrarse si su correo figura en `NUTRITIONIST_SIGNUP_EMAILS` (secreto del Worker en Cloudflare); si está vacío, el registro no existe. Contraseñas ≥ 10 caracteres con mayúscula, minúscula y número.
- Sin caché de servidor para páginas con datos de salud; cabeceras de seguridad (HSTS, X-Frame-Options, etc.).
- La clave secreta de Supabase solo se usa en el servidor, para operaciones acotadas (invitar/vincular pacientes).
- **La IA no calcula cifras nutricionales**: las calcula un motor determinista con fórmulas publicadas y tests (`src/lib/nutrition`).

## Desarrollo local

Requisitos: Node 22, Docker.

```bash
npm install
cp .env.example .env.local   # y rellena las claves con `npx supabase status`
npm run db:start        # Supabase local (aplica las migraciones)
npm run seed:demo       # datos 100 % ficticios
npm run dev             # http://localhost:3000
```

Cuentas de demostración (solo local): `demo@nutrilife.local` y `paciente@nutrilife.local`, contraseña `Demo-Nutri2026`.

### Comprobaciones

```bash
npm run lint && npm run typecheck
npm test                # motor nutricional, recetas y validación de fichas
npm run test:db         # aislamiento RLS (pgTAP)
npm run build && npm start   # y en otra terminal:
npm run test:e2e        # prueba de humo con navegador real
```

## Producción

- **Supabase**: proyecto `NutriLife` (UE). Las migraciones de `supabase/migrations` ya están aplicadas.
- **Cloudflare**: se publica automáticamente en https://app.nutrilife.workers.dev con cada cambio en `main` (`.github/workflows/deploy.yml`, requiere el secreto `CLOUDFLARE_API_TOKEN`). La clave `SUPABASE_SECRET_KEY` se guarda como secreto del Worker. Si publicas a mano, hazlo desde una copia **sin `.env.local`**.
- **Copias de seguridad**: `.github/workflows/backup.yml` (diaria, cifrada con `age`, también evita la pausa por inactividad). Requiere los secretos indicados en el propio archivo.

## Estado de los módulos

| Módulo | Estado |
|---|---|
| Autenticación, roles, portal del paciente | ✅ |
| Pacientes y ficha clínica dinámica (sexo/edad, ayuno, alergias UE, objetivos) | ✅ |
| Notas de consulta, consentimientos, auditoría | ✅ |
| Antropometría, histórico y gráficos | ✅ |
| Motor de requerimientos (Mifflin, Harris-Benedict, Katch-McArdle, embarazo, lactancia, deportistas) | ✅ |
| Dashboard (pacientes, seguimiento, actividad) | ✅ parcial (citas e ingresos con sus módulos) |
| Recetario + base de alimentos (USDA SR28 + Ciqual de Anses, 539 alimentos en español + alimentos propios, fotos privadas) | ✅ |
| Generador de dietas con IA (Gemini) + editor, aprobación, versiones, portal y lista de la compra | ✅ (IA gratuita: solo datos ficticios) |
| Analíticas con IA: subida privada, transcripción, estado determinista, confirmación e interpretación separada | ✅ (IA gratuita: solo documentos ficticios) |
| Agenda y recordatorios (Edge Function + pg_cron) | ✅ (falta `SMTP_PASS` en Supabase para enviar) |
| Google Calendar + Meet en citas (OAuth, token cifrado) | ✅ (pendiente secreto `GOOGLE_CLIENT_SECRET` en GitHub) |
| Facturación Verifactu y cobros | ⏳ (pendiente por decisión: última fase) |
| Informes PDF (plan, menú, lista de la compra, recomendaciones, evolución) con logo, generados en el navegador | ✅ |

## Base de alimentos

- Catálogo base: 177 alimentos habituales en España mapeados por código oficial a **USDA SR28** (dominio público). Lista curada en `scripts/foods/curated.py`; la migración se genera con `scripts/foods/build_seed.py` (nunca se escriben valores a mano). Ampliado con `scripts/foods/curated_extra.py` (más USDA) y `scripts/foods/curated_ciqual.py` + `build_ciqual.py`: 137 alimentos y platos típicos de la tabla **Ciqual** de Anses (Licence Ouverte / Etalab 2.0, uso comercial permitido citando la fuente: «Anses. Table de composition nutritionnelle des aliments Ciqual»). La atribución aparece en el catálogo, el recetario y el PDF del plan. BEDCA no se usa: su licencia exige autorización expresa para uso comercial.
- **Hidratos disponibles** (hidratos por diferencia − fibra), criterio UE. Sal = sodio × 2,5.
- Los valores de las recetas no se almacenan: se calculan siempre a partir de los alimentos (`src/lib/nutrition/recipes.ts`).
- Etiquetas calculadas (vegana, vegetariana, pescetariana, sin gluten, sin leche, alta en proteína ≥ 20 % kcal, alta en fibra ≥ 6 g/100 g según Reglamento CE 1924/2006).
- Productos que no estén en el catálogo (p. ej. jamón curado español) se añaden como alimento propio; la app comprueba que la energía cuadre con los macronutrientes.

## Generador de dietas

1. **Motor determinista** calcula requerimientos (kcal, P/H/G, fibra, agua) y el reparto por comidas con horarios (respetando la ventana de ayuno).
2. **Filtro de seguridad previo**: se excluyen alimentos/recetas con alérgenos (ficha + declarados por el paciente, aunque no estén revisados), fuera del tipo de dieta o con aversiones.
3. **IA (Gemini)** solo elige entre esos candidatos, mediante códigos, con salida JSON estructurada. Nunca recibe nombre ni datos de contacto.
4. **Post-proceso determinista**: validación de códigos, nueva comprobación de alérgenos, unión de duplicados, ajuste a kcal por comida, equilibrio de macronutrientes por día, topes de ración y redondeo.
5. El plan nace **siempre en borrador**; la base de datos impide crearlo aprobado o modificarlo tras aprobarlo (nueva versión).

Configuración: `GEMINI_API_KEY` (secreto del Worker), opcional `GEMINI_MODEL` / `GEMINI_FALLBACK_MODEL` (por defecto `gemini-flash-latest` → `gemini-flash-lite-latest`).
