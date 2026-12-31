/**
 * Open a trip file (D104) into this account (D135): the way a trip kept in a browser moves online.
 * It's always added as a new trip with ids of its own, so nothing already here is touched, and a
 * trip that couldn't be put in whole is taken out again.
 */
import { withNewIds } from "@/domain/trip-file-ids";
import { readTripFile, type TripFile } from "@/domain/trip-file";
import type { TripBundle } from "@/domain/types";
import { RepoError } from "../types";
import { budgetMethods } from "./budget";
import { checklistMethods } from "./checklists";
import { check, db, fail, rows, signedInId, userId } from "./client";
import { itemRow, newTripPayload, reservationRow } from "./mappers";

const BUCKET = "attachments";

export async function checkTripFile(raw: string): Promise<{ file: TripFile; replaces: null } | null> {
  const file = readTripFile(raw, await signedInId());
  return file && { file, replaces: null };
}

/** The new trip's id. */
export async function openTripFile(f: TripFile): Promise<string> {
  const uid = await userId();
  const c = db();
  const { bundle, journal, files } = withNewIds(f, () => crypto.randomUUID());
  const mine = bundle.members.find((m) => m.userId === uid)!;
  // the others join when they accept an invite, as on any trip; whoever opens the file owns it
  const people = bundle.members.map((m) =>
    m === mine ? { ...m, role: "owner" as const } : { ...m, userId: null, status: "pending" as const, role: m.role === "viewer" ? ("viewer" as const) : ("editor" as const) });
  const id = check(await c.rpc("create_trip", { p: newTripPayload({ ...bundle, members: people }) }));
  if (!id) throw new RepoError("invalid", "The trip couldn't be created.");
  try {
    const [me] = rows(await c.from("trip_members").select("id").eq("trip_id", id).eq("user_id", uid));
    await fill({ ...bundle, trip: { ...bundle.trip, id } }, journal, files, (m) => (m === mine.id ? me.id : m), uid);
    return id;
  } catch (e) {
    const paths = Object.keys(files);
    if (paths.length) await c.storage.from(BUCKET).remove(paths);
    await c.from("trips").delete().eq("id", id);
    throw e;
  }
}

async function fill(b: TripBundle, j: TripFile["journal"], files: TripFile["files"], member: (id: string) => string, uid: string) {
  const c = db();
  const id = b.trip.id;
  fail((await c.from("trips").update({
    home_rate: b.trip.homeRate, home_rate_date: b.trip.homeRateDate, budget_amount: b.trip.budgetAmount,
  }).eq("id", id)).error);
  await Promise.all([
    ...b.days.map(async (d) => fail((await c.from("days").update({
      title: d.title, colour: d.colour, timezone: d.timezone, collapsed: d.collapsed, hidden_on_map: d.hiddenOnMap,
    }).eq("id", d.id)).error)),
    ...b.plans.filter((p) => p.hiddenOnMap).map(async (p) => fail((await c.from("day_plans").update({ hidden_on_map: true }).eq("id", p.id)).error)),
  ]);
  if (b.reservations.length) fail((await c.from("reservations").insert(b.reservations.map(reservationRow))).error);
  if (b.items.length) fail((await c.from("items").insert(b.items.map(itemRow))).error);
  for (const l of b.checklists) {
    await checklistMethods.saveChecklist(l);
    await Promise.all(l.items.map((i) => checklistMethods.saveChecklistItem(id, l.id, { ...i, assigneeId: i.assigneeId && member(i.assigneeId) })));
  }
  await Promise.all(b.expenses.map((e) =>
    budgetMethods.saveExpense({ ...e, paidBy: member(e.paidBy), shares: e.shares.map((s) => ({ ...s, memberId: member(s.memberId) })) })));
  for (const s of b.settlements) await budgetMethods.addSettlement({ ...s, fromMember: member(s.fromMember), toMember: member(s.toMember) });
  // only your own words: nobody can write in someone else's name
  const comments = b.comments.filter((x) => x.authorId === uid && (x.itemId || x.dayId));
  if (comments.length)
    fail((await c.from("comments").insert(comments.map((x) => ({
      id: x.id, trip_id: id, item_id: x.itemId, day_id: x.dayId, body: x.body, mentions: x.mentions.filter((m) => m === uid), created_at: x.createdAt,
    })))).error);

  const upload = async (path: string) => {
    const file = await (await fetch(files[path])).blob();
    const { error } = await c.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
    if (error) throw new RepoError("invalid", error.message);
  };
  for (const a of b.attachments.filter((x) => files[x.path])) {
    await upload(a.path);
    fail((await c.from("attachments").insert({
      id: a.id, trip_id: id, reservation_id: a.reservationId, item_id: a.itemId, name: a.name, path: a.path, mime: a.mime, size: a.size, created_at: a.createdAt,
    })).error);
  }
  if (j.entries.length)
    fail((await c.from("journal_entries").insert(j.entries.map((e) => ({ id: e.id, trip_id: id, day_id: e.dayId, body: e.body, updated_at: e.updatedAt })))).error);
  for (const p of j.photos.filter((x) => files[x.path])) {
    await upload(p.path);
    fail((await c.from("journal_photos").insert({
      id: p.id, trip_id: id, day_id: p.dayId, item_id: p.itemId, storage_path: p.path, width: p.width, height: p.height, caption: p.caption, created_at: p.createdAt,
    })).error);
  }
}
