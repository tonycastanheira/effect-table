import tailwindcss from "@tailwindcss/vite"
import { Schema } from "effect"
import { markdown } from "effect/ui/html/MarkdownVite"
import { defineConfig } from "vite"
import { islandDefinitions } from "./site/islands.ts"
import { alias } from "../vitest.config.ts"
import { order } from "./site/nav.ts"

export default defineConfig({
  // Relative, so the built site works from any folder, such as a project page.
  base: "./",
  // The package's own name points at the source, as it does in the tests.
  resolve: { alias },
  plugins: [
    tailwindcss(),
    // Each docs page is a Markdown file, compiled to a document when the site
    // is built. A page outside what Effect UI's Markdown reads fails the build.
    markdown({
      islands: islandDefinitions,
      frontmatter: [{ files: "site/content/**", schema: Schema.Struct({ description: Schema.String }) }]
    })
  ],
  build: {
    outDir: "../dist-site",
    emptyOutDir: true,
    // The homepage, and one HTML file for each docs page. `bun run pages` writes those.
    rollupOptions: { input: ["demo/index.html", ...order.map((slug) => `demo/docs/${slug}.html`)] }
  }
})
