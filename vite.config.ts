import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import svgr from "vite-plugin-svgr";
import { defineConfig, lazyPlugins } from "vite-plus";

const baseConfig = defineConfig({
  lint: {
    ignorePatterns: ["/src/route-tree.gen.ts"],
    options: { typeAware: true },
    plugins: ["typescript", "unicorn", "oxc", "react", "jsx-a11y"],
    rules: {
      "no-eval": "error",
      "no-new-func": "error",
      "no-script-url": "error",
      "typescript/no-floating-promises": "error",
      "typescript/no-explicit-any": "error",
      "typescript/no-implied-eval": "error",
      "react/rules-of-hooks": "error",
      "react/exhaustive-deps": "error",
      "react/error-boundaries": "error",
      "react/globals": "error",
      "react/immutability": "error",
      "react/incompatible-library": "error",
      "react/preserve-manual-memoization": "error",
      "react/purity": "error",
      "react/refs": "error",
      "react/set-state-in-effect": "error",
      "react/set-state-in-render": "error",
      "react/static-components": "error",
      "react/use-memo": "error",
      "react/void-use-memo": "error",
      "react/no-array-index-key": "error",
      "react/no-danger": "error",
      "react/jsx-no-script-url": "error",
      "react/jsx-no-target-blank": "error",
      "jsx-a11y/alt-text": "error",
      "jsx-a11y/control-has-associated-label": "error",
    },
    overrides: [
      {
        files: ["src/**/*"],
        rules: {
          "eslint/no-restricted-imports": [
            "error",
            {
              patterns: [
                {
                  regex: "^(?:\\.{1,2}(?:/|$)|@src/|/src/)",
                  message: "Use the repository-root @/ alias for local imports.",
                },
              ],
            },
          ],
        },
      },
      {
        files: ["**/*.test.ts", "**/*.test.tsx"],
        rules: { "typescript/no-explicit-any": "off" },
      },
    ],
  },
  fmt: {
    ignorePatterns: ["/src/route-tree.gen.ts"],
    sortImports: { internalPattern: ["@/"] },
    sortTailwindcss: {
      stylesheet: "./src/tailwind.css",
      functions: ["clsx", "cn"],
      preserveWhitespace: true,
    },
  },
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: "node",
    globals: false,
  },
});

export default defineConfig(({ command, mode }) => {
  const isE2E = command === "serve" && mode === "development" && Boolean(process.env.OFTC_E2E_URL);

  return {
    ...baseConfig,
    define: { "import.meta.env.OFTC_E2E": JSON.stringify(isE2E) },
    ...(isE2E ? { envDir: false } : {}),
    plugins: lazyPlugins(() => {
      if (process.env.VITEST === "true") return [];

      return [
        tailwindcss(),
        tanstackStart({ router: { generatedRouteTree: "route-tree.gen.ts" } }),
        viteReact({ compiler: true }),
        cloudflare({
          viteEnvironment: { name: "ssr" },
          ...(isE2E
            ? {
                persistState: { path: process.env.OFTC_E2E_DATABASE_PATH ?? ".cloudflare/e2e" },
                inspectorPort: false,
              }
            : {}),
        }),
        svgr(),
      ];
    }),
  };
});
