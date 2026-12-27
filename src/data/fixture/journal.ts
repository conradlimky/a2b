/** Fixture journal: entries and photo records per trip in the state, photo files with the attachments. */
import { newShareToken } from "@/domain/share";
import { MAX_CAPTION_CHARS, MAX_ENTRY_CHARS, MAX_PHOTO_BYTES, publicJournal, type Journal, type JournalPhoto } from "@/domain/journal";
import { RepoError, type TripRepository } from "../types";
import { tripFor } from "./access";
import { dataUrl, files, putFiles } from "./files";
import { load, save, type FixtureState } from "./store";

type Methods = Pick<
  TripRepository,
  "getJournal" | "saveJournalEntry" | "addJournalPhoto" | "journalPhotoUrl" | "deleteJournalPhoto" | "updateJournalPhoto" | "setJournalSharing" | "getPublicJournal"
>;

const empty = (): Journal => ({ entries: [], photos: [], shareToken: null });
const of = (s: FixtureState, tripId: string) => s.journals?.[tripId] ?? empty();
const put = (s: FixtureState, tripId: string, j: Journal) => save({ ...s, journals: { ...s.journals, [tripId]: j } }, [tripId]);

export const journalMethods: Methods = {
  async getJournal(tripId) {
    const s = load();
    tripFor(s, tripId, "viewer");
    return of(s, tripId);
  },
  async saveJournalEntry(tripId, dayId, body) {
    const s = load();
    const { b } = tripFor(s, tripId, "editor");
    if (!b.days.some((d) => d.id === dayId)) throw new RepoError("not_found", "That day is gone.");
    if (body.length > MAX_ENTRY_CHARS) throw new RepoError("invalid", "Journal entries are up to 20,000 characters.");
    const j = of(s, tripId);
    const old = j.entries.find((e) => e.dayId === dayId);
    const entries = body.trim()
      ? [...j.entries.filter((e) => e.dayId !== dayId), { id: old?.id ?? crypto.randomUUID(), tripId, dayId, body, updatedAt: new Date().toISOString() }]
      : j.entries.filter((e) => e.dayId !== dayId);
    put(s, tripId, { ...j, entries });
  },
  async addJournalPhoto(tripId, dayId, itemId, image, size) {
    const s = load();
    const { b } = tripFor(s, tripId, "editor");
    if (!b.days.some((d) => d.id === dayId)) throw new RepoError("not_found", "That day is gone.");
    if (!/^image\/(jpeg|png|webp)$/.test(image.type)) throw new RepoError("invalid", "Photos are JPEG, PNG or WebP.");
    if (image.size > MAX_PHOTO_BYTES) throw new RepoError("invalid", "That photo is too large.");
    if (itemId && !b.items.some((i) => i.id === itemId)) throw new RepoError("not_found", "That stop is gone.");
    const id = crypto.randomUUID();
    const p: JournalPhoto = { id, tripId, dayId, itemId, path: `${tripId}/journal/${id}.jpg`, ...size, caption: "", createdAt: new Date().toISOString() };
    putFiles({ ...files(), [p.path]: await dataUrl(image) });
    const now = load();
    const j = of(now, tripId);
    put(now, tripId, { ...j, photos: [...j.photos, p] });
    return p;
  },
  async journalPhotoUrl(p) {
    const url = files()[p.path];
    if (!url) throw new RepoError("not_found", "That photo is no longer in this browser.");
    return url;
  },
  async deleteJournalPhoto(tripId, id) {
    const s = load();
    tripFor(s, tripId, "editor");
    const j = of(s, tripId);
    const p = j.photos.find((x) => x.id === id);
    if (!p) return;
    put(s, tripId, { ...j, photos: j.photos.filter((x) => x.id !== id) });
    const f = files();
    delete f[p.path];
    putFiles(f);
  },
  async updateJournalPhoto(tripId, id, patch) {
    const s = load();
    const { b } = tripFor(s, tripId, "editor");
    const j = of(s, tripId);
    if (!j.photos.some((x) => x.id === id)) throw new RepoError("not_found", "That photo is gone.");
    if (patch.caption != null && patch.caption.length > MAX_CAPTION_CHARS) throw new RepoError("invalid", "That caption is too long.");
    if (patch.itemId && !b.items.some((i) => i.id === patch.itemId)) throw new RepoError("not_found", "That stop is gone.");
    if (patch.dayId && !b.days.some((d) => d.id === patch.dayId)) throw new RepoError("not_found", "That day is gone.");
    put(s, tripId, { ...j, photos: j.photos.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  },
  async setJournalSharing(tripId, on) {
    const s = load();
    tripFor(s, tripId, "owner");
    const j = of(s, tripId);
    const token = on ? (j.shareToken ?? newShareToken()) : null;
    put(s, tripId, { ...j, shareToken: token });
    return token;
  },
  async getPublicJournal(token) {
    const s = load();
    const id = Object.entries(s.journals ?? {}).find(([, j]) => j.shareToken === token)?.[0];
    const b = id ? s.trips.find((t) => t.trip.id === id) : null;
    if (!b || !id) return null;
    const f = files();
    return publicJournal(b, of(s, id), (p) => f[p.path] ?? "");
  },
};
