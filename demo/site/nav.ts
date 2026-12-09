// The docs' pages, in the order the sidebar lists them. A slug is the name of
// the page's Markdown file in `content/` and of its HTML file in `docs/`.
import type { IconName } from "./icons.ts"

export interface Group {
  readonly title: string
  readonly pages: ReadonlyArray<string>
}

export const groups: ReadonlyArray<Group> = [
  { title: "Start here", pages: ["index", "installation", "first-table"] },
  { title: "Core concepts", pages: ["columns", "table-state", "parts-and-bindings", "without-a-ui"] },
  {
    title: "Guides",
    pages: ["sorting-and-filtering", "selection", "grouping", "sub-rows", "editing", "virtual-rows", "server-side-rows"]
  },
  { title: "Project", pages: ["block", "accessibility", "roadmap"] }
]

/** Every slug, in reading order: what "previous" and "next" walk. */
export const order: ReadonlyArray<string> = groups.flatMap((group) => group.pages)

/** The three ways into the docs, shown above the sidebar's groups. */
export const entries: ReadonlyArray<{ readonly slug: string; readonly label: string; readonly icon: IconName }> = [
  { slug: "index", label: "Get started", icon: "rocket" },
  { slug: "sorting-and-filtering", label: "Examples", icon: "play" },
  { slug: "parts-and-bindings", label: "Reference", icon: "book" }
]

/** The address of a docs page, from a page `root` folders below the site's top. */
export const docsHref = (options: { readonly root: string; readonly slug: string }): string =>
  `${options.root}docs/${options.slug === "index" ? "" : options.slug + ".html"}`
