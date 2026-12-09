// Writes one HTML file into demo/docs for each docs page, so every page has
// an address of its own on a static host. A page's title is the first line
// of its Markdown file and its description comes from the frontmatter.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises"
import { order } from "../demo/site/nav.ts"

const sourceOf = (slug) =>
  slug === "roadmap"
    ? new URL("../ROADMAP.md", import.meta.url)
    : new URL(`../demo/site/content/${slug}.md`, import.meta.url)

const escape = (text) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")

const html = ({ slug, title, description }) => `<!doctype html>
<html lang="en" data-page="${slug}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="description" content="${escape(description)}" />
    <title>${escape(title)} | effect-table</title>
    <script>
      // The colour scheme, set before the first paint: the visitor's choice, or else the system's.
      const stored = (() => { try { return localStorage.getItem("theme") } catch { return null } })()
      document.documentElement.classList.toggle("dark", stored === null ? matchMedia("(prefers-color-scheme: dark)").matches : stored === "dark")
    </script>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="../site/docs.ts"></script>
  </body>
</html>
`

const folder = new URL("../demo/docs/", import.meta.url)
await rm(folder, { recursive: true, force: true })
await mkdir(folder, { recursive: true })

for (const slug of order) {
  const source = await readFile(sourceOf(slug), "utf8")
  const title = /^# (.+)$/m.exec(source)?.[1]
  if (title === undefined) throw new Error(`${slug}: the page needs a first line such as "# Title"`)
  const description = /^description: (.+)$/m.exec(source)?.[1] ?? "What is done and what is planned for effect-table."
  await writeFile(new URL(`${slug}.html`, folder), html({ slug, title, description }))
}

console.log(`Wrote ${order.length} pages to demo/docs`)
