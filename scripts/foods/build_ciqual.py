"""
Genera la migración SQL de los alimentos Ciqual (Anses) seleccionados en curated_ciqual.py.

Fuente: Anses. Table de composition nutritionnelle des aliments Ciqual (Licence Ouverte / Etalab 2.0).
Los datos se obtienen de la API pública de búsqueda de https://ciqual.anses.fr:

    mkdir -p /tmp/ciqual && cd /tmp/ciqual
    for i in 0 1 2 3 4 5 6; do
      curl -s -X POST -H 'Content-Type: application/json' \
        -d "{\"from\":$((i*500)),\"size\":500,\"query\":{\"match_all\":{}}}" \
        https://ciqual.anses.fr/esearch/aliments/_search -o p$i.json
    done
    python3 -I scripts/foods/build_ciqual.py /tmp/ciqual > supabase/migrations/<ts>_foods_ciqual.sql

Criterios (los mismos que con USDA):
  * Valores por 100 g de porción comestible, tal cual Ciqual.
  * Energía: kcal según Reglamento UE 1169/2011. Proteína: N × 6,25 (criterio UE).
  * Hidratos: "Glucides" de Ciqual, que ya son hidratos DISPONIBLES (sin fibra), criterio UE.
  * Sal: la de Ciqual (sodio × 2,5).
  * "traces" = 0. "< x": en macronutrientes se guarda 0 (por debajo del límite de cuantificación);
    en micronutrientes se omite. Si Ciqual no informa un valor, NULL o se omite; nunca se inventa.
  * Vitamina A en equivalentes de actividad de retinol (RAE) = retinol + β-caroteno / 12.
"""
import glob
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from build_seed import origin, q  # noqa: E402
from curated_ciqual import FOODS_CIQUAL  # noqa: E402

KCAL = "Energie, Règlement UE N° 1169/2011 (kcal/100 g)"
MACROS = {
    "protein": "Protéines, N x 6.25 (g/100 g)",
    "carbs": "Glucides (g/100 g)",
    "sugars": "Sucres (g/100 g)",
    "fat": "Lipides (g/100 g)",
    "sat_fat": "AG saturés (g/100 g)",
    "fiber": "Fibres alimentaires (g/100 g)",
    "salt": "Sel chlorure de sodium (g/100 g)",
}
MICROS = {
    "calcium_mg": "Calcium (mg/100 g)",
    "iron_mg": "Fer (mg/100 g)",
    "magnesium_mg": "Magnésium (mg/100 g)",
    "phosphorus_mg": "Phosphore (mg/100 g)",
    "potassium_mg": "Potassium (mg/100 g)",
    "sodium_mg": "Sodium (mg/100 g)",
    "zinc_mg": "Zinc (mg/100 g)",
    "vit_c_mg": "Vitamine C (mg/100 g)",
    "vit_b12_ug": "Vitamine B12 (µg/100 g)",
    "vit_e_mg": "Alpha-tocophérol (vitamine E) (mg/100 g)",
    "vit_d_ug": "Vitamine D (µg/100 g)",
    "cholesterol_mg": "Cholestérol (mg/100 g)",
}
FOLATE_DFE = "Vitamine B9 ou Folates totaux, équivalents folates alimentaires, DFE (µg/100 g)"
FOLATE_TOTAL = "Vitamine B9 ou Folates totaux (µg/100 g)"
FOLIC_ACID = "Acide folique (enrichissement) (µg/100 g)"
RETINOL = "Rétinol (µg/100 g)"
BETA_CAROTENE = "Beta-Carotène (µg/100 g)"


def parse(raw, macro):
    """Valor Ciqual → float | None. Devuelve None si no hay dato utilizable."""
    if raw is None:
        return None
    raw = raw.strip()
    if raw in ("", "-"):
        return None
    if raw == "traces":
        return 0.0
    if raw.startswith("<"):
        return 0.0 if macro else None
    return float(raw.replace(",", "."))


def load(folder):
    data = {}
    for path in sorted(glob.glob(str(pathlib.Path(folder) / "p*.json"))):
        for hit in json.load(open(path, encoding="utf-8"))["hits"]["hits"]:
            src = hit["_source"]
            data[src["code"]] = {
                "name": src["nomFr"],
                "c": {c["constNomFr"]: c["compoTeneur"] for c in src.get("compos", [])},
            }
    return data


def micros_of(c):
    out = {}
    for key, const in MICROS.items():
        v = parse(c.get(const), macro=False)
        if v is not None:
            out[key] = v
    dfe = parse(c.get(FOLATE_DFE), macro=False)
    if dfe is None:
        # Sin enriquecimiento, folatos totales = folatos alimentarios (DFE).
        total = parse(c.get(FOLATE_TOTAL), macro=False)
        folic = parse(c.get(FOLIC_ACID), macro=True)
        if total is not None and (folic is None or folic == 0):
            dfe = total
    if dfe is not None:
        out["folate_dfe_ug"] = dfe
    retinol = parse(c.get(RETINOL), macro=True)
    beta = parse(c.get(BETA_CAROTENE), macro=True)
    if retinol is not None and beta is not None:
        out["vit_a_rae_ug"] = round(retinol + beta / 12, 1)
    return out


def main(folder):
    data = load(folder)
    out = [
        "-- Alimentos de la tabla Ciqual (generado por scripts/foods/build_ciqual.py · NO editar a mano)",
        "-- Fuente: Anses. Table de composition nutritionnelle des aliments Ciqual. Licence Ouverte / Etalab 2.0.",
        "insert into public.foods (clinic_id, name, category, origin, source, source_code, kcal, protein_g, carbs_g,",
        "  sugars_g, fat_g, sat_fat_g, fiber_g, salt_g, micros, allergens) values",
    ]
    values = []
    for code, name, category, allergens, forced_origin in FOODS_CIQUAL:
        food = data[code]
        c = food["c"]
        kcal = parse(c.get(KCAL), macro=True)
        m = {k: parse(c.get(v), macro=True) for k, v in MACROS.items()}
        for required in ("protein", "carbs", "fat"):
            if m[required] is None:
                raise SystemExit(f"{code} {food['name']}: falta {required}")
        if kcal is None:
            raise SystemExit(f"{code} {food['name']}: falta energía")
        values.append(
            "  (null, {name}, {cat}, {origin}, 'ciqual', {code}, {kcal}, {prot}, {carbs}, {sug}, {fat}, {sat}, {fib}, "
            "{salt}, {micros}::jsonb, {allergens}::text[])".format(
                name=q(name), cat=q(category), origin=q(forced_origin or origin(category, allergens, name)),
                code=q(code), kcal=q(kcal), prot=q(m["protein"]), carbs=q(m["carbs"]), sug=q(m["sugars"]),
                fat=q(m["fat"]), sat=q(m["sat_fat"]), fib=q(m["fiber"] or 0.0), salt=q(m["salt"]),
                micros=q(json.dumps(micros_of(c), ensure_ascii=False)),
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
    main(sys.argv[1])
