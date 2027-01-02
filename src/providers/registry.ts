/**
 * Picks provider implementations from env. Everything defaults to a mock that needs no key.
 * NEXT_PUBLIC_PROVIDER_SET=mock|open|google sets the default; per-kind variables override it.
 * These run in the browser, where Next.js only fills in variables written out in full
 * (`process.env.NEXT_PUBLIC_X`): never look one up by a computed name.
 * Real implementations that need keys are added behind these switches in later milestones.
 */
import { mockAi, type AiProvider } from "./ai";
import { builtInCities, openMeteoCities, type CitySearch } from "./cities";
import { directionsFor, type DirectionsId, type DirectionsLinkProvider } from "./directions";
import { mockEmailParser, mockEmailSender, mockMailbox, type EmailParser, type EmailSender, type MailboxSource } from "./email";
import { frankfurterFx, mockFx, type FxProvider } from "./fx";
import { mockFlights, type FlightStatusProvider } from "./flights";
import { openFreeMap } from "./map/styles";
import type { MapStyleProvider } from "./map/types";
import { localOptimiser } from "./optimiser/local";
import type { RouteOptimiser } from "./optimiser/types";
import { mockPlaces } from "./places/mock";
import { photonPlaces } from "./places/photon";
import type { PlacesProvider } from "./places/types";
import { mockPreview, pagePreview, type PreviewProvider } from "./preview";
import { mockProducts, shopProducts, type ProductSearch } from "./products";
import { mockRouting } from "./routing/mock";
import { osrmRouting } from "./routing/osrm";
import type { RoutingProvider } from "./routing/types";
import { guideShopping, type ShoppingProvider } from "./shopping";
import { mockWeather, openMeteoWeather, type WeatherProvider } from "./weather";

export type ProviderSet = "mock" | "open" | "google";

export interface Providers {
  set: ProviderSet;
  mapStyle: MapStyleProvider;
  places: PlacesProvider;
  /** where a new trip goes */
  cities: CitySearch;
  routing: RoutingProvider;
  optimiser: RouteOptimiser;
  fx: FxProvider;
  weather: WeatherProvider;
  flights: FlightStatusProvider;
  ai: AiProvider;
  emailParser: EmailParser;
  emailSender: EmailSender;
  /** confirmations from a connected mailbox (Gmail, behind NEXT_PUBLIC_GMAIL_IMPORT; mock only so far) */
  mailbox: MailboxSource;
  /** where to buy things, prices to expect, tax refunds (built-in guide; live prices would need an account) */
  shopping: ShoppingProvider;
  /** a pasted product link's name and picture */
  preview: PreviewProvider;
  /** product pages for a thing's name, from its brand's own shop */
  products: ProductSearch;
  /** deep-link directions; which app for a country is `mapAppFor` (no key either way) */
  directions(kind: DirectionsId): DirectionsLinkProvider;
}

export function providerSet(): ProviderSet {
  const s = process.env.NEXT_PUBLIC_PROVIDER_SET;
  return s === "open" || s === "google" ? s : "mock";
}

export function createProviders(set: ProviderSet = providerSet()): Providers {
  // Keyless real services are used from the "open" set upward; keyed ones arrive in later milestones.
  const live = set !== "mock";
  const routing = live && process.env.NEXT_PUBLIC_ROUTING_PROVIDER !== "mock" ? osrmRouting : mockRouting;
  return {
    set,
    mapStyle: openFreeMap,
    places: live && process.env.NEXT_PUBLIC_PLACES_PROVIDER !== "mock" ? photonPlaces : mockPlaces,
    cities: live ? openMeteoCities : builtInCities,
    routing,
    optimiser: localOptimiser(routing),
    fx: live && process.env.NEXT_PUBLIC_FX_PROVIDER !== "mock" ? frankfurterFx : mockFx,
    weather: live && process.env.NEXT_PUBLIC_WEATHER_PROVIDER !== "mock" ? openMeteoWeather : mockWeather,
    flights: mockFlights,
    ai: mockAi,
    emailParser: mockEmailParser,
    emailSender: mockEmailSender,
    mailbox: mockMailbox,
    shopping: guideShopping,
    preview: live && process.env.NEXT_PUBLIC_PREVIEW_PROVIDER !== "mock" ? pagePreview : mockPreview,
    products: live && process.env.NEXT_PUBLIC_PREVIEW_PROVIDER !== "mock" ? shopProducts : mockProducts,
    directions: directionsFor,
  };
}

let cached: Providers | null = null;
export const providers = (): Providers => (cached ??= createProviders());
