/**
 * Supabase backend (NEXT_PUBLIC_DATA_SOURCE=supabase). Browser client with the publishable key;
 * row-level security decides what each user can read and write.
 */
import { isNetworkError } from "../offline/network";
import { buildNewTrip } from "@/domain/trip-ops";
import type { TripSummary } from "@/domain/types";
import {
  RepoError,
  type AuthApi,
  type AuthUser,
  type Backend,
  type TripRepository,
} from "../types";
import { check, db, defined, fail, rows, signedInId, userId } from "./client";
import { plannerMethods } from "./planner";
import { tripLogMethods } from "./triplog";
import { collabMethods } from "./collab";
import { budgetMethods } from "./budget";
import { checklistMethods } from "./checklists";
import { notificationMethods } from "./notifications";
import { guideMethods } from "./guides";
import { journalMethods } from "./journal";
import { supabaseRealtime } from "./realtime";
import * as M from "./mappers";

const toAuthUser = (
  u: {
    id: string;
    email?: string;
    user_metadata?: Record<string, unknown>;
  } | null,
): AuthUser | null =>
  u
    ? {
        id: u.id,
        email: u.email ?? "",
        name: String(u.user_metadata?.name ?? u.email?.split("@")[0] ?? ""),
      }
    : null;

const authError = (e: { message: string } | null) => {
  if (e) throw new RepoError("invalid", e.message);
};

/** one list for good: React reads it as a store, and a new one each time would never settle */
const NO_USERS: AuthUser[] = [];

const auth: AuthApi = {
  kind: "supabase",
  async accessToken() {
    return (await db().auth.getSession()).data.session?.access_token ?? null;
  },
  async getUser() {
    const { data, error } = await db().auth.getUser();
    // offline: the server can't confirm the session, so trust the one stored on the device
    if (error && (error.name === "AuthRetryableFetchError" || isNetworkError(error))) {
      const { data: s } = await db().auth.getSession();
      return toAuthUser(s.session?.user ?? null);
    }
    return toAuthUser(data.user);
  },
  subscribe(cb) {
    const { data } = db().auth.onAuthStateChange((_e, session) =>
      cb(toAuthUser(session?.user ?? null)),
    );
    return () => data.subscription.unsubscribe();
  },
  async signInWithPassword(email, password) {
    authError((await db().auth.signInWithPassword({ email, password })).error);
  },
  async signUp(email, password, name) {
    const { data, error } = await db().auth.signUp({
      email,
      password,
      options: {
        data: { name },
        emailRedirectTo: `${location.origin}/auth/callback`,
      },
    });
    authError(error);
    return { confirmEmail: !data.session };
  },
  async sendMagicLink(email, redirectTo) {
    authError(
      (
        await db().auth.signInWithOtp({
          email,
          options: { emailRedirectTo: redirectTo },
        })
      ).error,
    );
  },
  async completeRedirect(url) {
    const code = new URL(url).searchParams.get("code");
    if (code) authError((await db().auth.exchangeCodeForSession(code)).error);
  },
  async signOut() {
    authError((await db().auth.signOut()).error);
  },
  demoUsers: () => NO_USERS,
};

