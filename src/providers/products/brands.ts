/** Brands whose own shop can be searched (D137). Each address was checked on 2027-01-03: it answers a search and says it's the brand's own. */
export interface Brand {
  name: string;
  host: string;
  /** what the shop runs on, which decides how it's searched */
  shop: "shopify" | "cafe24";
  /** other ways people write it: a regex source */
  also?: string;
}
const on = (shop: Brand["shop"], rows: [name: string, host: string, also?: string][]): Brand[] => rows.map(([name, host, also]) => ({ name, host, shop, also }));

export const BRANDS: Brand[] = [
  ...on("shopify", [
    ["Nonfiction", "nonfiction.com", "논픽션"],
    ["COSRX", "www.cosrx.com", "코스알엑스"],
    ["Beauty of Joseon", "beautyofjoseon.com", "조선미녀"],
    ["Anua", "anua.com", "아누아"],
    ["Laneige", "us.laneige.com", "라네즈"],
    ["Innisfree", "us.innisfree.com", "이니스프리"],
    ["SKIN1004", "www.skin1004.com", "스킨1004"],
    ["Medicube", "medicube.us", "메디큐브"],
    ["TIRTIR", "tirtir.global", "티르티르"],
    ["mixsoon", "mixsoon.us", "믹순"],
    ["Haruharu Wonder", "haruharuwonder.com", "haruharu|하루하루원더"],
    ["Biodance", "biodance.com", "바이오던스"],
    ["fwee", "fwee.us", "퓌"],
    ["Dasique", "dasique.com", "데이지크"],
    ["Elorea", "elorea.com"],
    ["Torriden", "torriden.us", "토리든"],
    ["Ma:nyo", "manyo.us", "manyo( factory)?|마녀공장"],
    ["By Wishtrend", "wishtrend.com", "바이위시트렌드"],
    ["Missha", "misshaus.com", "미샤"],
    ["Banila Co", "banilausa.com", "바닐라코"],
    ["Neogen", "neogenlab.us", "네오젠"],
    ["Heimish", "heimish.us", "헤이미쉬"],
    ["AXIS-Y", "www.axis-y.com", "axis y|엑시스와이"],
    ["Tocobo", "tocobo.us", "토코보"],
    ["Mediheal", "medihealus.com", "메디힐"],
    ["Sulwhasoo", "us.sulwhasoo.com", "설화수"],
    ["Cheong Kwan Jang", "kgcus.com", "jung kwan jang|정관장"],
    ["Snow Peak", "www.snowpeak.com", "スノーピーク"],
    ["Kinto", "kinto-usa.com"],
    ["Hario", "www.hario-usa.com", "ハリオ"],
    ["Tatcha", "tatcha.com"],
    ["DHC", "www.dhccare.com"],
    ["Royce", "www.roycechocolate.com", "royce'|ロイズ"],
    ["BAPE", "us.bape.com", "a bathing ape"],
    ["Zojirushi", "www.zojirushi.com", "象印"],
  ]),
  ...on("cafe24", [
    ["Round Lab", "roundlab.co.kr", "roundlab|라운드랩"],
    ["Matin Kim", "matinkim.com", "matinkim|마뗑킴"],
    ["Some By Mi", "somebymi.com", "somebymi|썸바이미"],
    ["Isntree", "isntree.com", "이즈앤트리"],
    ["Numbuzin", "numbuzin.com", "넘버즈인"],
    ["Illiyoon", "illiyoon.com", "일리윤"],
    ["rom&nd", "romand.co.kr", "romand|롬앤"],
    ["hince", "hince.co.kr", "힌스"],
    ["VT Cosmetics", "vt-cosmetics.com", "vt reedle shot|브이티"],
    ["Hera", "hera.com", "헤라"],
    ["Benton", "bentoncosmetic.com", "벤튼"],
    ["Marithé François Girbaud", "marithe-official.com", "marith[eé]|마리떼"],
    ["Mardi Mercredi", "mardimercredi.com", "마르디 메크르디"],
    ["Kirsh", "kirsh.co.kr", "키르시"],
    ["Stand Oil", "standoil.kr", "standoil|스탠드오일"],
    ["OSOI", "osoi.co.kr", "오소이"],
    ["Andersson Bell", "anderssonbell.com", "앤더슨벨"],
    ["Low Classic", "lowclassic.com", "로우클래식"],
    ["Granhand", "granhand.com", "그랑핸드"],
  ]),
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const PATTERNS = BRANDS.map((brand) => ({ brand, re: new RegExp(`(?<![\\p{L}\\p{N}])(?:${escape(brand.name)}|${brand.also ?? escape(brand.name)})(?![\\p{L}\\p{N}])`, "iu") }));

/** "NONFICTION Santal Cream" → the brand, and "Santal Cream"; null without a brand we know, or with nothing but the brand */
export function splitBrand(text: string): { brand: Brand; rest: string } | null {
  for (const { brand, re } of PATTERNS) {
    if (!re.test(text)) continue;
    // "VT reedle shot": the product's own name says the brand
    const rest = (brand.name === "VT Cosmetics" ? text.replace(/\bvt( cosmetics)?\b|브이티/i, " ") : text.replace(re, " ")).replace(/\s+/g, " ").trim();
    return wordsOf(rest).length ? { brand, rest } : null;
  }
  return null;
}

const SIZE = /\b\d+(\.\d+)?\s?(ml|g|kg|oz|cm|mm|l|pcs|pack|ea)\b/g;
/** "200 ml" → "200ml" */
export const sizeOf = (text: string) => text.toLowerCase().match(SIZE)?.[0].replace(/\s/g, "") ?? null;

/** the words that say which product: no sizes or fillers */
export const wordsOf = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(SIZE, " ")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w && !/^(the|a|an|of|for|and|with|from|in|x|new|official)$/.test(w))
    .slice(0, 8);
