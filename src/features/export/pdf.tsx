/**
 * PDF export (M10, D11): built in the browser with @react-pdf/renderer (loaded only when asked
 * for). Cover with the bookings, then each day with its numbered stops in the day's colour.
 * Pretendard is served from /fonts so Korean names print. Static day maps are not drawn yet.
 */
import type { TripView } from "@/features/planner/derive";
import { fmtDateRange, fmtDay } from "@/lib/format";
import { textOn } from "@/lib/colour";

export interface PdfText {
  days: (n: number) => string;
  stops: (n: number) => string;
  bookings: string;
  day: (n: number) => string;
  plan: (label: string, title: string) => string;
  noStops: string;
  page: (n: number, of: number) => string;
  booking: (title: string, when: string) => string;
}

/** "2026-12-26T17:25" → "Sat 26 Dec 17:25" */
const when = (local: string) => `${fmtDay(local.slice(0, 10))} ${local.slice(11, 16)}`.trim();

export async function tripPdf(v: TripView, t: PdfText, origin = window.location.origin): Promise<Blob> {
  const { Document, Font, Page, StyleSheet, Text, View, pdf } = await import("@react-pdf/renderer");
  Font.register({
    family: "Pretendard",
    fonts: [
      { src: `${origin}/fonts/Pretendard-Regular.otf` },
      { src: `${origin}/fonts/Pretendard-Bold.otf`, fontWeight: 700 },
    ],
  });
  Font.registerHyphenationCallback((w) => [w]);
  const s = StyleSheet.create({
    page: { fontFamily: "Pretendard", fontSize: 10, padding: 36, paddingBottom: 48, color: "#0b1220" },
    title: { fontSize: 24, fontWeight: 700 },
    sub: { fontSize: 11, color: "#5b6475", marginTop: 4 },
    h2: { fontSize: 14, fontWeight: 700, marginTop: 18, marginBottom: 6 },
    dayHead: { flexDirection: "row", alignItems: "center", marginTop: 14, marginBottom: 4 },
    swatch: { width: 10, height: 10, borderRadius: 5, marginRight: 6 },
    dayTitle: { fontSize: 13, fontWeight: 700 },
    plan: { fontSize: 10.5, fontWeight: 700, marginTop: 6, marginBottom: 2, color: "#5b6475" },
    row: { flexDirection: "row", paddingVertical: 3, borderBottomWidth: 0.5, borderBottomColor: "#e3e6ec" },
    badge: { width: 22, height: 14, borderRadius: 7, fontSize: 8, fontWeight: 700, textAlign: "center", paddingTop: 2, marginRight: 6 },
    time: { width: 36, color: "#5b6475" },
    body: { flex: 1 },
    name: { fontWeight: 700 },
    small: { fontSize: 8.5, color: "#5b6475", marginTop: 1 },
    footer: { position: "absolute", bottom: 20, left: 36, right: 36, fontSize: 8, color: "#8a93a3", textAlign: "right" },
  });
  const trip = v.bundle.trip;
  const doc = (
    <Document title={trip.title} author="A2B">
      <Page size="A4" style={s.page} wrap>
        <Text style={s.title}>{trip.title}</Text>
        <Text style={s.sub}>
          {[trip.destinationLabel, fmtDateRange(trip.startDate, trip.endDate), t.days(v.days.length), t.stops(v.stopCount)].filter(Boolean).join(" · ")}
        </Text>
        {v.reservations.length > 0 && (
          <View>
            <Text style={s.h2}>{t.bookings}</Text>
            {v.reservations.map((r) => (
              <Text key={r.id} style={{ marginBottom: 3 }}>
                {t.booking(r.title, [r.startAt, r.endAt].filter((x): x is string => !!x).map(when).join(" → "))}
                {r.confirmationNo ? `  ·  ${r.confirmationNo}` : ""}
              </Text>
            ))}
          </View>
        )}
        {v.days.map((d) => (
          <View key={d.day.id} wrap={false} style={{ marginTop: 4 }}>
            <View style={s.dayHead}>
              <View style={[s.swatch, { backgroundColor: d.colour }]} />
              <Text style={s.dayTitle}>
                {t.day(d.n)}
                {d.date ? `  ${fmtDay(d.date)}` : ""}
                {d.day.title ? `  ·  ${d.day.title}` : ""}
              </Text>
            </View>
            {d.plans.map((p) => (
              <View key={p.plan.id}>
                {d.plans.length > 1 && <Text style={s.plan}>{t.plan(p.plan.label, p.plan.title)}</Text>}
                {p.items.length === 0 && <Text style={s.small}>{t.noStops}</Text>}
                {p.items.map((i) => (
                  <View key={i.id} style={s.row}>
                    {p.labels.get(i.id) ? (
                      <Text style={[s.badge, { backgroundColor: d.colour, color: textOn(d.colour) }]}>{p.labels.get(i.id)}</Text>
                    ) : (
                      <View style={[s.badge, { backgroundColor: "transparent" }]} />
                    )}
                    <Text style={s.time}>{i.startTime ?? ""}</Text>
                    <View style={s.body}>
                      <Text style={s.name}>{i.name}</Text>
                      {(i.address || i.notes) && <Text style={s.small}>{[i.address, i.notes].filter(Boolean).join(" · ")}</Text>}
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </View>
        ))}
        <Text style={s.footer} render={({ pageNumber, totalPages }) => t.page(pageNumber, totalPages)} fixed />
      </Page>
    </Document>
  );
  return pdf(doc).toBlob();
}
