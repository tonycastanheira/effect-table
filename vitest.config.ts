import { defineConfig } from "vitest/config"

const at = (path: string) => new URL(path, import.meta.url).pathname

// The package's own name points at the source, so the tests never need a build.
// The published package points at `dist` instead: see `exports` in package.json.
export const alias = [
  { find: /^effect-table\/effect-ui$/, replacement: at("./src/effect-ui/index.ts") },
  { find: /^effect-table$/, replacement: at("./src/index.ts") }
]

export default defineConfig({
  resolve: { alias },
  test: {
    // `bun run test:coverage` measures how much of the library the tests run.
    // The demo site and the styled block are not the published package.
    coverage: { provider: "v8", include: ["src/**"], reporter: ["text-summary", "lcov"] }
  }
})
