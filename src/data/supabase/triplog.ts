/**
 * Supabase Trip Log writes. Files go to the private "attachments" bucket under "<trip id>/"
 * (Storage policies check membership from that folder) and open through 5-minute signed URLs.
 */
import { attachmentPath, checkFile } from "@/domain/attachments";
import { RepoError, type TripRepository } from "../types";
import { db, fail, rows } from "./client";
import { itemPatchRow, itemRow, reservationRow, toAttachment } from "./mappers";

type TripLogMethods = Pick<
  TripRepository,
  "saveReservation" | "deleteReservation" | "addAttachment" | "attachmentUrl" | "renameAttachment" | "deleteAttachment"
>;

const BUCKET = "attachments";
const SIGNED_SECONDS = 300;
const PROBLEM = {
  type: "Only PDFs, images and text files can be attached.",
  size: "Files can be up to 10 MB.",
  empty: "That file is empty.",
};

export const tripLogMethods: TripLogMethods = {
  async saveReservation(r, sync) {
    const c = db();
    fail((await c.from("reservations").upsert(reservationRow(r))).error);
    if (sync.remove.length) fail((await c.from("items").delete().eq("trip_id", r.tripId).in("id", sync.remove)).error);
    for (const u of sync.update)
      fail((await c.from("items").update(itemPatchRow(u.patch)).eq("trip_id", r.tripId).eq("id", u.id)).error);
    if (sync.add.length) fail((await c.from("items").insert(sync.add.map(itemRow))).error);
  },
  async deleteReservation(tripId, id) {
    const c = db();
    const files = rows(await c.from("attachments").select("path").eq("trip_id", tripId).eq("reservation_id", id));
    const done = rows(await c.from("reservations").delete().eq("trip_id", tripId).eq("id", id).select("id"));
    if (!done.length) throw new RepoError("forbidden", "Only editors can change this trip.");
    // rows went with the booking (cascade); now the objects
    if (files.length) await c.storage.from(BUCKET).remove(files.map((f) => f.path));
  },
  async addAttachment(tripId, owner, file) {
    const problem = checkFile(file);
    if (problem) throw new RepoError("invalid", PROBLEM[problem]);
    const c = db();
    const id = crypto.randomUUID();
    const path = attachmentPath(tripId, id, file.name);
    const up = await c.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
    if (up.error) throw new RepoError("forbidden", up.error.message);
    const res = await c
      .from("attachments")
      .insert({
        id,
        trip_id: tripId,
        reservation_id: owner.reservationId ?? null,
        item_id: owner.itemId ?? null,
        name: file.name.slice(0, 200) || "file",
        path,
        mime: file.type,
        size: file.size,
      })
      .select("*")
      .single();
    if (res.error) {
      await c.storage.from(BUCKET).remove([path]);
      fail(res.error);
    }
    return toAttachment(res.data!);
  },
  async attachmentUrl(a) {
    const { data, error } = await db().storage.from(BUCKET).createSignedUrl(a.path, SIGNED_SECONDS);
    if (error || !data) throw new RepoError("not_found", error?.message ?? "That file is gone.");
    return data.signedUrl;
  },
  async renameAttachment(tripId, id, name) {
    const done = rows(await db().from("attachments").update({ name }).eq("trip_id", tripId).eq("id", id).select("id"));
    if (!done.length) throw new RepoError("forbidden", "Only editors can change this trip.");
  },
  async deleteAttachment(tripId, id) {
    const c = db();
    const done = rows(await c.from("attachments").delete().eq("trip_id", tripId).eq("id", id).select("path"));
    if (!done.length) throw new RepoError("forbidden", "Only editors can change this trip.");
    await c.storage.from(BUCKET).remove(done.map((d) => d.path));
  },
};
