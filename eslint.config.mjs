import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Next.js only fills in env variables for the browser when the name is written out in full
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "MemberExpression[computed=true][object.object.name='process'][object.property.name='env']",
          message: "Write process.env.NAME in full: a computed name is always undefined in the browser.",
        },
      ],
    },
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
