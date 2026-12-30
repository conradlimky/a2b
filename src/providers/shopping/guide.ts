/**
 * The built-in shopping guide: no key, no network. Prices are what to expect, not live ones.
 * `src` marks figures that come from a page (checked 27 Dec 2026); the rest are our own ranges.
 */
import { shopBranches } from "@/city-packs/shops";
import { countryGuide, loadCountryGuide } from "@/country-guides/load";
import type { Hire, Shop, ShoppingProvider, ShoppingTip, TaxRefund } from "./types";

interface Entry {
  /** read from the start of a word: "lip" is lipstick, not slippers */
  match: RegExp;
  shops: Shop[];
  price?: [low: number, high: number, per: string];
  deals?: string[];
  src?: string;
}
interface Country {
  currency: string;
  refund: TaxRefund;
  entries: Entry[];
}

const s = (name: string, local?: string): Shop => ({ name, local });

const KR_ = {
  olive: s("Olive Young", "올리브영"), daiso: s("Daiso", "다이소"), lotte: s("Lotte Mart", "롯데마트"), emart: s("Emart", "이마트"), cu: s("CU", "CU"), gs: s("GS25", "GS25"),
  uniqlo: s("Uniqlo", "유니클로"), spao: s("SPAO", "스파오"), musinsa: s("Musinsa Standard", "무신사 스탠다드"), decathlon: s("Decathlon", "데카트론"), jongno: s("Jongno 5-ga outdoor shops", "종로5가 등산용품"),
  abc: s("ABC-Mart", "ABC마트"), himart: s("Lotte Himart", "롯데하이마트"), kyobo: s("Kyobo Book Centre", "교보문고"), artbox: s("Artbox", "아트박스"), hbaf: s("HBAF Store", "바프 스토어"), pharmacy: s("Pharmacy", "약국"),
};
const OLIVE_SALE = "Olive Young's big sale runs four times a year: March, June, September and December";
const CVS = "Convenience stores mark 1+1 and 2+1 offers on the shelf; they change every month";
const SUNDAYS = "Many big supermarkets close on the 2nd and 4th Sunday";
const DAISO = "Everything at Daiso is ₩5,000 or less"; // https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=203851
const OUTDOOR = "Winter gear is marked down from January";

