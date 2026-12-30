import type { ChecklistHead } from "@/domain/checklist-ops";
import type { AppNotification, NotificationPrefs } from "@/domain/notifications";
import type { PushTarget } from "@/providers/push/types";
import type { Guide, GuideSummary } from "@/domain/guides";
import type { Journal, JournalPhoto, PhotoPatch, PublicJournal } from "@/domain/journal";
import type { ItemPatch } from "@/domain/item-ops";
import type { DayPatch, ItemUpdate, PlanPatch } from "@/domain/plan-ops";
import type { BookingSync } from "@/domain/reservations";
import type { NewTripInput, TripChangeSet } from "@/domain/trip-ops";
import type {
  ChecklistItem,
  ActivityEntry,
  Attachment,
  Comment,
  DayPlan,
  Expense,
  Item,
  Reservation,
  Role,
  Settlement,
  TravelMode,
  Trip,
  TripBundle,
  TripSummary,
} from "@/domain/types";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export interface Profile {
  id: string;
  name: string;
  homeCurrency: string;
  units: "km" | "mi";
  timeFormat: "12" | "24";
  defaultTravelMode: TravelMode;
  /** forward confirmation emails to trips+<token>@… (`inboundAddress`) */
  inboundToken: string;
  /** per kind: in the app / by email (`readPrefs` fills gaps) */
  notificationPrefs: NotificationPrefs;
}

export type ProfilePatch = Partial<Omit<Profile, "id" | "inboundToken">>;
export type TripPatch = Partial<
  Pick<
    Trip,
    | "title"
    | "description"
    | "destinationLabel"
    | "currency"
    | "homeCurrency"
    | "homeRate"
    | "homeRateDate"
    | "budgetAmount"
    | "timezone"
  >
>;

/** Sign-in. Fixture mode signs in instantly as a local account (no email, no password check). */
export interface AuthApi {
  readonly kind: "fixture" | "supabase";
  getUser(): Promise<AuthUser | null>;
  /** bearer token for the app's own API routes (null in fixture mode) */
  accessToken(): Promise<string | null>;
  subscribe(cb: (user: AuthUser | null) => void): () => void;
  signInWithPassword(email: string, password: string): Promise<void>;
  /** `confirmEmail` = the user must click a link before they can sign in */
  signUp(
    email: string,
    password: string,
    name: string,
  ): Promise<{ confirmEmail: boolean }>;
  sendMagicLink(email: string, redirectTo: string): Promise<void>;
  /** finish a magic-link / confirmation redirect (reads `?code=` from the URL) */
  completeRedirect(url: string): Promise<void>;
  signOut(): Promise<void>;
  /** accounts offered as one-click sign-in (fixture mode only) */
  demoUsers(): AuthUser[];
}

