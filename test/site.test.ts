// The docs' sidebar, Markdown files and HTML files name the same pages.
import { describe, expect, test } from "vitest"
import { entries, groups, order } from "../demo/site/nav.ts"

const names = (files: Record<string, unknown>, extension: string) =>
  Object.keys(files).map((path) => path.slice(path.lastIndexOf("/") + 1, -extension.length)).sort()

const markdown = import.meta.glob("../demo/site/content/*.md", { query: "?raw", eager: true, import: "default" }) as Record<string, string>
const html = import.meta.glob("../demo/docs/*.html", { query: "?raw", eager: true, import: "default" }) as Record<string, string>

describe("the docs' pages", () => {
  test("every page in the sidebar has a Markdown file, and every file is in the sidebar", () => {
    // The roadmap page is drawn from ROADMAP.md at the top of the repository.
    expect([...names(markdown, ".md"), "roadmap"].sort()).toEqual([...order].sort())
  })

  test("every page has an HTML file that names it: run `bun run pages` after adding one", () => {
    expect(names(html, ".html")).toEqual([...order].sort())
    for (const [path, source] of Object.entries(html)) {
      const slug = path.slice(path.lastIndexOf("/") + 1, -".html".length)
      expect(source).toContain(`data-page="${slug}"`)
    }
  })

  test("no page is listed twice, and the shortcuts lead to pages that exist", () => {
    expect(new Set(order).size).toBe(order.length)
    expect(groups.every((group) => group.pages.length > 0)).toBe(true)
    expect(entries.every((entry) => order.includes(entry.slug))).toBe(true)
  })

  test("a link from one page to another leads to a page that exists", () => {
    for (const [path, source] of Object.entries(markdown)) {
      const links = [...source.matchAll(/\]\(([a-z-]+)\.html\)/g)].map((match) => match[1])
      for (const link of links) expect(order, `${path} links to ${link}.html`).toContain(link)
    }
  })
})
