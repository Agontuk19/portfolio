import nextVitals from "eslint-config-next/core-web-vitals";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

/** Forbid imports that point upward: app → features → components and lib. */
const forbidImports = (files, layers, message) => ({
  files,
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          { group: layers.flatMap((layer) => [`@/${layer}/**`, `../**/${layer}/**`]), message },
        ],
      },
    ],
  },
});

export default defineConfig([
  globalIgnores([
    ".next/**",
    "next-env.d.ts",
    "playwright-report/**",
    "test-results/**",
    "src/lib/api/schema.gen.ts",
  ]),
  ...nextVitals,
  {
    files: ["**/*.{ts,tsx}"],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: { parserOptions: { projectService: true } },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/lib/env.ts"],
    rules: {
      "no-restricted-properties": [
        "error",
        { object: "process", property: "env", message: "Read configuration through @/lib/env." },
      ],
    },
  },
  forbidImports(["src/features/**"], ["app", "features"], "Compose features in app/."),
  forbidImports(
    ["src/components/**", "src/lib/**"],
    ["app", "features"],
    "Shared code must not depend on features or routes.",
  ),
]);