const KOREA: Country = {
  currency: "KRW",
  // https://english.visitkorea.or.kr/svc/contents/infoBscView.do?vcontsId=248765
  refund: { min: 15000, currency: "KRW", how: ["Under ₩1,000,000: many shops take it off at the till, up to ₩5,000,000 a trip", "Otherwise keep the refund slip for the airport. Bring your passport"] },
  entries: [
    { match: /sheet ?masks?|face ?masks?|mask ?packs?/i, shops: [KR_.olive, KR_.daiso, KR_.lotte], price: [1000, 4000, "a sheet"], deals: ["Boxes of 10 cost less a sheet, often 1+1", OLIVE_SALE] },
    { match: /sun ?(screen|cream|block|stick)/i, shops: [KR_.olive, KR_.daiso], price: [10000, 25000, "a tube"], deals: ["Look for 1+1 boxes", OLIVE_SALE] },
    // a perfume house, whose Santal Cream is a scent: https://kream.co.kr/brands/nonfiction, https://www.kurly.com/goods/1000085013
    { match: /nonfiction/i, shops: [s("Nonfiction", "논픽션")], price: [88000, 198000, "a bottle, 30 to 100 ml"], src: "kream.co.kr, kurly.com" },
    { match: /serum|toner|(?<!ice[ -])cream|cushion|essence|lip|make-?up|cosmetic|skin ?care|cleanser|perfume|lotion/i, shops: [KR_.olive, KR_.daiso], price: [10000, 35000, "each"], deals: ["Look for 1+1 boxes", OLIVE_SALE] },
    { match: /hand ?warmers?|hot ?packs?|heat ?packs?/i, shops: [KR_.daiso, KR_.cu, KR_.gs], price: [500, 1500, "each"], deals: ["Packs of 10 at Daiso or a supermarket cost less each", DAISO] },
    { match: /crampon|aizen|aijen|spikes?\b/i, shops: [KR_.jongno, KR_.decathlon, KR_.daiso], price: [5000, 30000, "a pair"], deals: [OUTDOOR] },
    { match: /trekking pole|hiking pole|walking pole/i, shops: [KR_.decathlon, KR_.jongno], price: [15000, 60000, "a pair"], deals: [OUTDOOR] },
    { match: /helmet|goggles/i, shops: [KR_.decathlon, KR_.jongno], price: [30000, 150000, "each"], deals: ["Ski resorts and the rental shops near them hire these by the day", OUTDOOR] },
    { match: /head ?lamp|torch/i, shops: [KR_.decathlon, KR_.jongno, KR_.daiso], price: [5000, 40000, "each"], deals: [DAISO] },
    { match: /hiking (shoe|boot)|\bboots?\b/i, shops: [KR_.decathlon, KR_.jongno, KR_.abc], price: [60000, 200000, "a pair"], deals: [OUTDOOR] },
    { match: /slippers?|flip.?flops?/i, shops: [KR_.daiso, KR_.abc], price: [3000, 30000, "a pair"], deals: [DAISO] },
    { match: /shoes?\b|sneakers?|trainers/i, shops: [KR_.abc, KR_.musinsa], price: [50000, 140000, "a pair"] },
    { match: /thermal|heattech|base ?layer|long johns/i, shops: [KR_.uniqlo, KR_.spao, KR_.musinsa], price: [13000, 30000, "each"], deals: ["Uniqlo drops a few prices every week"] },
    { match: /shell|ski (jacket|pants)|waterproof|gore/i, shops: [KR_.decathlon, KR_.jongno], price: [60000, 250000, "each"], deals: [OUTDOOR] },
    { match: /\bdown\b|puffer|parka|padding|\bcoat|jacket|fleece/i, shops: [KR_.uniqlo, KR_.spao, KR_.musinsa], price: [50000, 200000, "each"], deals: [OUTDOOR] },
    { match: /gloves?|beanie|\bhats?\b|\bcaps?\b|scarf|neck ?warmer|earmuff/i, shops: [KR_.daiso, KR_.uniqlo, KR_.artbox], price: [3000, 25000, "each"], deals: [DAISO] },
    { match: /socks?\b/i, shops: [KR_.daiso, KR_.artbox, KR_.uniqlo], price: [1000, 5000, "a pair"], deals: ["Street stalls in Myeongdong and Hongdae sell them in bundles"] },
    { match: /t?shirts?\b|\btees?\b|hoodie|sweat|sweater|jumper|jeans|trousers|pants|dress|skirt/i, shops: [KR_.musinsa, KR_.spao, KR_.uniqlo], price: [15000, 60000, "each"] },
    // almonds: https://koreaexperience.com/blog/mart-attack-lotte-mart-snacks-2026
    { match: /almonds?|hbaf/i, shops: [KR_.lotte, KR_.hbaf, KR_.cu], price: [7900, 8900, "a 190 g bag"], deals: ["Cheaper at Lotte Mart than in Myeongdong", SUNDAYS], src: "koreaexperience.com" },
    { match: /ramen|ramyeon|ramyun|noodle|buldak/i, shops: [KR_.lotte, KR_.emart, KR_.cu], price: [4000, 6500, "a 5-pack"], deals: [CVS, SUNDAYS], src: "koreaexperience.com (Shin Ramyun, ₩4,200)" },
    // https://www.seoultourism.org/what-to-buy-in-korea/
    { match: /soju/i, shops: [KR_.lotte, KR_.cu, KR_.gs], price: [2000, 8000, "a bottle"], deals: [CVS], src: "seoultourism.org (gift bottles, up to ₩8,000)" },
    { match: /makgeolli|beer|wine|whisk/i, shops: [KR_.lotte, KR_.emart, KR_.cu], price: [2000, 15000, "a bottle"], deals: [CVS] },
    { match: /seaweed|\bgim\b/i, shops: [KR_.lotte, KR_.emart, KR_.daiso], price: [3000, 10000, "a multipack"], deals: ["Gift boxes come with free packs near the holidays", SUNDAYS] },
    { match: /snack|crisps|chips|biscuit|cookie|chocolate|candy|sweets|pepero|tea\b|coffee|ginseng/i, shops: [KR_.lotte, KR_.emart, KR_.cu], price: [1500, 10000, "a pack"], deals: [CVS, SUNDAYS] },
    { match: /charger|power ?bank|cable|adapt|plug|earbuds|headphones/i, shops: [KR_.daiso, KR_.himart, KR_.cu], price: [3000, 40000, "each"], deals: [DAISO] },
    { match: /thermos|flask|tumbler|bottle/i, shops: [KR_.daiso, KR_.lotte, KR_.artbox], price: [5000, 35000, "each"], deals: [DAISO] },
    { match: /umbrella/i, shops: [KR_.daiso, KR_.cu, KR_.gs], price: [3000, 12000, "each"], deals: [DAISO] },
    { match: /medicine|paracetamol|plaster|pain\b|painkiller|cold relief|pills?\b/i, shops: [KR_.pharmacy, KR_.olive], price: [3000, 8000, "a pack"], deals: ["Convenience stores sell a few basics at night"] },
    { match: /album|photocard|book|notebook|stationery|pens?\b/i, shops: [KR_.kyobo, KR_.artbox, KR_.daiso], price: [3000, 25000, "each"] },
    { match: /souvenir|gift|keyring|magnet|plush|doll|toy/i, shops: [KR_.artbox, KR_.daiso, s("Kakao Friends", "카카오프렌즈")], price: [3000, 30000, "each"], deals: [DAISO] },
  ],
};

