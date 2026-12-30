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
  C("busan", "Busan", "South Korea", "KR", 35.1577, 129.0592, "Asia/Seoul", "KRW", "busan"),
  C("jeju", "Jeju", "South Korea", "KR", 33.4996, 126.5312, "Asia/Seoul", "KRW", "jeju"),
  C("gyeongju", "Gyeongju", "South Korea", "KR", 35.8562, 129.2247, "Asia/Seoul", "KRW"),
  C("tokyo", "Tokyo", "Japan", "JP", 35.6812, 139.7671, "Asia/Tokyo", "JPY", "tokyo"),
  C("kyoto", "Kyoto", "Japan", "JP", 35.0116, 135.7681, "Asia/Tokyo", "JPY", "kyoto"),
  C("osaka", "Osaka", "Japan", "JP", 34.6937, 135.5023, "Asia/Tokyo", "JPY", "osaka"),
  C("sapporo", "Sapporo", "Japan", "JP", 43.0618, 141.3545, "Asia/Tokyo", "JPY", "sapporo"),
  C("fukuoka", "Fukuoka", "Japan", "JP", 33.5904, 130.4017, "Asia/Tokyo", "JPY", "fukuoka"),
  C("naha", "Okinawa (Naha)", "Japan", "JP", 26.2144, 127.6792, "Asia/Tokyo", "JPY", "naha"),
  C("taipei", "Taipei", "Taiwan", "TW", 25.0478, 121.517, "Asia/Taipei", "TWD", "taipei"),
  C("kaohsiung", "Kaohsiung", "Taiwan", "TW", 22.6314, 120.3019, "Asia/Taipei", "TWD", "kaohsiung"),
  C("hongkong", "Hong Kong", "Hong Kong", "HK", 22.3193, 114.1694, "Asia/Hong_Kong", "HKD", "hongkong"),
  C("macau", "Macau", "Macau", "MO", 22.1937, 113.5399, "Asia/Macau", "MOP", "macau"),
  C("shanghai", "Shanghai", "China", "CN", 31.2304, 121.4737, "Asia/Shanghai", "CNY", "shanghai"),
  C("beijing", "Beijing", "China", "CN", 39.9042, 116.4074, "Asia/Shanghai", "CNY", "beijing"),
  C("shenzhen", "Shenzhen", "China", "CN", 22.5431, 114.0579, "Asia/Shanghai", "CNY", "shenzhen"),
  C("guangzhou", "Guangzhou", "China", "CN", 23.1291, 113.2644, "Asia/Shanghai", "CNY", "guangzhou"),
  C("chengdu", "Chengdu", "China", "CN", 30.6574, 104.0659, "Asia/Shanghai", "CNY", "chengdu"),
  C("chongqing", "Chongqing", "China", "CN", 29.5574, 106.5772, "Asia/Shanghai", "CNY", "chongqing"),
  C("hangzhou", "Hangzhou", "China", "CN", 30.2741, 120.1551, "Asia/Shanghai", "CNY", "hangzhou"),
  C("singapore", "Singapore", "Singapore", "SG", 1.3521, 103.8198, "Asia/Singapore", "SGD"),
  C("kualalumpur", "Kuala Lumpur", "Malaysia", "MY", 3.139, 101.6869, "Asia/Kuala_Lumpur", "MYR", "kualalumpur"),
  C("penang", "Penang", "Malaysia", "MY", 5.4164, 100.3327, "Asia/Kuala_Lumpur", "MYR", "penang"),
  C("johorbahru", "Johor Bahru", "Malaysia", "MY", 1.463, 103.764, "Asia/Kuala_Lumpur", "MYR", "johorbahru"),
  C("malacca", "Malacca", "Malaysia", "MY", 2.1944, 102.2491, "Asia/Kuala_Lumpur", "MYR", "malacca"),
  C("kotakinabalu", "Kota Kinabalu", "Malaysia", "MY", 5.9804, 116.0735, "Asia/Kuching", "MYR", "kotakinabalu"),
  C("bangkok", "Bangkok", "Thailand", "TH", 13.7563, 100.5018, "Asia/Bangkok", "THB", "bangkok"),
  C("chiangmai", "Chiang Mai", "Thailand", "TH", 18.7883, 98.9853, "Asia/Bangkok", "THB", "chiangmai"),
  C("phuket", "Phuket", "Thailand", "TH", 7.8965, 98.2965, "Asia/Bangkok", "THB", "phuket"),
  C("bali", "Bali", "Indonesia", "ID", -8.69, 115.17, "Asia/Makassar", "IDR", "bali"),
  C("jakarta", "Jakarta", "Indonesia", "ID", -6.1754, 106.8272, "Asia/Jakarta", "IDR", "jakarta"),
  C("yogyakarta", "Yogyakarta", "Indonesia", "ID", -7.7926, 110.3658, "Asia/Jakarta", "IDR", "yogyakarta"),
  C("hanoi", "Hanoi", "Vietnam", "VN", 21.0287, 105.8524, "Asia/Ho_Chi_Minh", "VND", "hanoi"),
  C("hcmc", "Ho Chi Minh City", "Vietnam", "VN", 10.7725, 106.698, "Asia/Ho_Chi_Minh", "VND", "hcmc"),
  C("danang", "Da Nang", "Vietnam", "VN", 16.0682, 108.2243, "Asia/Ho_Chi_Minh", "VND", "danang"),
  C("manila", "Manila", "Philippines", "PH", 14.5995, 120.9842, "Asia/Manila", "PHP", "manila"),
  C("cebu", "Cebu", "Philippines", "PH", 10.3157, 123.8854, "Asia/Manila", "PHP", "cebu"),
  C("siemreap", "Siem Reap", "Cambodia", "KH", 13.3545, 103.8552, "Asia/Phnom_Penh", "KHR", "siemreap"),
  C("sydney", "Sydney", "Australia", "AU", -33.8688, 151.2093, "Australia/Sydney", "AUD", "sydney"),
  C("melbourne", "Melbourne", "Australia", "AU", -37.8136, 144.9631, "Australia/Melbourne", "AUD", "melbourne"),
  C("perth", "Perth", "Australia", "AU", -31.9523, 115.8613, "Australia/Perth", "AUD", "perth"),
  C("goldcoast", "Gold Coast", "Australia", "AU", -28.0023, 153.4296, "Australia/Brisbane", "AUD", "goldcoast"),
  C("auckland", "Auckland", "New Zealand", "NZ", -36.8485, 174.7633, "Pacific/Auckland", "NZD"),
  C("london", "London", "United Kingdom", "GB", 51.5072, -0.1276, "Europe/London", "GBP", "london"),
  C("paris", "Paris", "France", "FR", 48.8566, 2.3522, "Europe/Paris", "EUR", "paris"),
  C("rome", "Rome", "Italy", "IT", 41.9028, 12.4964, "Europe/Rome", "EUR", "rome"),
  C("barcelona", "Barcelona", "Spain", "ES", 41.3874, 2.1686, "Europe/Madrid", "EUR", "barcelona"),
  C("amsterdam", "Amsterdam", "Netherlands", "NL", 52.3676, 4.9041, "Europe/Amsterdam", "EUR", "amsterdam"),
  C("berlin", "Berlin", "Germany", "DE", 52.52, 13.405, "Europe/Berlin", "EUR"),
  C("zurich", "Zurich", "Switzerland", "CH", 47.3769, 8.5417, "Europe/Zurich", "CHF"),
  C("istanbul", "Istanbul", "Türkiye", "TR", 41.0082, 28.9784, "Europe/Istanbul", "TRY"),
  C("dubai", "Dubai", "United Arab Emirates", "AE", 25.2048, 55.2708, "Asia/Dubai", "AED", "dubai"),
  C("newyork", "New York", "United States", "US", 40.758, -73.9855, "America/New_York", "USD", "newyork"),
  C("sanfrancisco", "San Francisco", "United States", "US", 37.788, -122.4075, "America/Los_Angeles", "USD", "sanfrancisco"),
  C("losangeles", "Los Angeles", "United States", "US", 34.0522, -118.2437, "America/Los_Angeles", "USD", "losangeles"),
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

/**
 * the country a trip is in, by its time zone (KR, JP…); null when no city we know shares it.
 * A zone can cover more than one country (Asia/Bangkok is also northern Vietnam's): the first row wins.
 */
export const countryOf = (timezone: string): string | null => CITIES.find((c) => c.timezone === timezone)?.countryCode ?? null;

/** ISO currencies offered in settings and trip setup. */
export const CURRENCIES = ["SGD", "KRW", "JPY", "USD", "EUR", "GBP", "AUD", "NZD", "CAD", "CHF", "CNY", "HKD", "TWD", "MYR", "THB", "IDR", "VND", "PHP", "INR", "AED", "TRY", "MXN", "MOP", "KHR"];
