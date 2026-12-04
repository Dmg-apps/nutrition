-- =============================================================================
-- NutriLife · Unidad de medida de los alimentos
-- La composición sigue siendo por 100 g. Los líquidos se muestran en ml / L
-- convirtiendo con su densidad (g/ml). Internamente las cantidades siguen en g.
-- =============================================================================
alter table public.foods
  add column if not exists unit text not null default 'g' check (unit in ('g', 'ml')),
  add column if not exists density_g_ml numeric(4,3) not null default 1 check (density_g_ml between 0.5 and 2);

-- Catálogo base: líquidos habituales (densidades aproximadas a 20 °C).
update public.foods set unit = 'ml', density_g_ml = v.d
from (values
  ('Leche desnatada', 1.035), ('Leche semidesnatada', 1.033), ('Leche entera', 1.030),
  ('Kéfir', 1.030), ('Nata para cocinar', 1.000),
  ('Bebida de almendra', 1.020), ('Bebida de soja', 1.030),
  ('Zumo de naranja natural', 1.040), ('Café solo', 1.000),
  ('Aceite de oliva', 0.915), ('Aceite de girasol', 0.920), ('Aceite de coco', 0.920),
  ('Vinagre', 1.010), ('Salsa de soja', 1.150)
) as v(name, d)
where public.foods.clinic_id is null and public.foods.name = v.name;
