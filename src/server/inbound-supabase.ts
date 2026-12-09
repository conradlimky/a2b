/** Inbound-email storage on Supabase, with the server-only secret key (bypasses RLS: server code only). */
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/data/supabase/database.types";
import { reservationRow, toReservation } from "@/data/supabase/mappers";
import type { InboundStore } from "./inbound-email";

/** The store when the app runs on Supabase and the secret key is set; else null (fixture mode). */
export function inboundStoreFromEnv(): InboundStore | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  return process.env.NEXT_PUBLIC_DATA_SOURCE === "supabase" && url && key ? supabaseInboundStore(url, key) : null;
}

export function supabaseInboundStore(url: string, secretKey: string): InboundStore {
  const c = createClient<Database>(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const ok = <T>(r: { data: T; error: { message: string } | null }): NonNullable<T> => {
    if (r.error) throw new Error(r.error.message);
    return (r.data ?? []) as NonNullable<T>;
  };
  return {
    async userForToken(token) {
      const r = await c.from("inbound_addresses").select("user_id").eq("token", token).maybeSingle();
      if (r.error) throw new Error(r.error.message);
      return r.data?.user_id ?? null;
    },
    async recordEmail(userId, m) {
      const row = ok(await c.from("inbound_emails")
        .insert({ user_id: userId, from_address: m.from, subject: m.subject, raw_text: m.text })
        .select("id").single());
      return row.id;
    },
    async tripsFor(userId) {
      const members = ok(await c.from("trip_members").select("trip_id").eq("user_id", userId).eq("status", "active").in("role", ["owner", "editor"]));
      const ids = members.map((x) => x.trip_id);
      if (!ids.length) return [];
      const trips = ok(await c.from("trips").select("id,title,destination_label,start_date,end_date,timezone").in("id", ids));
      const res = ok(await c.from("reservations").select("*").in("trip_id", ids));
      return trips.map((t) => ({
        id: t.id,
        title: t.title,
        destinationLabel: t.destination_label,
        startDate: t.start_date,
        endDate: t.end_date,
        timezone: t.timezone,
        reservations: res.filter((r) => r.trip_id === t.id).map(toReservation),
      }));
    },
    async saveBooking(r, emailId) {
      ok(await c.from("reservations").insert({ ...reservationRow(r), source_email_id: emailId }));
    },
    async finish(emailId, status, parsed, tripId) {
      ok(await c.from("inbound_emails").update({ parse_status: status, parsed: parsed as never, trip_id: tripId }).eq("id", emailId));
    },
  };
}
