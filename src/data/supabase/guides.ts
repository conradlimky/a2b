/** Supabase guides: published by `publish_guide` (the database builds the content); anyone can read them. */
import type { Guide, GuideContent, GuideSummary } from "@/domain/guides";
import { DEMO_GUIDES } from "@/seed/guides";
import type { TripRepository } from "../types";
import { db, fail, rows } from "./client";
import type { Database } from "./database.types";

type Methods = Pick<TripRepository, "publishGuide" | "unpublishGuide" | "guideForTrip" | "listGuides" | "getGuide">;
type Row = Database["public"]["Tables"]["guides"]["Row"];

const SUMMARY = "id, slug, title, destination_label, city_pack, author_name, summary, day_count, stop_count, published_at";
const toSummary = (r: Pick<Row, "id" | "slug" | "title" | "destination_label" | "city_pack" | "author_name" | "summary" | "day_count" | "stop_count" | "published_at">): GuideSummary => ({
  id: r.id, slug: r.slug, title: r.title, destinationLabel: r.destination_label, cityPack: r.city_pack, authorName: r.author_name,
  summary: r.summary, dayCount: r.day_count, stopCount: r.stop_count, publishedAt: r.published_at,
});

/** A2B's own sample guide comes with the app, not the database (a seeded copy of it gives way). */
const ours = (): GuideSummary[] => DEMO_GUIDES.map(({ id, slug, title, destinationLabel, cityPack, authorName, summary, dayCount, stopCount, publishedAt, season }) =>
  ({ id, slug, title, destinationLabel, cityPack, authorName, summary, dayCount, stopCount, publishedAt, season }));

export const guideMethods: Methods = {
  async publishGuide(tripId, summary) {
    const { data, error } = await db().rpc("publish_guide", { p_trip: tripId, p_summary: summary });
    fail(error);
    return data as string;
  },
  async unpublishGuide(tripId) {
    fail((await db().rpc("unpublish_guide", { p_trip: tripId })).error);
  },
  async guideForTrip(tripId) {
    const r = await db().from("guides").select(SUMMARY).eq("trip_id", tripId).maybeSingle();
    fail(r.error);
    return r.data ? toSummary(r.data) : null;
  },
  async listGuides() {
    const published = rows(await db().from("guides").select(SUMMARY).order("published_at", { ascending: false }).limit(100)).map(toSummary);
    return [...published.filter((g) => !DEMO_GUIDES.some((d) => d.slug === g.slug)), ...ours()];
  },
  async getGuide(slug) {
    const own = DEMO_GUIDES.find((g) => g.slug === slug);
    if (own) return { ...ours().find((g) => g.slug === slug)!, tripId: null, content: own.content };
    const r = await db().from("guides").select(`${SUMMARY}, trip_id, content`).eq("slug", slug).maybeSingle();
    fail(r.error);
    if (!r.data) return null;
    const g: Guide = { ...toSummary(r.data), tripId: r.data.trip_id, content: r.data.content as unknown as GuideContent };
    return g;
  },
};
