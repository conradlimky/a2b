/** The currency used in a country (ISO codes); undefined when it isn't listed here. */
const BY_CURRENCY: Record<string, string> = {
  EUR: "AD AT BE BG CY DE EE ES FI FR GP GR HR IE IT LT LU LV MC ME MQ MT NL PT RE SI SK SM VA XK",
  USD: "EC GU MP PR SV TC US VG VI",
  GBP: "GB GG IM JE",
  AUD: "AU KI NR TV",
  NZD: "CK NU NZ",
  CHF: "CH LI",
  DKK: "DK FO GL",
  NOK: "NO SJ",
  MAD: "EH MA",
  ILS: "IL PS",
  XOF: "BF BJ CI GW ML NE SN TG",
  XAF: "CF CG CM GA GQ TD",
  XPF: "NC PF WF",
  XCD: "AG AI DM GD KN LC MS VC",
  AED: "AE", ALL: "AL", AMD: "AM", ARS: "AR", AZN: "AZ", BAM: "BA", BBD: "BB", BDT: "BD", BHD: "BH", BMD: "BM", BND: "BN", BOB: "BO",
  BRL: "BR", BSD: "BS", BTN: "BT", BWP: "BW", BZD: "BZ", CAD: "CA", CLP: "CL", CNY: "CN", COP: "CO", CRC: "CR", CVE: "CV", CZK: "CZ",
  DOP: "DO", DZD: "DZ", EGP: "EG", ETB: "ET", FJD: "FJ", GEL: "GE", GHS: "GH", GTQ: "GT", HKD: "HK", HNL: "HN", HUF: "HU", IDR: "ID",
  INR: "IN", ISK: "IS", JMD: "JM", JOD: "JO", JPY: "JP", KES: "KE", KGS: "KG", KHR: "KH", KRW: "KR", KWD: "KW", KYD: "KY", KZT: "KZ",
  LAK: "LA", LKR: "LK", MDL: "MD", MGA: "MG", MKD: "MK", MMK: "MM", MNT: "MN", MOP: "MO", MUR: "MU", MVR: "MV", MXN: "MX", MYR: "MY",
  NAD: "NA", NGN: "NG", NIO: "NI", NPR: "NP", OMR: "OM", PAB: "PA", PEN: "PE", PGK: "PG", PHP: "PH", PKR: "PK", PLN: "PL", PYG: "PY",
  QAR: "QA", RON: "RO", RSD: "RS", RWF: "RW", SAR: "SA", SCR: "SC", SEK: "SE", SGD: "SG", THB: "TH", TND: "TN", TRY: "TR", TTD: "TT",
  TWD: "TW", TZS: "TZ", UAH: "UA", UGX: "UG", UYU: "UY", UZS: "UZ", VND: "VN", VUV: "VU", WST: "WS", ZAR: "ZA", ZMW: "ZM",
};
const BY_COUNTRY = new Map(Object.entries(BY_CURRENCY).flatMap(([cur, list]) => list.split(" ").map((cc) => [cc, cur] as const)));

export const currencyOf = (countryCode: string): string | undefined => BY_COUNTRY.get(countryCode);
