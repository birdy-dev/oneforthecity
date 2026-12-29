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
      "typescript/no-floating-promises": "error",
      "typescript/no-explicit-any": "error",
      "react/rules-of-hooks": "error",
      "react/exhaustive-deps": "error",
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