const repo: TripRepository = {
  ...plannerMethods,
  ...tripLogMethods,
  ...collabMethods,
  ...budgetMethods,
  ...checklistMethods,
  ...notificationMethods,
  ...guideMethods,
  ...journalMethods,
  source: "supabase",
  async listTrips() {
    await userId();
    const list = rows(
      await db()
        .from("trip_summaries")
        .select("*")
        .order("start_date", { ascending: true, nullsFirst: false }),
    );
    return list.map((r): TripSummary => ({
      id: r.id!,
      title: r.title!,
      destinationLabel: r.destination_label ?? "",
      startDate: r.start_date,
      endDate: r.end_date,
      numDays: r.num_days ?? 1,
      stopCount: r.stop_count ?? 0,
      memberCount: r.member_count ?? 1,
      myRole: r.my_role ?? "viewer",
    }));
  },
  // Read path, also run on every realtime change: one round trip of parallel reads. The sign-in
  // check is local (RLS guards the rows), not a call to the auth server.
  async getTrip(id) {
    await signedInId();
    const c = db();
    const [
      tripRes,
      members,
      days,
      plans,
      items,
      reservations,
      attachments,
      comments,
      expenses,
      shares,
      checklists,
      clItems,
      settlements,
    ] = await Promise.all([
      c.from("trips").select("*").eq("id", id).maybeSingle(),
      c.from("trip_members").select("*").eq("trip_id", id),
      c.from("days").select("*").eq("trip_id", id),
      c.from("day_plans").select("*").eq("trip_id", id),
      c.from("items").select("*").eq("trip_id", id),
      c.from("reservations").select("*").eq("trip_id", id),
      c.from("attachments").select("*").eq("trip_id", id),
      c.from("comments").select("*").eq("trip_id", id).order("created_at"),
      c.from("expenses").select("*").eq("trip_id", id),
      c.from("expense_shares").select("*").eq("trip_id", id),
      c.from("checklists").select("*").eq("trip_id", id),
      c.from("checklist_items").select("*").eq("trip_id", id),
      c.from("settlements").select("*").eq("trip_id", id).order("settled_at"),
    ]);
    const trip = check(tripRes);
    if (!trip) return null;
    const sh = rows(shares);
    const ci = rows(clItems);
    return {
      trip: M.toTrip(trip),
      members: rows(members).map(M.toMember),
      days: rows(days).map(M.toDay),
      plans: rows(plans).map(M.toPlan),
      items: rows(items).map(M.toItem),
      reservations: rows(reservations).map(M.toReservation),
      attachments: rows(attachments).map(M.toAttachment),
      comments: rows(comments).map(M.toComment),
      expenses: rows(expenses).map((e) => M.toExpense(e, sh)),
      settlements: rows(settlements).map(M.toSettlement),
      checklists: rows(checklists).map((cl) => M.toChecklist(cl, ci)),
    };
  },
  async createTrip(input) {
    const uid = await userId();
    const b = buildNewTrip(
      { ...input, owner: { ...input.owner, userId: uid } },
      () => crypto.randomUUID(),
    );
    const id = check(await db().rpc("create_trip", { p: M.newTripPayload(b) }));
    if (!id) throw new RepoError("invalid", "The trip couldn't be created.");
    return id;
  },
  async updateTrip(id, patch) {
    const row = defined({
      title: patch.title,
      description: patch.description,
      destination_label: patch.destinationLabel,
      currency: patch.currency,
      home_currency: patch.homeCurrency,
      home_rate: patch.homeRate,
      home_rate_date: patch.homeRateDate,
      budget_amount: patch.budgetAmount,
      timezone: patch.timezone,
    });
    const done = rows(
      await db().from("trips").update(row).eq("id", id).select("id"),
    );
    if (!done.length)
      throw new RepoError("forbidden", "Only editors can change this trip.");
  },
  async deleteTrip(id) {
    const done = rows(
      await db().from("trips").delete().eq("id", id).select("id"),
    );
    if (!done.length)
      throw new RepoError("forbidden", "Only the owner can delete this trip.");
  },
  async applyChanges(change) {
    fail(
      (await db().rpc("apply_trip_changes", { p: M.changePayload(change) }))
        .error,
    );
  },
  async inviteMember(tripId, email, role) {
    const addr = email.trim().toLowerCase();
    fail(
      (
        await db()
          .from("trip_members")
          .insert({
            trip_id: tripId,
            invite_email: addr,
            display_name: addr.split("@")[0],
            role,
            status: "pending",
            invite_token: crypto.randomUUID(),
          })
      ).error,
    );
  },
  async removeMember(tripId, memberId) {
    const done = rows(
      await db()
        .from("trip_members")
        .delete()
        .eq("trip_id", tripId)
        .eq("id", memberId)
        .neq("role", "owner")
        .select("id"),
    );
    if (!done.length)
      throw new RepoError(
        "forbidden",
        "Only the owner can remove people, and the owner can't be removed.",
      );
  },
  async addItem(item) {
    fail((await db().from("items").insert(M.itemRow(item))).error);
  },
  async addItems(items) {
    if (items.length) fail((await db().from("items").insert(items.map(M.itemRow))).error);
  },
  async updateItem(tripId, itemId, patch) {
    const done = rows(await db().from("items").update(M.itemPatchRow(patch)).eq("trip_id", tripId).eq("id", itemId).select("id"));
    if (!done.length) throw new RepoError("forbidden", "Only editors can change this trip.");
  },
  async deleteItem(tripId, itemId) {
    const done = rows(await db().from("items").delete().eq("trip_id", tripId).eq("id", itemId).select("id"));
    if (!done.length) throw new RepoError("forbidden", "Only editors can change this trip.");
  },
  async getProfile() {
    const { data } = await db().auth.getUser();
    if (!data.user) return null;
    const row = check(
      await db()
        .from("profiles")
        .select("*")
        .eq("id", data.user.id)
        .maybeSingle(),
    );
    if (!row) return null;
    const token = check(await db().rpc("my_inbound_token"));
    return M.toProfile(row, token ?? "");
  },
  async updateProfile(patch) {
    const id = await userId();
    const row = defined({
      name: patch.name,
      home_currency: patch.homeCurrency,
      units: patch.units,
      time_format: patch.timeFormat,
      default_travel_mode: patch.defaultTravelMode,
      notification_prefs: patch.notificationPrefs,
    });
    fail((await db().from("profiles").update(row).eq("id", id)).error);
    if (patch.name) {
      await db().auth.updateUser({ data: { name: patch.name } });
      await db()
        .from("trip_members")
        .update({ display_name: patch.name })
        .eq("user_id", id);
    }
  },
};

export const supabaseBackend: Backend = { auth, repo, realtime: supabaseRealtime };
