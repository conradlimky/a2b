/** Supabase journal: entries and photo rows under RLS, photos in the private attachments bucket, public link via the server. */
import { MAX_ENTRY_CHARS, type JournalEntry, type JournalPhoto, type PublicJournal } from "@/domain/journal";
import { RepoError, type TripRepository } from "../types";
import { db, fail, rows } from "./client";

type Methods = Pick<
  TripRepository,
  "getJournal" | "saveJournalEntry" | "addJournalPhoto" | "journalPhotoUrl" | "deleteJournalPhoto" | "updateJournalPhoto" | "setJournalSharing" | "getPublicJournal"
>;

const BUCKET = "attachments";

export const journalMethods: Methods = {
  async getJournal(tripId) {
    const c = db();
    const [e, p, l] = await Promise.all([
      c.from("journal_entries").select("id, trip_id, day_id, body, updated_at").eq("trip_id", tripId),
      c.from("journal_photos").select("*").eq("trip_id", tripId).order("created_at"),
      c.from("journal_links").select("token").eq("trip_id", tripId).maybeSingle(),
    ]);
    fail(e.error);
    fail(p.error);
    fail(l.error);
    return {
      entries: (e.data ?? []).map((r): JournalEntry => ({ id: r.id, tripId: r.trip_id, dayId: r.day_id, body: r.body, updatedAt: r.updated_at })),
      photos: (p.data ?? []).map((r): JournalPhoto => ({
        id: r.id, tripId: r.trip_id, dayId: r.day_id, itemId: r.item_id, path: r.storage_path, width: r.width, height: r.height, caption: r.caption, createdAt: r.created_at,
      })),
      shareToken: l.data?.token ?? null,
    };
  },
  async saveJournalEntry(tripId, dayId, body) {
    if (body.length > MAX_ENTRY_CHARS) throw new RepoError("invalid", "Journal entries are up to 20,000 characters.");
    const c = db();
    if (!body.trim()) return fail((await c.from("journal_entries").delete().eq("trip_id", tripId).eq("day_id", dayId)).error);
    fail((await c.from("journal_entries").upsert({ trip_id: tripId, day_id: dayId, body, updated_at: new Date().toISOString() }, { onConflict: "day_id" })).error);
  },
  async addJournalPhoto(tripId, dayId, itemId, image, size) {
    const c = db();
    const id = crypto.randomUUID();
    const path = `${tripId}/journal/${id}.jpg`;
    const up = await c.storage.from(BUCKET).upload(path, image, { contentType: image.type, upsert: false });
    if (up.error) throw new RepoError("forbidden", up.error.message);
    const r = await c.from("journal_photos")
      .insert({ id, trip_id: tripId, day_id: dayId, item_id: itemId, storage_path: path, width: size.width, height: size.height })
      .select("*").single();
    if (r.error) {
      await c.storage.from(BUCKET).remove([path]);
      fail(r.error);
    }
    const x = r.data!;
    return { id: x.id, tripId: x.trip_id, dayId: x.day_id, itemId: x.item_id, path: x.storage_path, width: x.width, height: x.height, caption: x.caption, createdAt: x.created_at };
  },
  async journalPhotoUrl(p) {
    const { data, error } = await db().storage.from(BUCKET).createSignedUrl(p.path, 3600);
    if (error || !data) throw new RepoError("not_found", error?.message ?? "That photo is gone.");
    return data.signedUrl;
  },
  async deleteJournalPhoto(tripId, id) {
    const c = db();
    const done = rows(await c.from("journal_photos").delete().eq("trip_id", tripId).eq("id", id).select("storage_path")) as { storage_path: string }[];
    if (done[0]) await c.storage.from(BUCKET).remove([done[0].storage_path]);
  },
  async updateJournalPhoto(tripId, id, patch) {
    const row: { caption?: string; item_id?: string | null; day_id?: string } = {};
    if (patch.caption != null) row.caption = patch.caption;
    if (patch.itemId !== undefined) row.item_id = patch.itemId;
    if (patch.dayId) row.day_id = patch.dayId;
    const done = rows(await db().from("journal_photos").update(row).eq("trip_id", tripId).eq("id", id).select("id"));
    if (!done.length) throw new RepoError("not_found", "That photo is gone, or you can't change it.");
  },
  async setJournalSharing(tripId, on) {
    const { data, error } = await db().rpc("set_journal_sharing", { p_trip: tripId, p_on: on });
    fail(error);
    return (data as string | null) ?? null;
  },
  async getPublicJournal(token) {
    // the server reads it with the secret key and signs the photo links (anon can't)
    const res = await fetch(`/api/journal/${encodeURIComponent(token)}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new RepoError("invalid", "Couldn't load the journal.");
    return (await res.json()) as PublicJournal;
  },
};
