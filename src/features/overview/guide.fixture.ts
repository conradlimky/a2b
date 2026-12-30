/** A made-up country guide for tests: every kind of row, and blanks where a real one has them. */
import type { CountryGuide } from "@/city-packs/types";

const source = null;
const app = (name: string, kind: string, marks: [boolean | null, boolean | null, boolean | null] = [null, null, null], local?: string): CountryGuide["apps"][number] => ({
  name,
  local,
  for: kind as CountryGuide["apps"][number]["for"],
  does: `Does ${name}`,
  url: `https://example.com/${encodeURIComponent(name)}`,
  english: marks[0],
  foreignCard: marks[1],
  foreignNumber: marks[2],
  source,
});

export const GUIDE: CountryGuide = {
  code: "ZZ",
  name: "Zedland",
  checked: "2026-12-30",
  mapApp: "google",
  holidays: { dates: {}, source },
  apps: [
    app("Hailo", "taxi", [true, false, null], "ヘイロー"),
    app("Stormwatch", "weather"),
    app("Mapper", "maps", [true, true, true]),
    app("Shelters", "safety"),
    app("Cabby", "taxi"),
    app("Oddity", "podcasts"),
  ],
  essentials: {
    emergency: [
      { label: "Police", number: "110", source },
      { label: "Ambulance", number: "119", source },
      { label: "Fire", number: "119", source },
      { label: "Visitor hotline", number: "+81 50 3816 2787", source },
    ],
    plugs: { types: ["A", "B"], volts: 100, hz: "50/60", source },
    entry: { value: "Visa-free, 90 days", source },
    payment: { value: "Cards in cities, cash at small shops", source },
    tipping: null,
    water: { value: "Tap water is safe", source },
    sim: { value: "eSIM or airport SIM", source },
    driving: { value: "Left", source },
    transitCard: { value: "Zedcard", source },
    taxFree: { value: "From Z5,000 in one shop", source },
  },
};
