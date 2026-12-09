/**
 * What A2B keeps on the device (IndexedDB via Dexie): the latest copy of each trip the person
 * opened (and their trip list), the outbox of changes made without a connection, and files
 * they chose to keep offline. Everything is keyed by user, so a shared device never shows one
 * person's trips to another.
 */
import Dexie, { type EntityTable } from "dexie";

export interface Snapshot {
  /** `${uid}|${JSON query key}` */
  key: string;
  uid: string;
  tripId: string | null;
  data: unknown;
  savedAt: number;
}

/** One repository call, as recorded while offline (method name + structured-cloneable args). */
export interface Call {
  method: string;
  args: unknown[];
}

export interface OutboxEntry {
  seq?: number;
  uid: string;
  tripId: string;
  calls: Call[];
  createdAt: number;
}

export interface SavedFile {
  /** attachment id */
  id: string;
  uid: string;
  tripId: string;
  blob: Blob;
  name: string;
  mime: string;
  savedAt: number;
}

class OfflineDb extends Dexie {
  snapshots!: EntityTable<Snapshot, "key">;
  outbox!: EntityTable<OutboxEntry, "seq">;
  files!: EntityTable<SavedFile, "id">;
  constructor() {
    super("a2b-offline");
    this.version(1).stores({ snapshots: "key, uid, savedAt", outbox: "++seq, uid", files: "id, uid, tripId" });
  }
}

let db: OfflineDb | null = null;
/** null on the server and where IndexedDB is missing (private modes, tests) */
export const offlineDb = (): OfflineDb | null =>
  typeof indexedDB === "undefined" ? null : (db ??= new OfflineDb());
