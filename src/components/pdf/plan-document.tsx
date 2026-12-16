import { Document, Page, Text, View } from "@react-pdf/renderer";
import { Bullets, C, fdate, Footer, Header, nf, s } from "./shared";
import type { PlanPdfData, PlanSections } from "./types";
import { periodLabel, type ShoppingPeriod } from "@/lib/diet/plan";

const COLS = { name: "46%", grams: "12%", kcal: "10%", p: "10%", c: "11%", f: "11%" };

export function PlanDocument({ data, sections, period = "semana" }: { data: PlanPdfData; sections: PlanSections; period?: ShoppingPeriod }) {
  const shopping = data.shopping[period];
  const right = `${data.patientName}\n${fdate(data.createdAt)}`;
  const days = Array.from({ length: data.days }, (_, i) => i);
  const r = data.recommendations;
  const hasRecs = !!(r.hidratacion || r.habitos.length || r.organizacion.length || r.suplementacion.length || r.observaciones);

  return (
    <Document title={`${data.title} · ${data.patientName}`} author={data.branding.professionalName ?? data.branding.clinicName} creator="NutriLife" language="es">
      <Page size="A4" style={s.page}>
        <Header branding={data.branding} right={right} />
        <Text style={s.h1}>{data.title}</Text>
        <Text style={[s.muted, { marginBottom: 12 }]}>
          Paciente: {data.patientName} · Elaborado el {fdate(data.createdAt)}
          {data.startDate ? ` · Inicio: ${fdate(data.startDate)}` : ""} · {data.days} {data.days === 1 ? "día" : "días"}
        </Text>

        {data.targets && (
          <View style={[s.box, { flexDirection: "row", justifyContent: "space-between" }]}>
            {(
              [
                ["Energía", `${nf(data.targets.kcal, 0)} kcal`],
                ["Proteínas", `${nf(data.targets.protein, 0)} g`],
                ["Hidratos", `${nf(data.targets.carbs, 0)} g`],
                ["Grasas", `${nf(data.targets.fat, 0)} g`],
                ["Fibra", `${nf(data.targets.fiber, 0)} g`],
                ["Agua", `${nf(data.targets.water)} l`],
              ] as const
            ).map(([l, v]) => (
              <View key={l}>
                <Text style={{ fontSize: 7.5, color: C.muted }}>{l}</Text>
                <Text style={[s.bold, { fontSize: 11 }]}>{v}</Text>
              </View>
            ))}
          </View>
        )}

        {sections.menu &&
          days.map((d) => {
            const meals = data.meals.filter((m) => m.day === d);
            const tot = meals.flatMap((m) => m.items).reduce((a, i) => ({ k: a.k + i.kcal, p: a.p + i.protein, c: a.c + i.carbs, f: a.f + i.fat }), { k: 0, p: 0, c: 0, f: 0 });
            return (
              <View key={d} break={d > 0} wrap>
                <Text style={s.h2}>Día {d + 1}</Text>
                {meals.map((m, idx) => (
                  <View key={idx} style={{ marginBottom: 8 }} wrap={false}>
                    <View style={[s.row, { justifyContent: "space-between", backgroundColor: C.bg, paddingVertical: 4, paddingHorizontal: 4, borderRadius: 3 }]}>
                      <Text style={s.bold}>
                        {m.label}
                        {m.time ? ` · ${m.time}` : ""} <Text style={{ fontFamily: "Helvetica", color: C.soft }}>{m.title && m.title !== m.label ? `· ${m.title}` : ""}</Text>
                      </Text>
                      <Text style={s.muted}>{nf(m.items.reduce((a, i) => a + i.kcal, 0), 0)} kcal</Text>
                    </View>
                    <View style={s.row}>
                      <Text style={[s.th, { width: COLS.name }]}>Alimento</Text>
                      <Text style={[s.th, s.num, { width: COLS.grams }]}>Cantidad</Text>
                      <Text style={[s.th, s.num, { width: COLS.kcal }]}>kcal</Text>
                      <Text style={[s.th, s.num, { width: COLS.p }]}>Prot.</Text>
                      <Text style={[s.th, s.num, { width: COLS.c }]}>Hidr.</Text>
                      <Text style={[s.th, s.num, { width: COLS.f }]}>Grasas</Text>
                    </View>
                    {m.items.map((i, k) => (
                      <View key={k} style={s.row}>
                        <Text style={[s.td, { width: COLS.name }]}>
                          {i.name}
                          {i.note ? <Text style={{ color: C.muted }}> · {i.note}</Text> : null}
                        </Text>
                        <Text style={[s.td, s.num, { width: COLS.grams }]}>{i.qty}</Text>
                        <Text style={[s.td, s.num, { width: COLS.kcal }]}>{nf(i.kcal, 0)}</Text>
                        <Text style={[s.td, s.num, { width: COLS.p }]}>{nf(i.protein)}</Text>
                        <Text style={[s.td, s.num, { width: COLS.c }]}>{nf(i.carbs)}</Text>
                        <Text style={[s.td, s.num, { width: COLS.f }]}>{nf(i.fat)}</Text>
                      </View>
                    ))}
                  </View>
                ))}
                <Text style={[s.bold, { textAlign: "right", marginTop: 2 }]}>
                  Total del día: {nf(tot.k, 0)} kcal · P {nf(tot.p, 0)} g · H {nf(tot.c, 0)} g · G {nf(tot.f, 0)} g
                </Text>
              </View>
            );
          })}

        {sections.recomendaciones && hasRecs && (
          <View break={sections.menu}>
            <Text style={s.h2}>Recomendaciones</Text>
            {r.hidratacion ? (
              <View style={s.box}>
                <Text style={s.h3}>Hidratación</Text>
                <Text>{r.hidratacion}</Text>
              </View>
            ) : null}
            {r.habitos.length > 0 && (
              <View style={s.box}>
                <Text style={s.h3}>Hábitos</Text>
                <Bullets items={r.habitos} />
              </View>
            )}
            {r.organizacion.length > 0 && (
              <View style={s.box}>
                <Text style={s.h3}>Organización</Text>
                <Bullets items={r.organizacion} />
              </View>
            )}
            {r.suplementacion.length > 0 && (
              <View style={s.box}>
                <Text style={s.h3}>Suplementación indicada por tu nutricionista</Text>
                <Bullets items={r.suplementacion.map((x) => `${x.nombre}: ${x.motivo}`)} />
              </View>
            )}
            {r.observaciones ? (
              <View style={s.box}>
                <Text style={s.h3}>Observaciones</Text>
                <Text>{r.observaciones}</Text>
              </View>
            ) : null}
          </View>
        )}

        {sections.compra &&
          shopping.map((block, bi) => (
            <View key={block.label} break={bi > 0 || sections.menu || (sections.recomendaciones && hasRecs)}>
              <Text style={s.h2}>
                Lista de la compra · {periodLabel(period)}
                {shopping.length > 1 ? ` · ${block.label}` : ""}
              </Text>
              <Text style={[s.muted, { marginBottom: 8 }]}>
                Cantidades totales en crudo{block.repeated ? `; el plan de ${data.days} ${data.days === 1 ? "día" : "días"} se repite hasta cubrir el periodo` : ""}.
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {block.groups.map((g) => (
                  <View key={g.category} style={[s.box, { width: "48%" }]} wrap={false}>
                    <Text style={s.h3}>{g.category}</Text>
                    {g.items.map((i) => (
                      <View key={i.name} style={[s.row, { justifyContent: "space-between", marginBottom: 1.5 }]}>
                        <View style={s.row}>
                          <View style={{ width: 7, height: 7, borderWidth: 0.6, borderColor: C.muted, marginRight: 5, marginTop: 1.5 }} />
                          <Text>{i.name}</Text>
                        </View>
                        <Text style={s.muted}>{i.qty}</Text>
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            </View>
          ))}

        <Text style={{ marginTop: 16, fontSize: 7, color: C.faint }}>
          Plan elaborado y aprobado por {data.branding.professionalName ?? "tu nutricionista"}. Valores nutricionales calculados con USDA SR28, tabla Ciqual (Anses) y
          alimentos de la consulta; hidratos disponibles (sin fibra). Documento personal y confidencial.
        </Text>
        <Footer branding={data.branding} />
      </Page>
    </Document>
  );
}