const JP_ = {
  matsukiyo: s("Matsumoto Kiyoshi", "マツモトキヨシ"), donki: s("Don Quijote", "ドン・キホーテ"), daiso: s("Daiso", "ダイソー"), uniqlo: s("Uniqlo", "ユニクロ"), gu: s("GU", "GU"), workman: s("Workman", "ワークマン"),
  montbell: s("Montbell", "モンベル"), bic: s("Bic Camera", "ビックカメラ"), yodobashi: s("Yodobashi Camera", "ヨドバシカメラ"), loft: s("Loft", "ロフト"), hands: s("Hands", "ハンズ"), abc: s("ABC-Mart", "ABCマート"),
  seven: s("7-Eleven", "セブンイレブン"), kino: s("Kinokuniya", "紀伊國屋書店"), airport: s("Airport shops"),
};
const DONKI = "Don Quijote has coupons for visitors: show your passport at the till";
const BIC = "Electronics shops have coupons for visitors: ask at the till";
const JAPAN: Country = {
  currency: "JPY",
  // https://www.mlit.go.jp/kankocho/tax-free/page01_000001_00028.html · https://www.japan-guide.com/news/tax-free-shopping.html
  refund: { min: 5000, currency: "JPY", how: ["Before tax, in one shop on one day. Show your passport when you pay", "You pay the full price and get the 10% (8% on food) back when you leave Japan"] },
  entries: [
    // https://www.funliday.com/posts/japanese-drugstore-products/ · https://tedasuke-lab.vercel.app/shopping-checklist
    { match: /sheet ?masks?|face ?masks?|mask ?packs?/i, shops: [JP_.matsukiyo, JP_.donki, JP_.loft], price: [300, 1800, "a pack"], deals: ["Packs of 30 or more cost far less a sheet", DONKI], src: "funliday.com, tedasuke-lab" },
    { match: /sun ?(screen|cream|block|stick)|anessa|biore/i, shops: [JP_.matsukiyo, JP_.donki], price: [800, 3000, "a tube"], deals: [DONKI], src: "funliday.com, tedasuke-lab" },
    { match: /serum|toner|(?<!ice[ -])cream|essence|lip|make-?up|cosmetic|skin ?care|cleanser|lotion/i, shops: [JP_.matsukiyo, JP_.loft, JP_.donki], price: [700, 3500, "each"], deals: [DONKI] },
    { match: /kit ?kat/i, shops: [JP_.donki, JP_.seven, JP_.airport], price: [200, 400, "a small bag"], deals: ["Regional flavours sell in their own region and at airports", DONKI], src: "tedasuke-lab" },
    { match: /snack|crisps|chips|biscuit|cookie|chocolate|candy|sweets|pocky|mochi|matcha|tea\b|coffee/i, shops: [JP_.donki, JP_.seven, JP_.airport], price: [200, 1500, "a pack"], deals: [DONKI] },
    { match: /ramen|noodle/i, shops: [JP_.donki, JP_.seven], price: [200, 600, "each"], deals: [DONKI] },
    { match: /sake|whisk|umeshu|beer|wine/i, shops: [JP_.donki, JP_.bic, JP_.airport], price: [500, 6000, "a bottle"], deals: [DONKI] },
    { match: /hand ?warmers?|hot ?packs?|kairo/i, shops: [JP_.matsukiyo, JP_.donki, JP_.daiso], price: [30, 80, "each, in packs of 10"] },
    { match: /thermal|heattech|base ?layer/i, shops: [JP_.uniqlo, JP_.workman], price: [1000, 3000, "each"], deals: ["Uniqlo drops a few prices every week"] },
    { match: /shell|waterproof|hiking|trekking|ski\b|crampon|down\b|puffer|jacket|fleece|(rain|over)?coat/i, shops: [JP_.montbell, JP_.workman, JP_.uniqlo], price: [4000, 30000, "each"] },
    { match: /(snow)?(shoes?|boots?)\b|sneakers?|slippers?|flip.?flops?/i, shops: [JP_.abc, JP_.workman], price: [3000, 15000, "a pair"] },
    { match: /socks?\b|gloves?|beanie|\bhats?\b|scarf|t?shirts?\b|\btees?\b|hoodie|sweat|jeans|trousers|pants|dress|skirt/i, shops: [JP_.uniqlo, JP_.gu, JP_.donki], price: [500, 5000, "each"] },
    { match: /charger|power ?bank|cable|adapt|plug|earbuds|headphones|camera|lens|game/i, shops: [JP_.bic, JP_.yodobashi, JP_.donki], price: [1500, 10000, "each"], deals: [BIC] },
    { match: /umbrella|thermos|flask|tumbler|bottle/i, shops: [JP_.loft, JP_.hands, JP_.daiso], price: [500, 4000, "each"] },
    { match: /medicine|eye ?drops|paracetamol|plaster|pain\b|painkiller|pills?\b/i, shops: [JP_.matsukiyo, JP_.donki], price: [400, 2000, "a pack"], deals: [DONKI] },
    { match: /book|notebook|stationery|pens?\b|manga/i, shops: [JP_.kino, JP_.loft, JP_.daiso], price: [150, 2000, "each"] },
    { match: /souvenir|gift|keyring|magnet|plush|doll|toy|figure/i, shops: [JP_.donki, JP_.loft, JP_.airport], price: [500, 4000, "each"], deals: [DONKI] },
  ],
};

