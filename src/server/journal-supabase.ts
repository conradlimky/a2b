/** The public journal on Supabase: read with the secret key, photo paths turned into short-lived signed links. */
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/data/supabase/database.types";
import type { PublicJournal, PublicJournalDay, RoutePoint } from "@/domain/journal";
import { dayColour } from "@/lib/colour";

interface RawDay extends Omit<PublicJournalDay, "colour" | "photos"> {
  colour: string | null;
  dayIndex: number;
  photos: { id: string; path: string; width: number; height: number; caption: string; stop?: string | null }[];
}
interface Raw {
  title: string;
  destinationLabel: string;
  days: RawDay[];
}

const SIGNED_SECONDS = 3600;

export function journalReaderFromEnv(): ((token: string) => Promise<PublicJournal | null>) | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (process.env.NEXT_PUBLIC_DATA_SOURCE !== "supabase" || !url || !key) return null;
  const c = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return async (token) => {
    const r = await c.rpc("public_journal", { p_token: token });
    if (r.error) throw new Error(r.error.message);
    const raw = r.data as unknown as Raw | null;
    if (!raw) return null;
    const paths = raw.days.flatMap((d) => d.photos.map((p) => p.path));
    const signed = paths.length ? await c.storage.from("attachments").createSignedUrls(paths, SIGNED_SECONDS) : { data: [], error: null };
    if (signed.error) throw new Error(signed.error.message);
    const urlFor = new Map((signed.data ?? []).map((s) => [s.path, s.signedUrl]));
    const pts = (xs: RoutePoint[]) => xs.map(({ name, lat, lng, startTime }) => ({ name, lat, lng, startTime }));
    return {
      title: raw.title,
      destinationLabel: raw.destinationLabel,
      days: raw.days.map((d) => ({
        n: d.n, date: d.date, title: d.title, body: d.body,
        colour: dayColour({ colour: d.colour, dayIndex: d.dayIndex }),
        planned: pts(d.planned), route: pts(d.route),
        photos: d.photos.map((p) => ({ id: p.id, url: urlFor.get(p.path) ?? "", width: p.width, height: p.height, caption: p.caption, stop: p.stop ?? null })),
      })),
    };
  };
}
