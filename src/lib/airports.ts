/**
 * A small airport table for email import: IATA code → city and IANA zone. Enough for the seeds'
 * routes and the region's hubs; unknown codes fall back to the trip's zone.
 */
export interface Airport {
  city: string;
  zone: string;
}

export const AIRPORTS: Record<string, Airport> = {
  ICN: { city: "Seoul", zone: "Asia/Seoul" },
  GMP: { city: "Seoul", zone: "Asia/Seoul" },
  PUS: { city: "Busan", zone: "Asia/Seoul" },
  CJU: { city: "Jeju", zone: "Asia/Seoul" },
  NRT: { city: "Tokyo", zone: "Asia/Tokyo" },
  HND: { city: "Tokyo", zone: "Asia/Tokyo" },
  KIX: { city: "Osaka", zone: "Asia/Tokyo" },
  ITM: { city: "Osaka", zone: "Asia/Tokyo" },
  FUK: { city: "Fukuoka", zone: "Asia/Tokyo" },
  CTS: { city: "Sapporo", zone: "Asia/Tokyo" },
  PVG: { city: "Shanghai", zone: "Asia/Shanghai" },
  SHA: { city: "Shanghai", zone: "Asia/Shanghai" },
  NKG: { city: "Nanjing", zone: "Asia/Shanghai" },
  KMG: { city: "Kunming", zone: "Asia/Shanghai" },
  PEK: { city: "Beijing", zone: "Asia/Shanghai" },
  PKX: { city: "Beijing", zone: "Asia/Shanghai" },
  CAN: { city: "Guangzhou", zone: "Asia/Shanghai" },
  HKG: { city: "Hong Kong", zone: "Asia/Hong_Kong" },
  TPE: { city: "Taipei", zone: "Asia/Taipei" },
  SIN: { city: "Singapore", zone: "Asia/Singapore" },
  KUL: { city: "Kuala Lumpur", zone: "Asia/Kuala_Lumpur" },
  BKK: { city: "Bangkok", zone: "Asia/Bangkok" },
  CGK: { city: "Jakarta", zone: "Asia/Jakarta" },
  MNL: { city: "Manila", zone: "Asia/Manila" },
  SYD: { city: "Sydney", zone: "Australia/Sydney" },
  LHR: { city: "London", zone: "Europe/London" },
  CDG: { city: "Paris", zone: "Europe/Paris" },
  FRA: { city: "Frankfurt", zone: "Europe/Berlin" },
  JFK: { city: "New York", zone: "America/New_York" },
  LAX: { city: "Los Angeles", zone: "America/Los_Angeles" },
  SFO: { city: "San Francisco", zone: "America/Los_Angeles" },
};

export const airport = (code: string | null | undefined): Airport | null => (code ? (AIRPORTS[code.toUpperCase()] ?? null) : null);
