/**
 * PDF export (M10, D11): built in the browser with @react-pdf/renderer (loaded only when asked
 * for). Cover with the bookings, then each day with its numbered stops in the day's colour.
 * Pretendard is served from /fonts so Korean names print. Each day with two or more located stops
 * gets a map of Plan A drawn as vectors (D94): no tiles, so nothing to fetch or license.
 */
import { clockText } from "@/lib/display";
import { plainText } from "@/lib/rich";
import type { DayView, TripView } from "@/features/planner/derive";
import { fmtDateRange, fmtDay } from "@/lib/format";
import { textOn } from "@/lib/colour";
import { fitPoints, fmtKm, pinGroups, scaleBar } from "@/lib/sketch";

const MAP = { w: 523, h: 150, pad: 18 };

/** Plan A's located stops with their labels, in order. */
export function mapStops(d: DayView) {
  const a = d.plans.find((p) => p.plan.isPrimary) ?? d.plans[0];
  if (!a) return [];
  return a.items
    .filter((i) => i.lat != null && i.lng != null)
    .map((i) => ({ lat: i.lat!, lng: i.lng!, label: a.labels.get(i.id) ?? "" }));
}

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
const when = (local: string) => `${fmtDay(local.slice(0, 10))} ${clockText(local.slice(11, 16))}`.trim();

export async function tripPdf(v: TripView, t: PdfText, origin = window.location.origin): Promise<Blob> {
  const { Circle, Document, Font, G, Line, Page, Polyline, Rect, StyleSheet, Svg, Text, View, pdf } = await import("@react-pdf/renderer");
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
    time: { width: 46, color: "#5b6475" },
    body: { flex: 1 },
    name: { fontWeight: 700 },
    small: { fontSize: 8.5, color: "#5b6475", marginTop: 1 },
    footer: { position: "absolute", bottom: 20, left: 36, right: 36, fontSize: 8, color: "#8a93a3", textAlign: "right" },
  });
  const dayMap = (d: DayView) => {
    const pts = mapStops(d);
    if (pts.length < 2) return null;
    const at = fitPoints(pts, MAP);
    const bar = scaleBar(pts, MAP, 110);
    const ink = textOn(d.colour);
    return (
      <Svg width={MAP.w} height={MAP.h} viewBox={`0 0 ${MAP.w} ${MAP.h}`} style={{ marginTop: 6, marginBottom: 4 }}>
        <Rect x={0} y={0} width={MAP.w} height={MAP.h} rx={6} fill="#f3f5f8" stroke="#e3e6ec" strokeWidth={0.75} />
        <Polyline points={pts.map((p) => `${at(p).x.toFixed(1)},${at(p).y.toFixed(1)}`).join(" ")} fill="none" stroke={d.colour} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {pinGroups(pts.map((p) => ({ ...at(p), label: p.label })), 15).map((g, k) => {
          const text = g.labels.join(", ");
          const one = text.length === 1;
          const w = one ? 15 : 6 + text.length * 4.4;
          return (
            <G key={k}>
              {one ? (
                <Circle cx={g.x} cy={g.y} r={7.5} fill={d.colour} stroke="#ffffff" strokeWidth={1.5} />
              ) : (
                <Rect x={g.x - w / 2} y={g.y - 7.5} width={w} height={15} rx={7.5} fill={d.colour} stroke="#ffffff" strokeWidth={1.5} />
              )}
              <Text x={g.x} y={g.y + 2.6} textAnchor="middle" style={{ fontSize: 7.5, fontWeight: 700, fontFamily: "Pretendard" }} fill={ink}>{text}</Text>
            </G>
          );
        })}
        {bar && (
          <G>
            <Line x1={10} y1={MAP.h - 10} x2={10 + bar.px} y2={MAP.h - 10} stroke="#5b6475" strokeWidth={1.25} />
            <Line x1={10} y1={MAP.h - 13} x2={10} y2={MAP.h - 7} stroke="#5b6475" strokeWidth={1.25} />
            <Line x1={10 + bar.px} y1={MAP.h - 13} x2={10 + bar.px} y2={MAP.h - 7} stroke="#5b6475" strokeWidth={1.25} />
            <Text x={14 + bar.px} y={MAP.h - 7.5} style={{ fontSize: 7, fontFamily: "Pretendard" }} fill="#5b6475">{fmtKm(bar.km)}</Text>
          </G>
        )}
      </Svg>
    );
  };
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
            {dayMap(d)}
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
                    <Text style={s.time}>{clockText(i.startTime)}</Text>
                    <View style={s.body}>
                      <Text style={s.name}>{i.name}</Text>
                      {(i.address || i.notes) && <Text style={s.small}>{[i.address, plainText(i.notes)].filter(Boolean).join(" · ")}</Text>}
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
