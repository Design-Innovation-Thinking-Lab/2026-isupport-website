import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Raw HTML injection must go through lib/sanitize-html.ts. Each allowed use
    // carries an eslint-disable-next-line comment that says why it is safe.
    rules: {
      "react/no-danger": "error",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Local tooling outputs and repository references are not application source.
    ".claude/**",
    ".npm-cache/**",
    "reference/**",
  ]),
]);

export default eslintConfig;
