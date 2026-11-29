import { Document, Page, Polyline, Circle, Line, Svg, Text, View } from "@react-pdf/renderer";
import { C, fdate, Footer, Header, nf, s } from "./shared";
import type { EvolutionPdfData } from "./types";

function WeightChart({ points }: { points: Array<{ date: string; value: number }> }) {
  if (points.length < 2) return null;
  const W = 500;
  const H = 140;
  const pad = 24;
  const vals = points.map((p) => p.value);
  const min = Math.floor(Math.min(...vals) - 1);
  const max = Math.ceil(Math.max(...vals) + 1);
  const x = (i: number) => pad + (i * (W - pad * 2)) / (points.length - 1);
  const y = (v: number) => H - pad - ((v - min) / (max - min || 1)) * (H - pad * 2);
  const pts = points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ");
  return (
    <View style={[s.box, { paddingBottom: 4 }]}>
      <Text style={s.h3}>Evolución del peso (kg)</Text>
      <Svg width={W} height={H}>
        {[min, (min + max) / 2, max].map((v) => (
          <Line key={v} x1={pad} y1={y(v)} x2={W - pad} y2={y(v)} stroke={C.line} strokeWidth={0.5} />
        ))}
        <Polyline points={pts} fill="none" stroke="#2f8a52" strokeWidth={1.5} />
        {points.map((p, i) => (
          <Circle key={i} cx={x(i)} cy={y(p.value)} r={2.5} fill="#2f8a52" />
        ))}
      </Svg>
      <View style={[s.row, { justifyContent: "space-between", fontSize: 7, color: C.muted }]}>
        <Text>
          {fdate(points[0].date)} · {nf(points[0].value)} kg
        </Text>
        <Text>
          {fdate(points[points.length - 1].date)} · {nf(points[points.length - 1].value)} kg
        </Text>
      </View>
    </View>
  );
}

export function EvolutionDocument({ data }: { data: EvolutionPdfData }) {
  const rows = data.rows;
  const first = rows[0];
  const last = rows[rows.length - 1];
  const delta = (k: keyof (typeof rows)[number]) => {
    const a = rows.find((r) => r[k] != null)?.[k] as number | undefined;
    const b = [...rows].reverse().find((r) => r[k] != null)?.[k] as number | undefined;
    return a != null && b != null ? b - a : null;
  };
  const cols = ["Fecha", "Peso", "IMC", "% grasa", "M. muscular", "Cintura", "Cadera"];
  const widths = ["22%", "13%", "13%", "13%", "13%", "13%", "13%"];

  return (
    <Document title={`Resumen de evolución · ${data.patientName}`} creator="NutriLife" language="es">
      <Page size="A4" style={s.page}>
        <Header branding={data.branding} right={`${data.patientName}\n${fdate(data.createdAt)}`} />
        <Text style={s.h1}>Resumen de evolución</Text>
        <Text style={[s.muted, { marginBottom: 10 }]}>
          {data.patientName} · {data.patientMeta}
          {first && last ? ` · Del ${fdate(first.date)} al ${fdate(last.date)}` : ""}
        </Text>
        {data.goals.length > 0 && (
          <View style={[s.row, { flexWrap: "wrap", marginBottom: 6 }]}>
            {data.goals.map((g) => (
              <Text key={g} style={s.chip}>
                {g}
              </Text>
            ))}
          </View>
        )}
        {rows.length === 0 ? (
          <Text style={s.muted}>Sin mediciones registradas.</Text>
        ) : (
          <>
            <View style={[s.box, { flexDirection: "row", justifyContent: "space-between" }]}>
              {(
                [
                  ["Cambio de peso", delta("weight"), "kg"],
                  ["Cambio de IMC", delta("bmi"), ""],
                  ["Cambio de grasa", delta("fat"), "%"],
                  ["Cambio de cintura", delta("waist"), "cm"],
                ] as const
              ).map(([l, d, u]) => (
                <View key={l}>
                  <Text style={{ fontSize: 7.5, color: C.muted }}>{l}</Text>
                  <Text style={[s.bold, { fontSize: 12 }]}>{d === null ? "—" : `${d > 0 ? "+" : ""}${nf(d)} ${u}`}</Text>
                </View>
              ))}
            </View>
            <WeightChart points={rows.filter((r) => r.weight != null).map((r) => ({ date: r.date, value: r.weight! }))} />
            <Text style={s.h2}>Mediciones</Text>
            <View style={s.row}>
              {cols.map((c, i) => (
                <Text key={c} style={[s.th, i > 0 ? s.num : {}, { width: widths[i] }]}>
                  {c}
                </Text>
              ))}
            </View>
            {rows.map((r, idx) => (
              <View key={idx} style={s.row} wrap={false}>
                <Text style={[s.td, { width: widths[0] }]}>{fdate(r.date)}</Text>
                {[r.weight, r.bmi, r.fat, r.muscle, r.waist, r.hip].map((v, i) => (
                  <Text key={i} style={[s.td, s.num, { width: widths[i + 1] }]}>
                    {nf(v)}
                  </Text>
                ))}
              </View>
            ))}
          </>
        )}
        {data.notes ? (
          <View style={[s.box, { marginTop: 12 }]}>
            <Text style={s.h3}>Observaciones del profesional</Text>
            <Text>{data.notes}</Text>
          </View>
        ) : null}
        <Footer branding={data.branding} />
      </Page>
    </Document>
  );
}
