/**
 * Destinations for the new-trip flow: well-known cities with what a new trip needs (centre,
 * time zone, currency, city pack). Static data; anything else can be typed as free text.
 */
export interface City {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  lat: number;
  lng: number;
  timezone: string;
  currency: string;
  cityPack?: string;
}

const C = (id: string, name: string, country: string, cc: string, lat: number, lng: number, tz: string, cur: string, pack?: string): City => ({
  id, name, country, countryCode: cc, lat, lng, timezone: tz, currency: cur, cityPack: pack,
});

export const CITIES: City[] = [
  C("seoul", "Seoul", "South Korea", "KR", 37.5665, 126.978, "Asia/Seoul", "KRW", "seoul"),
  C("busan", "Busan", "South Korea", "KR", 35.1796, 129.0756, "Asia/Seoul", "KRW"),
  C("jeju", "Jeju", "South Korea", "KR", 33.4996, 126.5312, "Asia/Seoul", "KRW"),
  C("gyeongju", "Gyeongju", "South Korea", "KR", 35.8562, 129.2247, "Asia/Seoul", "KRW"),
  C("tokyo", "Tokyo", "Japan", "JP", 35.6762, 139.6503, "Asia/Tokyo", "JPY"),
  C("kyoto", "Kyoto", "Japan", "JP", 35.0116, 135.7681, "Asia/Tokyo", "JPY"),
  C("osaka", "Osaka", "Japan", "JP", 34.6937, 135.5023, "Asia/Tokyo", "JPY"),
  C("sapporo", "Sapporo", "Japan", "JP", 43.0618, 141.3545, "Asia/Tokyo", "JPY"),
  C("fukuoka", "Fukuoka", "Japan", "JP", 33.5904, 130.4017, "Asia/Tokyo", "JPY"),
  C("taipei", "Taipei", "Taiwan", "TW", 25.033, 121.5654, "Asia/Taipei", "TWD"),
  C("hongkong", "Hong Kong", "China", "HK", 22.3193, 114.1694, "Asia/Hong_Kong", "HKD"),
  C("shanghai", "Shanghai", "China", "CN", 31.2304, 121.4737, "Asia/Shanghai", "CNY"),
  C("beijing", "Beijing", "China", "CN", 39.9042, 116.4074, "Asia/Shanghai", "CNY"),
  C("singapore", "Singapore", "Singapore", "SG", 1.3521, 103.8198, "Asia/Singapore", "SGD"),
  C("kualalumpur", "Kuala Lumpur", "Malaysia", "MY", 3.139, 101.6869, "Asia/Kuala_Lumpur", "MYR"),
  C("penang", "Penang", "Malaysia", "MY", 5.4164, 100.3327, "Asia/Kuala_Lumpur", "MYR"),
  C("bangkok", "Bangkok", "Thailand", "TH", 13.7563, 100.5018, "Asia/Bangkok", "THB"),
  C("chiangmai", "Chiang Mai", "Thailand", "TH", 18.7883, 98.9853, "Asia/Bangkok", "THB"),
  C("bali", "Bali", "Indonesia", "ID", -8.3405, 115.092, "Asia/Makassar", "IDR"),
  C("hanoi", "Hanoi", "Vietnam", "VN", 21.0278, 105.8342, "Asia/Ho_Chi_Minh", "VND"),
  C("hcmc", "Ho Chi Minh City", "Vietnam", "VN", 10.8231, 106.6297, "Asia/Ho_Chi_Minh", "VND"),
  C("manila", "Manila", "Philippines", "PH", 14.5995, 120.9842, "Asia/Manila", "PHP"),
  C("sydney", "Sydney", "Australia", "AU", -33.8688, 151.2093, "Australia/Sydney", "AUD"),
  C("melbourne", "Melbourne", "Australia", "AU", -37.8136, 144.9631, "Australia/Melbourne", "AUD"),
  C("auckland", "Auckland", "New Zealand", "NZ", -36.8485, 174.7633, "Pacific/Auckland", "NZD"),
  C("london", "London", "United Kingdom", "GB", 51.5072, -0.1276, "Europe/London", "GBP"),
  C("paris", "Paris", "France", "FR", 48.8566, 2.3522, "Europe/Paris", "EUR"),
  C("rome", "Rome", "Italy", "IT", 41.9028, 12.4964, "Europe/Rome", "EUR"),
  C("barcelona", "Barcelona", "Spain", "ES", 41.3874, 2.1686, "Europe/Madrid", "EUR"),
  C("amsterdam", "Amsterdam", "Netherlands", "NL", 52.3676, 4.9041, "Europe/Amsterdam", "EUR"),
  C("berlin", "Berlin", "Germany", "DE", 52.52, 13.405, "Europe/Berlin", "EUR"),
  C("zurich", "Zurich", "Switzerland", "CH", 47.3769, 8.5417, "Europe/Zurich", "CHF"),
  C("istanbul", "Istanbul", "Türkiye", "TR", 41.0082, 28.9784, "Europe/Istanbul", "TRY"),
  C("dubai", "Dubai", "United Arab Emirates", "AE", 25.2048, 55.2708, "Asia/Dubai", "AED"),
  C("newyork", "New York", "United States", "US", 40.7128, -74.006, "America/New_York", "USD"),
  C("sanfrancisco", "San Francisco", "United States", "US", 37.7749, -122.4194, "America/Los_Angeles", "USD"),
  C("losangeles", "Los Angeles", "United States", "US", 34.0522, -118.2437, "America/Los_Angeles", "USD"),
  C("vancouver", "Vancouver", "Canada", "CA", 49.2827, -123.1207, "America/Vancouver", "CAD"),
  C("mexicocity", "Mexico City", "Mexico", "MX", 19.4326, -99.1332, "America/Mexico_City", "MXN"),
];

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");

export function searchCities(q: string, limit = 6): City[] {
  const n = norm(q.trim());
  if (!n) return [];
  return CITIES.map((c) => ({ c, s: norm(c.name).startsWith(n) ? 2 : norm(`${c.name} ${c.country}`).includes(n) ? 1 : 0 }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.c);
}

/** the country a trip is in, by its time zone (KR, JP…); null when no city we know shares it */
export const countryOf = (timezone: string): string | null => CITIES.find((c) => c.timezone === timezone)?.countryCode ?? null;

/** ISO currencies offered in settings and trip setup. */
export const CURRENCIES = ["SGD", "KRW", "JPY", "USD", "EUR", "GBP", "AUD", "NZD", "CAD", "CHF", "CNY", "HKD", "TWD", "MYR", "THB", "IDR", "VND", "PHP", "INR", "AED", "TRY", "MXN"];
