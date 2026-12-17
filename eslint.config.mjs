import { defineConfig, globalIgnores } from "eslint/config"
import nextVitals from "eslint-config-next/core-web-vitals"
import nextTs from "eslint-config-next/typescript"
import boundaries from "eslint-plugin-boundaries"

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "next-env.d.ts",
    "scripts/**",
  ]),
  {
    plugins: {
      boundaries,
    },
    settings: {
      "boundaries/include": ["src/**/*"],
      "boundaries/elements": [
        { type: "app", pattern: "src/app/**/*", partialMatch: false },
        { type: "feature", pattern: "src/features/*/**/*", capture: ["featureName"], partialMatch: false },
        { type: "ui", pattern: "src/components/ui/**/*", partialMatch: false },
        { type: "layout", pattern: "src/components/layout/**/*", partialMatch: false },
        { type: "engine-sim", pattern: "src/engines/sim/**/*", partialMatch: false },
        { type: "engine-bio3d", pattern: "src/engines/bio3d/**/*", partialMatch: false },
        { type: "hooks", pattern: "src/hooks/**/*", partialMatch: false },
        { type: "stores", pattern: "src/stores/**/*", partialMatch: false },
        { type: "lib", pattern: "src/lib/**/*", partialMatch: false },
      ],
    },
    rules: {
      "boundaries/dependencies": [
        "error",
        {
          default: "allow",
          policies: [
            {
              from: {
                element: {
                  type: ["ui", "hooks", "lib", "stores", "engine-sim", "engine-bio3d"],
                },
              },
              disallow: {
                to: {
                  element: {
                    type: ["feature", "app"],
                  },
                },
              },
              message:
                "Shared layer must NEVER import upward from features/ or app/ (pro-ui-ux boundary rule).",
            },
            {
              from: {
                element: {
                  type: "engine-sim",
                },
              },
              disallow: {
                to: {
                  element: {
                    type: ["ui", "layout", "hooks", "stores", "feature", "app", "engine-bio3d"],
                  },
                },
              },
              message:
                "Pure simulation math engine (src/engines/sim) must remain framework-agnostic (BR06-08).",
            },
          ],
        },
      ],
    },
  },
  // Belt-and-suspenders restriction ensuring shared layers never import features/ or app/ via alias
  {
    files: [
      "src/components/ui/**/*.{ts,tsx}",
      "src/hooks/**/*.{ts,tsx}",
      "src/lib/**/*.{ts,tsx}",
      "src/stores/**/*.{ts,tsx}",
      "src/engines/**/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/features/*", "@/features/**", "@/app/*", "@/app/**"],
              message:
                "Shared components/ui, hooks, lib, stores, and engines MUST NOT import from features/ or app/.",
            },
          ],
        },
      ],
    },
  },
  // Strict purity guard for deterministic simulation math (zero React/DOM/Next imports)
  {
    files: ["src/engines/sim/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "react", message: "src/engines/sim must be pure TypeScript without React." },
            { name: "react-dom", message: "src/engines/sim must be pure TypeScript without React DOM." },
          ],
          patterns: [
            {
              group: ["next/*", "next/**", "@/components/*", "@/features/*", "@/app/*", "three", "@react-three/*"],
              message: "src/engines/sim must stay pure deterministic TypeScript (client/server parity).",
            },
          ],
        },
      ],
    },
  },
])

export default eslintConfig
