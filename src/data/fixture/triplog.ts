/**
 * Fixture Trip Log writes: bookings with their itinerary entries, and attachments. Files live as
 * data URLs under their own localStorage key (memory only on the server and in tests), so the
 * demo caps them at 2 MB.
 */
import { attachmentPath, checkFile, MAX_BYTES_DEMO } from "@/domain/attachments";
import { applyBooking, withoutBooking } from "@/domain/reservations";
import type { Attachment } from "@/domain/types";
import { isValidTz } from "@/lib/time";
import { RepoError, type TripRepository } from "../types";
import { tripFor, write } from "./access";
import { load } from "./store";

type TripLogMethods = Pick<
  TripRepository,
  "saveReservation" | "deleteReservation" | "addAttachment" | "attachmentUrl" | "deleteAttachment"
>;

const FILES_KEY = "a2b.fixture.files.v2";
const memFiles = new Map<string, string>();
const hasStorage = () => typeof window !== "undefined" && !!window.localStorage;

function files(): Record<string, string> {
  if (!hasStorage()) return Object.fromEntries(memFiles);
  try {
    return JSON.parse(localStorage.getItem(FILES_KEY) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
}
function putFiles(next: Record<string, string>) {
  if (!hasStorage()) {
    memFiles.clear();
    Object.entries(next).forEach(([k, v]) => memFiles.set(k, v));
    return;
  }
  try {
    localStorage.setItem(FILES_KEY, JSON.stringify(next));
  } catch {
    throw new RepoError("invalid", "The demo's browser storage is full. Remove a file first.");
  }
}

async function dataUrl(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${file.type};base64,${btoa(bin)}`;
}

const PROBLEM = {
  type: "Only PDFs, images and text files can be attached.",
  size: "Files in the demo can be up to 2 MB.",
  empty: "That file is empty.",
};

export const tripLogMethods: TripLogMethods = {
  async saveReservation(r, sync) {
    const s = load();
    const { b, i } = tripFor(s, r.tripId, "editor");
    const ids = new Set(b.items.map((x) => x.id));
    if (sync.update.some((u) => !ids.has(u.id)) || sync.remove.some((id) => !ids.has(id)))
      throw new RepoError("not_found", "Part of the itinerary changed. Try again.");
    if (r.startTz && !isValidTz(r.startTz)) throw new RepoError("invalid", `Unknown time zone: ${r.startTz}`);
    if (r.endTz && !isValidTz(r.endTz)) throw new RepoError("invalid", `Unknown time zone: ${r.endTz}`);
    write(s, i, applyBooking(b, r, sync));
  },
  async deleteReservation(tripId, id) {
    const s = load();
    const { b, i } = tripFor(s, tripId, "editor");
    const gone = b.attachments.filter((a) => a.reservationId === id).map((a) => a.path);
    write(s, i, withoutBooking(b, id));
    if (gone.length) {
      const f = files();
      gone.forEach((p) => delete f[p]);
      putFiles(f);
    }
  },
  async addAttachment(tripId, owner, file) {
    const s = load();
    const { b } = tripFor(s, tripId, "editor");
    const problem = checkFile(file, MAX_BYTES_DEMO);
    if (problem) throw new RepoError("invalid", PROBLEM[problem]);
    const id = crypto.randomUUID();
    const a: Attachment = {
      id,
      tripId,
      reservationId: owner.reservationId ?? null,
      itemId: owner.itemId ?? null,
      name: file.name.slice(0, 200) || "file",
      path: attachmentPath(tripId, id, file.name),
      mime: file.type,
      size: file.size,
      createdAt: new Date().toISOString(),
    };
    putFiles({ ...files(), [a.path]: await dataUrl(file) });
    // re-read: the trip may have changed while the file was being read
    const now = load();
    const { b: latest, i } = tripFor(now, tripId, "editor");
    write(now, i, { ...latest, attachments: [...(latest.attachments ?? b.attachments), a] });
    return a;
  },
  async attachmentUrl(a) {
    const s = load();
    tripFor(s, a.tripId, "viewer");
    const url = files()[a.path];
    if (!url) throw new RepoError("not_found", "That file is no longer in this browser.");
    return url;
  },
  async deleteAttachment(tripId, id) {
    const s = load();
    const { b, i } = tripFor(s, tripId, "editor");
    const a = b.attachments.find((x) => x.id === id);
    if (!a) return;
    write(s, i, { ...b, attachments: b.attachments.filter((x) => x.id !== id) });
    const f = files();
    delete f[a.path];
    putFiles(f);
  },
};

