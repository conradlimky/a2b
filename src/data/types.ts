import type { ItemPatch } from "@/domain/item-ops";
import type { DayPatch, ItemUpdate, PlanPatch } from "@/domain/plan-ops";
import type { BookingSync } from "@/domain/reservations";
import type { NewTripInput, TripChangeSet } from "@/domain/trip-ops";
import type {
  Attachment,
  DayPlan,
  Item,
  Reservation,
  Role,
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
}

export type ProfilePatch = Partial<Omit<Profile, "id">>;
export type TripPatch = Partial<
  Pick<
    Trip,
    | "title"
    | "description"
    | "destinationLabel"
    | "currency"
    | "homeCurrency"
    | "budgetAmount"
    | "notes"
    | "timezone"
  >
>;

/** Sign-in. Fixture mode signs in instantly as a local account (no email, no password check). */
export interface AuthApi {
  readonly kind: "fixture" | "supabase";
  getUser(): Promise<AuthUser | null>;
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
  deleteAttachment(tripId: string, id: string): Promise<void>;
  getProfile(): Promise<Profile | null>;
  updateProfile(patch: ProfilePatch): Promise<void>;
}

export interface Backend {
  auth: AuthApi;
  repo: TripRepository;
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
