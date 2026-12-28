import type { ItemKind } from "@/domain/types";
import type { Bounds, LatLng } from "@/lib/geo";

export interface PlaceSuggestion {
  providerPlaceId: string;
  name: string;
  secondary: string;
  location: LatLng;
}

/** Opening periods per weekday (0 = Sunday), minutes after local midnight; `close` may pass 1440. */
export interface OpeningHours {
  timezone: string;
  periods: { day: number; open: number; close: number }[];
}

export interface PlaceDetails {
  provider: string;
  providerPlaceId: string;
  name: string;
  nameLocal: string | null;
  location: LatLng;
  address: string;
  kind: ItemKind;
  types: string[];
  openingHours: OpeningHours | null;
  rating: number | null;
  ratingCount: number | null;
  priceLevel: number | null;
  phone: string | null;
  website: string | null;
  photoRefs: string[];
  mapsUrl: string | null;
}

/** where a point is: "Kyoto Prefecture" in Japan (JP) */
export interface Region {
  countryCode: string;
  country: string;
  /** prefecture, state or province; null when it's the country itself (Singapore) */
  area: string | null;
}

export interface AutocompleteRequest {
  query: string;
  /** results near here rank higher */
  bias?: LatLng | null;
  /** only places in this country, or this part of it */
  within?: { countryCode: string; area?: string } | null;
  /** groups one search session for billing (Google); opaque to other providers */
  sessionToken: string;
  limit?: number;
}

export interface PlacesProvider {
  readonly id: string;
  /** rejects when the service can't be reached; an empty list means it found nothing */
  autocomplete(req: AutocompleteRequest): Promise<PlaceSuggestion[]>;
  /** null = unknown (at sea, no connection) */
  region(at: LatLng): Promise<Region | null>;
  details(providerPlaceId: string, sessionToken?: string): Promise<PlaceDetails | null>;
  /** URL for a photo reference at a given width, or null when the provider has none */
  photoUrl(ref: string, width: number): string | null;
  nearby(kind: ItemKind, area: Bounds, limit?: number): Promise<PlaceDetails[]>;
  /** Resolve free text ("Gwangjang Market") to a real place near a point, for AI and imports. */
  resolveText(text: string, near?: LatLng | null): Promise<PlaceDetails | null>;
}
