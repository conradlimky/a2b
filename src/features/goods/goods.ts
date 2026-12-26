/** Which 3D thing stands for a list item, and its colour, both read from its name. Pure. */
import { seeded } from "@/lib/seeded";

export type Good =
  | "tshirt" | "trousers" | "jacket" | "socks" | "underwear" | "beanie" | "gloves" | "scarf" | "spikes" | "helmet" | "washbag" | "bottle" | "charger" | "papers" | "pills"
  | "pouch" | "camera" | "brolly" | "warmer" | "snack" | "ramen" | "drink" | "cream" | "mask" | "shoebox" | "gift" | "gadget" | "book" | "ticket" | "parcel" | "shoes" | "boots";

const RULES: [RegExp, Good][] = [
  [/sheet mask|face mask|face pack|\bmasks?\b/i, "mask"],
  [/hand warmer|heat ?pack|hot ?pack|heattech patch/i, "warmer"],
  [/ramen|ramyeon|ramyun|noodle|buldak|shin ramyun/i, "ramen"],
  [/crampon|spikes?\b|cleat/i, "spikes"],
  [/helmet|goggles/i, "helmet"],
  [/\bboots?\b/i, "boots"],
  [/insole|laces/i, "pouch"],
  [/shoes?\b|sneakers?|trainers|slippers|sandals|flip.?flops|loafers|heels/i, "shoes"],
  [/thermals?\b|base ?layer|heattech|long johns|t-?shirts?|\btees?\b|\btops?\b|shirts?\b|blouse|polo|vest|pyjamas|pajamas|swim/i, "tshirt"],
  [/jacket|coat|hoodie|fleece|sweater|jumper|cardigan|\bdown\b|parka|puffer|sweatshirt|windbreaker|\bdress/i, "jacket"],
  [/trousers|pants|jeans|shorts|leggings|skirt|joggers|chinos/i, "trousers"],
  [/socks?\b/i, "socks"],
  [/underwear|boxers?|briefs|knickers|panties|\bbras?\b/i, "underwear"],
  [/gloves?|mittens?/i, "gloves"],
  [/beanie|\bhats?\b|\bcaps?\b|earmuff/i, "beanie"],
  [/scarf|scarves|neck ?warmer|gaiter|shawl|towel|blanket/i, "scarf"],
  [/umbrella|brolly|poles?\b|tripod|selfie stick/i, "brolly"],
  [/toiletr|wash ?bag|toothbrush|razor|make-?up|hair ?dryer/i, "washbag"],
  [/sun ?screen|sun ?block|cream|lotion|serum|toner|cushion|moisturi|shampoo|conditioner|toothpaste|cleanser|\blip|cosmetic|perfume|essence|skin ?care|\bgel\b/i, "cream"],
  [/soju|sake|beer|wine|whisk|makgeolli|umeshu|\bcola\b|juice/i, "drink"],
  [/thermos|flask|bottle|tumbler|water/i, "bottle"],
  [/charger|power ?bank|adapt|cables?\b|plug|batter(y|ies)|usb/i, "charger"],
  [/passport|visa|insurance|documents?|print|itinerary|\bcards?\b|\bid\b|cash|money/i, "papers"],
  [/tickets?\b|\bpass\b|booking|\bresort\b|t-?money/i, "ticket"],
  [/pills?|medicine|medication|paracetamol|panadol|plasters?|first.?aid|tablets?|vitamins?|ginseng/i, "pills"],
  [/camera|lens|gopro|film\b/i, "camera"],
  [/book|kindle|notebook|diary|manga|album|photocard/i, "book"],
  [/snack|crisps|chips|biscuits?|cookies?|chocolate|sweets|candy|almonds?|seaweed|\bgim\b|pepero|pocky|kit ?kat|mochi|tteok|nuts|tea\b|coffee|matcha/i, "snack"],
  [/headlamp|torch|phone|laptop|ipad|headphones?|earbuds|earphones|speaker|game|switch|gadget|console|figure|keyboard|watch\b/i, "gadget"],
  [/souvenirs?|gifts?|presents?|keyring|magnet|plush|toy|doll/i, "gift"],
  [/laundry|bags?\b|pouch|wallet|purse|glasses|lenses|jewell?ery/i, "pouch"],
];
export const goodFor = (text: string): Good => RULES.find(([re]) => re.test(text))?.[1] ?? "parcel";

const NAMED: [RegExp, string][] = [
  [/black/i, "#2a2c38"], [/white|cream\b|ivory/i, "#f6f1e6"], [/gr[ea]y|silver/i, "#9aa0b4"], [/navy/i, "#26357a"], [/blue|denim|jeans/i, "#2f6fd0"], [/red/i, "#d92a3a"],
  [/pink/i, "#ff7fb2"], [/green|army|olive|khaki/i, "#5d7a3a"], [/yellow|gold/i, "#ffc629"], [/orange/i, "#ff7a3c"], [/purple|violet/i, "#7a4be0"], [/brown|camel|tan\b|beige/i, "#b98a5a"],
];
const TINTS = ["#ff7a3c", "#1f7fd6", "#ef2f86", "#27b38a", "#ffc629", "#7a4be0", "#e0452b", "#14a3b8", "#3a3f6b", "#f6a5c5"];
export const tintFor = (text: string): string => NAMED.find(([re]) => re.test(text))?.[1] ?? TINTS[Math.floor(seeded(text.toLowerCase())() * TINTS.length)];

export interface Cell { x: number; z: number; size: number }
/** Lays n things side by side in a w × d tray, as big as fits: rows from the back, `size` = the side of each one's square. */
export function cells(n: number, w: number, d: number): Cell[] {
  if (n < 1) return [];
  let best = { cols: 1, size: 0 };
  for (let cols = 1; cols <= n; cols++) {
    const size = Math.min(w / cols, d / Math.ceil(n / cols));
    if (size > best.size + 1e-6) best = { cols, size };
  }
  const rows = Math.ceil(n / best.cols);
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / best.cols);
    const inRow = row === rows - 1 ? n - row * best.cols : best.cols;
    return { x: ((i % best.cols) - (inRow - 1) / 2) * (w / best.cols), z: (row - (rows - 1) / 2) * (d / rows), size: best.size };
  });
}
