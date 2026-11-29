import { Image, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { Branding } from "./types";

export const C = { ink: "#141417", soft: "#3d3d44", muted: "#6e6e78", faint: "#9b9ba4", line: "#e6e6e9", bg: "#f8f8f9", accent: "#356e4e", accentBg: "#f2f7f4" };

export const s = StyleSheet.create({
  page: { paddingTop: 72, paddingBottom: 56, paddingHorizontal: 40, fontFamily: "Helvetica", fontSize: 9, color: C.ink, lineHeight: 1.35 },
  header: { position: "absolute", top: 24, left: 40, right: 40, flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderBottomWidth: 0.5, borderBottomColor: C.line, paddingBottom: 8 },
  brand: { flexDirection: "row", alignItems: "center", gap: 8 },
  logo: { width: 28, height: 28, objectFit: "contain" },
  brandName: { fontSize: 11, fontFamily: "Helvetica-Bold" },
  brandSub: { fontSize: 7.5, color: C.muted },
  headerRight: { textAlign: "right", fontSize: 8, color: C.muted },
  footer: { position: "absolute", bottom: 24, left: 40, right: 40, flexDirection: "row", justifyContent: "space-between", fontSize: 7, color: C.faint, borderTopWidth: 0.5, borderTopColor: C.line, paddingTop: 6 },
  h1: { fontSize: 18, fontFamily: "Helvetica-Bold", lineHeight: 1.25, marginBottom: 8 },
  h2: { fontSize: 12, fontFamily: "Helvetica-Bold", marginTop: 16, marginBottom: 6 },
  h3: { fontSize: 10, fontFamily: "Helvetica-Bold", marginBottom: 3 },
  muted: { color: C.muted },
  box: { borderWidth: 0.5, borderColor: C.line, borderRadius: 4, padding: 10, marginBottom: 8 },
  row: { flexDirection: "row" },
  th: { fontSize: 7.5, color: C.muted, paddingVertical: 4, paddingHorizontal: 4, borderBottomWidth: 0.5, borderBottomColor: C.line },
  td: { paddingVertical: 3, paddingHorizontal: 4, borderBottomWidth: 0.5, borderBottomColor: C.bg },
  num: { textAlign: "right" },
  bold: { fontFamily: "Helvetica-Bold" },
  chip: { fontSize: 7.5, color: C.accent, backgroundColor: C.accentBg, borderRadius: 3, paddingVertical: 2, paddingHorizontal: 5, marginRight: 4, marginBottom: 4 },
  bullet: { flexDirection: "row", marginBottom: 2 },
});

export function nf(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return n.toLocaleString("es-ES", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

export function fdate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  return d.toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });
}

export function Header({ branding, right }: { branding: Branding; right: string }) {
  return (
    <View style={s.header} fixed>
      <View style={s.brand}>
        {branding.logoUrl ? (
          // eslint-disable-next-line jsx-a11y/alt-text
          <Image src={branding.logoUrl} style={s.logo} />
        ) : null}
        <View>
          <Text style={s.brandName}>{branding.clinicName}</Text>
          <Text style={s.brandSub}>
            {[branding.professionalName, branding.professionalId ? `Nº col. ${branding.professionalId}` : null].filter(Boolean).join(" · ")}
          </Text>
        </View>
      </View>
      <Text style={s.headerRight}>{right}</Text>
    </View>
  );
}

export function Footer({ branding }: { branding: Branding }) {
  return (
    <View style={s.footer} fixed>
      <Text>{[branding.phone, branding.email, branding.address].filter(Boolean).join(" · ") || "Documento personal y confidencial"}</Text>
      <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
    </View>
  );
}

export function Bullets({ items }: { items: string[] }) {
  return (
    <View>
      {items.map((t, i) => (
        <View key={i} style={s.bullet}>
          <Text style={{ width: 10 }}>•</Text>
          <Text style={{ flex: 1 }}>{t}</Text>
        </View>
      ))}
    </View>
  );
}