const matches = (e: Entry, text: string) => new RegExp(`\\b(?:${e.match.source})`, "i").test(text);

const COUNTRIES: Record<string, Country> = { KR: KOREA, JP: JAPAN };
/** https://www.newswire.co.kr/newsRead.php?no=1050213 (a hire shop by the resort, 2026/27; checked 28 Dec 2026) */
const HIRE: { at: RegExp; hire: Hire }[] = [
  { at: /konjiam|gonjiam|곤지암/i, hire: { notes: ["Helmets are compulsory at Konjiam", "Price at the Brothers hire shop (곤지암렌탈샵 브라더스) if you book by the day before. The lift pass is extra"], price: { amount: 55000, currency: "KRW", per: "6 h: skis or board, clothes, a helmet, and gloves or socks" } } },
];

/** booked ahead, not bought in a shop */
const NOT_GOODS = /tickets?\b|\bpass\b|flight|hotel|resort|booking|insurance|e-?sim/i;

export const guideShopping: ShoppingProvider = {
  id: "guide",
  async tip({ text, country }): Promise<ShoppingTip> {
    // so `refund` can read the country's guide by the time the tip is shown
    await loadCountryGuide(country);
    const c = country ? COUNTRIES[country] : undefined;
    const e = NOT_GOODS.test(text) ? undefined : c?.entries.find((x) => matches(x, text));
    return {
      shops: e?.shops ?? [],
      price: c && e?.price ? { low: e.price[0], high: e.price[1], per: e.price[2], currency: c.currency } : null,
      deals: e?.deals ?? [],
    };
  },
  branches: shopBranches,
  hire: (place) => HIRE.find((h) => h.at.test(place))?.hire ?? null,
  refund(country) {
    if (!country) return null;
    const rule = countryGuide(country)?.essentials.taxFree?.value;
    return COUNTRIES[country]?.refund ?? (rule ? { min: null, currency: null, how: [rule] } : null);
  },
};