/** Every read and write of trip data. Implementations enforce the same membership rules (RLS). */
export interface TripRepository {
  readonly source: "fixture" | "supabase";
  listTrips(): Promise<TripSummary[]>;
  getTrip(id: string): Promise<TripBundle | null>;
  createTrip(input: NewTripInput): Promise<string>;
  updateTrip(id: string, patch: TripPatch): Promise<void>;
  deleteTrip(id: string): Promise<void>;
  applyChanges(change: TripChangeSet): Promise<void>;
  inviteMember(
    tripId: string,
    email: string,
    role: Exclude<Role, "owner">,
  ): Promise<void>;
  removeMember(tripId: string, memberId: string): Promise<void>;
  /** items are built client-side (`src/domain/item-ops.ts`) so both backends store the same thing */
  addItem(item: Item): Promise<void>;
  /** several new items on one trip at once, all or none (a guide's stops) */
  addItems(items: Item[]): Promise<void>;
  updateItem(tripId: string, itemId: string, patch: ItemPatch): Promise<void>;
  deleteItem(tripId: string, itemId: string): Promise<void>;
  /** several item patches at once (drag and drop of a selection, "Move to") */
  updateItems(tripId: string, updates: ItemUpdate[]): Promise<void>;
  updateDay(tripId: string, dayId: string, patch: DayPatch): Promise<void>;
  /** plans are built client-side (`buildPlan` in `src/domain/plan-ops.ts`) */
  addPlan(plan: DayPlan): Promise<void>;
  updatePlan(tripId: string, planId: string, patch: PlanPatch): Promise<void>;
  /** make a plan the day's Plan A (`promotePlan`) */
  promotePlan(tripId: string, planId: string): Promise<void>;
  /** delete a non-primary plan and its items */
  deletePlan(tripId: string, planId: string): Promise<void>;
  /** create or update a booking with its itinerary entries (`syncBookingItems`) */
  saveReservation(r: Reservation, sync: BookingSync): Promise<void>;
  /** removes its itinerary entries and attachments too */
  deleteReservation(tripId: string, id: string): Promise<void>;
  addAttachment(tripId: string, owner: { reservationId?: string | null; itemId?: string | null }, file: File): Promise<Attachment>;
  /** a short-lived link to open the file */
  attachmentUrl(a: Attachment): Promise<string>;
  renameAttachment(tripId: string, id: string, name: string): Promise<void>;
  deleteAttachment(tripId: string, id: string): Promise<void>;
  // ---- collaboration (M5) ----
  /** owner only; the owner role moves only through `transferOwnership` */
  setMemberRole(tripId: string, memberId: string, role: Exclude<Role, "owner">): Promise<void>;
  /** owner hands the trip to an active member and becomes an editor */
  transferOwnership(tripId: string, memberId: string): Promise<void>;
  /** any member but the owner */
  leaveTrip(tripId: string): Promise<void>;
  /** what an invite link shows (no sign-in needed); null when used or withdrawn */
  invitePreview(token: string): Promise<InvitePreview | null>;
  /** the signed-in user (with the invited email) joins; returns the trip id */
  acceptInvite(token: string): Promise<string>;
  /** any member, viewers included */
  addComment(c: Comment): Promise<void>;
  /** the author only */
  updateComment(tripId: string, id: string, patch: Pick<Comment, "body" | "mentions">): Promise<void>;
  /** the author, or the owner */
  deleteComment(tripId: string, id: string): Promise<void>;
  /** newest first */
  listActivity(tripId: string, limit?: number): Promise<ActivityEntry[]>;
  /** owner turns the read-only link on (returns its token) or off */
  setSharing(tripId: string, on: boolean): Promise<string | null>;
  /** read-only, redacted copy for anyone with the link (no sign-in) */
  getSharedTrip(token: string): Promise<TripBundle | null>;
  // ---- budget (M6) ----
  /** editors; insert or replace, shares included; the split must add up (`splitProblem`) */
  saveExpense(e: Expense): Promise<void>;
  deleteExpense(tripId: string, id: string): Promise<void>;
  /** editors record a repayment between two people on the trip */
  addSettlement(s: Settlement): Promise<void>;
  deleteSettlement(tripId: string, id: string): Promise<void>;
  // checklists (M7)
  saveChecklist(c: ChecklistHead): Promise<void>;
  saveChecklistItem(tripId: string, checklistId: string, item: ChecklistItem): Promise<void>;
  deleteChecklistItem(tripId: string, id: string): Promise<void>;
  // guides (M11): public copies of a trip's plan, built by the backend from an allow-list
  /** owner only; returns the guide's slug (kept when republishing) */
  publishGuide(tripId: string, summary: string): Promise<string>;
  unpublishGuide(tripId: string): Promise<void>;
  /** the trip's published guide, if any (members) */
  guideForTrip(tripId: string): Promise<GuideSummary | null>;
  /** published guides, newest first (no sign-in) */
  listGuides(): Promise<GuideSummary[]>;
  getGuide(slug: string): Promise<Guide | null>;
  // journal (M11)
  getJournal(tripId: string): Promise<Journal>;
  /** editors; one entry per day ("" clears it) */
  saveJournalEntry(tripId: string, dayId: string, body: string): Promise<void>;
  /** editors; the image is already resized (`fitWithin`) */
  addJournalPhoto(tripId: string, dayId: string, itemId: string | null, image: Blob, size: { width: number; height: number }): Promise<JournalPhoto>;
  journalPhotoUrl(p: JournalPhoto): Promise<string>;
  deleteJournalPhoto(tripId: string, id: string): Promise<void>;
  /** caption and stop (M16); the stop must be on the photo's trip */
  updateJournalPhoto(tripId: string, id: string, patch: PhotoPatch): Promise<void>;
  /** owner turns the public journal link on (returns its token) or off */
  setJournalSharing(tripId: string, on: boolean): Promise<string | null>;
  /** read-only journal behind its link (no sign-in) */
  getPublicJournal(token: string): Promise<PublicJournal | null>;
  // notifications (M10)
  /** the signed-in person's, newest first; adds a due "Trip starts tomorrow" first */
  listNotifications(): Promise<AppNotification[]>;
  markNotificationsRead(ids: string[] | "all"): Promise<void>;
  /** this browser's push subscription, for the signed-in person (M21); a browser moves to whoever saved it last */
  savePushSubscription(s: PushTarget & { userAgent?: string }): Promise<void>;
  deletePushSubscription(endpoint: string): Promise<void>;
  getProfile(): Promise<Profile | null>;
  updateProfile(patch: ProfilePatch): Promise<void>;
}

export interface InvitePreview {
  tripId: string;
  title: string;
  role: Role;
  email: string;
  owner: string;
}

/** Who is looking at the trip right now, and at what. */
export interface Presence {
  userId: string;
  name: string;
  /** the stop open in their details drawer */
  itemId: string | null;
  /** the day they last focused */
  dayId: string | null;
}

/** One trip's live channel: row changes, presence, and broadcast messages (Yjs updates). */
export interface TripChannel {
  onChange(cb: () => void): () => void;
  onPresence(cb: (peers: Presence[]) => void): () => void;
  track(p: Partial<Omit<Presence, "userId" | "name">>): void;
  send(event: string, payload: Record<string, unknown>): void;
  on(event: string, cb: (payload: Record<string, unknown>) => void): () => void;
  close(): void;
}

export interface RealtimeApi {
  join(tripId: string, me: { userId: string; name: string }): TripChannel;
}

export interface Backend {
  auth: AuthApi;
  repo: TripRepository;
  realtime: RealtimeApi;
}

export class RepoError extends Error {
  constructor(
    public code:
      "signed_out" | "forbidden" | "not_found" | "invalid" | "network",
    message: string,
  ) {
    super(message);
    this.name = "RepoError";
  }
}
