/** Fixture guides: the same allow-listed snapshot the database builds (`buildGuideContent`). */
import { buildGuideContent, guideSlug, guideStopCount, type GuideSummary } from "@/domain/guides";
import { DEMO_GUIDES } from "@/seed/guides";
import { RepoError, type TripRepository } from "../types";
import { me, tripFor } from "./access";
import { load, save, type StoredGuide } from "./store";

type Methods = Pick<TripRepository, "publishGuide" | "unpublishGuide" | "guideForTrip" | "listGuides" | "getGuide">;

const all = () => load().guides ?? DEMO_GUIDES;
const summary = (g: StoredGuide): GuideSummary => ({
  id: g.id, slug: g.slug, title: g.title, destinationLabel: g.destinationLabel, cityPack: g.cityPack, authorName: g.authorName,
  summary: g.summary, dayCount: g.dayCount, stopCount: g.stopCount, publishedAt: g.publishedAt, season: g.season,
});

export const guideMethods: Methods = {
  async publishGuide(tripId, text) {
    const s = load();
    const { b } = tripFor(s, tripId, "owner");
    if (text.length > 500) throw new RepoError("invalid", "Keep the summary under 500 characters.");
    const u = me(s);
    const content = buildGuideContent(b);
    if (!content.days.some((d) => d.plans.some((p) => p.stops.length))) throw new RepoError("invalid", "Add some stops before publishing a guide.");
    const old = all().find((g) => g.tripId === tripId);
    const g: StoredGuide = {
      id: old?.id ?? crypto.randomUUID(),
      slug: old?.slug ?? guideSlug(b.trip.title, crypto.randomUUID().slice(0, 6)),
      tripId,
      authorId: u.id,
      authorName: b.members.find((m) => m.userId === u.id)?.displayName || u.name,
      title: b.trip.title,
      destinationLabel: b.trip.destinationLabel,
      cityPack: b.trip.cityPack,
      summary: text.trim(),
      dayCount: content.days.length,
      stopCount: guideStopCount(content),
      publishedAt: old?.publishedAt ?? new Date().toISOString(),
      content,
    };
    save({ ...s, guides: [g, ...all().filter((x) => x.id !== g.id)] });
    return g.slug;
  },
  async unpublishGuide(tripId) {
    const s = load();
    tripFor(s, tripId, "owner");
    save({ ...s, guides: all().filter((g) => g.tripId !== tripId) });
  },
  async guideForTrip(tripId) {
    tripFor(load(), tripId, "viewer");
    const g = all().find((x) => x.tripId === tripId);
    return g ? summary(g) : null;
  },
  async listGuides() {
    return [...all()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).map(summary);
  },
  async getGuide(slug) {
    const g = all().find((x) => x.slug === slug);
    if (!g) return null;
    return { ...summary(g), tripId: g.tripId, content: g.content };
  },
};
