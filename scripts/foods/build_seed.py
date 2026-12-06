"""
Genera la migración SQL del catálogo base de alimentos a partir de USDA SR28.

Uso (desde la raíz del repo):
    mkdir -p /tmp/sr28 && (cd /tmp/sr28 && npm pack fda-nutrient-database@1.0.2 && tar xzf fda-nutrient-database-1.0.2.tgz)
    python3 -I scripts/foods/build_seed.py /tmp/sr28/package/data/ABBREV.txt > supabase/migrations/<ts>_foods_seed.sql
    python3 -I scripts/foods/build_seed.py /tmp/sr28/package/data/ABBREV.txt --extra > supabase/migrations/<ts>_foods_more.sql

Criterios:
  * Valores por 100 g de porción comestible, tal cual SR28 (dominio público, USDA ARS).
  * Hidratos DISPONIBLES = hidratos por diferencia (SR28) − fibra total  → criterio UE.
  * Sal (g) = sodio (mg) × 2,5 / 1000 (Reglamento UE 1169/2011).
  * Si SR28 no informa un valor (vacío), se guarda NULL; nunca se inventa.
"""
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from curated import FOODS  # noqa: E402
from curated_extra import FOODS_EXTRA  # noqa: E402

# Columnas del fichero ABBREV de SR28
COL = {
    "water": 2, "kcal": 3, "protein": 4, "fat": 5, "carbs": 7, "fiber": 8, "sugars": 9,
    "calcium_mg": 10, "iron_mg": 11, "magnesium_mg": 12, "phosphorus_mg": 13, "potassium_mg": 14,
    "sodium_mg": 15, "zinc_mg": 16, "vit_c_mg": 20, "folate_dfe_ug": 29, "vit_b12_ug": 31,
    "vit_a_rae_ug": 33, "vit_e_mg": 40, "vit_d_ug": 41, "sat_fat": 44, "cholesterol_mg": 47,
}
MICROS = ["calcium_mg", "iron_mg", "magnesium_mg", "phosphorus_mg", "potassium_mg", "sodium_mg", "zinc_mg",
          "vit_c_mg", "folate_dfe_ug", "vit_b12_ug", "vit_a_rae_ug", "vit_e_mg", "vit_d_ug", "cholesterol_mg"]


def num(fields, key):
    raw = fields[COL[key]].strip()
    return None if raw == "" else float(raw)


def origin(category, allergens, name):
    if category == "carnes":
        return "carne"
    if category == "pescados":
        return "marisco" if ({"crustaceos", "moluscos"} & set(allergens)) else "pescado"
    if "huevo" in allergens and category == "huevos":
        return "huevo"
    if "leche" in allergens:
        return "lacteo"
    if "huevo" in allergens:
        return "huevo"
    if name.lower().startswith("miel"):
        return "miel"
    return "vegetal"


def q(value):
    if value is None:
        return "null"
    if isinstance(value, (int, float)):
        return repr(round(value, 3))
    return "'" + str(value).replace("'", "''") + "'"


def main(path, extra=False):
    rows = {}
    for line in open(path, encoding="latin-1"):
        f = line.rstrip("\r\n").split("^")
        rows[f[0].strip("~")] = f

    out = [
        "-- Catálogo base de alimentos (generado por scripts/foods/build_seed.py · NO editar a mano)",
        "-- Fuente: USDA ARS, National Nutrient Database for Standard Reference, Release 28 (dominio público).",
        "insert into public.foods (clinic_id, name, category, origin, source, source_code, kcal, protein_g, carbs_g,",
        "  sugars_g, fat_g, sat_fat_g, fiber_g, salt_g, micros, allergens) values",
    ]
    values = []
    for code, name, category, allergens in (FOODS_EXTRA if extra else FOODS):
        f = rows[code]
        carbs = num(f, "carbs")
        fiber = num(f, "fiber") or 0.0
        available = max(0.0, (carbs or 0.0) - fiber)
        sodium = num(f, "sodium_mg")
        micros = {k: num(f, k) for k in MICROS if num(f, k) is not None}
        values.append(
            "  (null, {name}, {cat}, {origin}, 'usda_sr28', {code}, {kcal}, {prot}, {carbs}, {sug}, {fat}, {sat}, {fib}, "
            "{salt}, {micros}::jsonb, {allergens}::text[])".format(
                name=q(name), cat=q(category), origin=q(origin(category, allergens, name)), code=q(code),
                kcal=q(num(f, "kcal")), prot=q(num(f, "protein")), carbs=q(round(available, 2)),
                sug=q(num(f, "sugars")), fat=q(num(f, "fat")), sat=q(num(f, "sat_fat")), fib=q(fiber),
                salt=q(None if sodium is None else round(sodium * 2.5 / 1000, 3)),
                micros=q(json.dumps(micros, ensure_ascii=False)),
                allergens=q("{" + ",".join(allergens) + "}"),
            )
        )
    out.append(",\n".join(values))
    out.append("on conflict (clinic_id, source, source_code) do update set")
    out.append("  name = excluded.name, category = excluded.category, origin = excluded.origin, kcal = excluded.kcal,")
    out.append("  protein_g = excluded.protein_g, carbs_g = excluded.carbs_g, sugars_g = excluded.sugars_g, fat_g = excluded.fat_g,")
    out.append("  sat_fat_g = excluded.sat_fat_g, fiber_g = excluded.fiber_g, salt_g = excluded.salt_g, micros = excluded.micros,")
    out.append("  allergens = excluded.allergens;")
    print("\n".join(out))


if __name__ == "__main__":
    main(sys.argv[1], extra="--extra" in sys.argv[2:])
