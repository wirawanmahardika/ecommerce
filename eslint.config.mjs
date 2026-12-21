import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Modular Monolith boundary enforcement
  {
    files: ["app/**/*.{ts,tsx}", "src/**/*.{ts,tsx}"],
    ignores: ["src/modules/*/schema.ts", "src/shared/db/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/src/modules/*/*", "!@/src/modules/*/client"],
              message:
                "Import from the module's public entry point (@/src/modules/<module> or @/src/modules/<module>/client) instead of internal files.",
            },
            {
              group: ["@/src/shared/db/schema"],
              message:
                "Do not import the aggregated schema barrel directly. Import tables from your own module's ./schema.ts or call another module's public API.",
            },
          ],
        },
      ],
    },
  },
  // Keep src/shared domain-agnostic (except src/shared/db which registers schemas)
  {
    files: ["src/shared/**/*.{ts,tsx}"],
    ignores: ["src/shared/db/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/src/modules", "@/src/modules/**"],
              message:
                "src/shared must remain domain-agnostic and cannot import from src/modules.",
            },
          ],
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
    "perf/**",
  ]),
]);

export default eslintConfig;
