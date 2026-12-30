import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Next.js only fills in env variables for the browser when the name is written out in full
const ENV_NAME = {
  selector: "MemberExpression[computed=true][object.object.name='process'][object.property.name='env']",
  message: "Write process.env.NAME in full: a computed name is always undefined in the browser.",
};
// A city's or country's data is fetched when a trip needs it (D124): one import elsewhere puts it in every page
// ("." for "/": a selector's regex can't hold a slash)
const PACK_DATA = "(city-packs|country-guides).data.";
const packRules = (regex) => ({
  "no-restricted-syntax": ["error", ENV_NAME, { selector: `ImportExpression[source.value=/${regex}/]`, message: PACK_MESSAGE }],
  "no-restricted-imports": ["error", { patterns: [{ regex, message: PACK_MESSAGE }] }],
});
const PACK_MESSAGE = "Load pack data with loadCityPack / loadCountryGuide (src/city-packs/generated.ts holds the only imports).";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: packRules(PACK_DATA),
  },
  {
    // next to the data, a relative path reaches it too
    files: ["src/city-packs/**/*.ts", "src/country-guides/**/*.ts"],
    rules: packRules(`${PACK_DATA}|^\\.+.data.`),
  },
  {
    files: ["src/city-packs/generated.ts", "src/**/*.test.{ts,tsx}", "src/**/*.fixture.ts"],
    rules: { "no-restricted-syntax": ["error", ENV_NAME], "no-restricted-imports": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // generated or copied
    "public/maplibre/**",
    "public/draco/**",
    "playwright-report/**",
    "test-results/**",
  ]),
]);

export default eslintConfig;
