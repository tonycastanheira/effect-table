// A page of the docs: the sidebar, the page's Markdown and its outline. Each
// HTML file in `docs/` names its page in `data-page` and loads this.
import { Effect, Layer, Option, Schema } from "effect"
import { Command, Mount, Query, UiSchema } from "effect/ui"
import { BrowserHost, Html, HtmlMount, Markdown } from "effect/ui/html"
import { Drawer, NavigationLinks } from "effect/ui/kit"
import { cn } from "#lib/cn"
import { DrawerBackdrop, DrawerPopup, DrawerViewport } from "#ui/drawer"
import roadmap from "../../ROADMAP.md"
import { Example as BlockExample } from "../examples/block.ts"
import { Example as EditableExample } from "../examples/editable.ts"
import { Example as FullExample } from "../examples/full.ts"
import { Example as GroupedExample } from "../examples/grouped.ts"
import { Example as NativeExample } from "../examples/native.ts"
import { Example as ServerExample, GetInvoices } from "../examples/server.ts"
import { Example as TreeExample } from "../examples/tree.ts"
import { Example as VirtualExample } from "../examples/virtual.ts"
import { Example as WideExample } from "../examples/wide.ts"
import { Eyebrow, SiteFooter, SiteHeader } from "./chrome.ts"
import { CodeBlock } from "./code.ts"
import { CopyText, isDark, SetTheme } from "./commands.ts"
import { Icon } from "./icons.ts"
import { islandDefinitions } from "./islands.ts"
import { docsHref, entries, groups, order } from "./nav.ts"
import "../styles/site.css"

const root = "../"
const href = (slug: string) => docsHref({ root, slug })

// Every page, compiled to a document by Effect UI's Markdown plugin when the site is built.
const files = import.meta.glob<{ readonly default: Markdown.DocumentEncoded; readonly frontmatter?: { readonly description?: string } }>(
  "./content/*.md",
  { eager: true }
)

interface Page {
  readonly slug: string
  readonly title: string
  readonly description: string | undefined
  readonly document: Markdown.Document
}

const plain = (content: ReadonlyArray<Markdown.Inline>): string =>
  content.map((inline) =>
    inline._tag === "Text" || inline._tag === "InlineCode"
      ? inline.value
      : "content" in inline
      ? plain(inline.content)
      : ""
  ).join("")

const pageOf = (options: {
  readonly slug: string
  readonly encoded: Markdown.DocumentEncoded
  readonly description?: string | undefined
}): Page => {
  const document = Markdown.decodeDocument(options.encoded)
  // A page's first line is its title, which the layout draws itself.
  const [first, ...rest] = document.blocks
  const titled = first !== undefined && first._tag === "Heading" && first.level === 1
  return {
    slug: options.slug,
    title: titled ? plain(first.content) : options.slug,
    description: options.description,
    document: titled ? { ...document, blocks: rest } : document
  }
}

const pages: ReadonlyMap<string, Page> = new Map([
  ...Object.entries(files).map(([path, file]) => {
    const slug = path.slice(path.lastIndexOf("/") + 1, -".md".length)
    return [slug, pageOf({ slug, encoded: file.default, description: file.frontmatter?.description })] as const
  }),
  ["roadmap", pageOf({ slug: "roadmap", encoded: roadmap, description: "What is done and what is planned, compared with TanStack Table." })] as const
])

const slug = document.documentElement.dataset.page ?? "index"
const page = pages.get(slug) ?? pages.get("index")!
const titleOf = (name: string): string => pages.get(name)?.title ?? name

const idOf = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")

// The page's second and third level headings, for the outline. A heading
// that repeats another's text gets a number after its id.
const outline = page.document.blocks.reduce<ReadonlyArray<{ readonly id: string; readonly text: string; readonly level: number }>>(
  (found, block) => {
    if (block._tag !== "Heading" || block.level < 2 || block.level > 3) return found
    const text = plain(block.content)
    const base = idOf(text)
    const taken = found.filter((heading) => heading.id === base || heading.id.startsWith(base + "-")).length
    return [...found, { id: taken === 0 ? base : `${base}-${taken + 1}`, text, level: block.level }]
  },
  []
)

const position = order.indexOf(page.slug)
const previous = position > 0 ? order[position - 1] : undefined
const next = position >= 0 ? order[position + 1] : undefined

const Message = UiSchema.TaggedEnum({
  ToggledTheme: {},
  CopiedCode: { code: Schema.String },
  ToggledMenu: { open: Schema.Boolean },
  HeadingOnScreen: { id: Schema.String, onScreen: Schema.Boolean }
})
type Message = typeof Message.Type

const linkClass = "font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"

const sideLink = "flex items-center gap-2.5 rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground " +
  "data-[active]:bg-accent data-[active]:font-medium data-[active]:text-foreground"

// The sidebar's links, drawn in the sidebar and again in the drawer on a narrow screen.
const Sidebar = (h: Html.H<Message>, options: { readonly key: string }) =>
  NavigationLinks(h, {
    key: options.key,
    props: { orientation: "vertical" },
    view: (nav) =>
      nav.root(h.nav.attr("aria-label", "Docs")).children(
        nav.list(h.ul.class("grid gap-0.5 border-b pb-4")).children(
          entries.map((entry) =>
            nav.item(h.li.key(entry.slug)).children(
              nav.link({ element: h.a.attr("href", href(entry.slug)).class(sideLink), active: false }).children(
                Icon(h, { name: entry.icon }),
                entry.label
              )
            )
          )
        ),
        groups.map((group) =>
          h.div.key(group.title).class("mt-6").children(
            h.h2.class("px-3 text-sm font-semibold").children(group.title),
            nav.list(h.ul.class("mt-2 grid gap-0.5")).children(
              group.pages.map((name) =>
                nav.item(h.li.key(name)).children(
                  nav.link({ element: h.a.attr("href", href(name)).class(sideLink), active: name === page.slug }).children(
                    titleOf(name)
                  )
                )
              )
            )
          )
        )
      )
  })

const examples = {
  full: FullExample,
  native: NativeExample,
  grouped: GroupedExample,
  tree: TreeExample,
  editable: EditableExample,
  virtual: VirtualExample,
  wide: WideExample,
  server: ServerExample,
  block: BlockExample
} as const

const Docs = Html.component({
  name: "Docs",
  model: Schema.Struct({
    dark: Schema.Boolean,
    copied: Schema.NullOr(Schema.String),
    menu: Schema.Boolean,
    // The headings on screen, and the one the outline marks.
    onScreen: Schema.Array(Schema.String),
    active: Schema.NullOr(Schema.String)
  }),
  message: Message
}).make({
  init: () => ({ dark: isDark(), copied: null, menu: false, onScreen: [], active: outline[0]?.id ?? null }),
  update: {
    ToggledTheme: ($) =>
      $.set({ ...$.model, dark: !$.model.dark }).run(SetTheme.make({ dark: !$.model.dark }).pipe(Command.asNoop)),
    CopiedCode: ($, { code }) => $.set({ ...$.model, copied: code }).run(CopyText.make({ text: code }).pipe(Command.asNoop)),
    ToggledMenu: ($, { open }) => $.evolve({ menu: open }),
    HeadingOnScreen: ($, { id, onScreen }) => {
      const visible = onScreen ? [...$.model.onScreen.filter((other) => other !== id), id] : $.model.onScreen.filter((other) => other !== id)
      // The first heading on screen, in the page's order. With none, the last one marked stays.
      const first = outline.find((heading) => visible.includes(heading.id))
      return $.evolve({ onScreen: visible, active: first?.id ?? $.model.active })
    }
  },
  view: (h, model) => {
    // Headings are drawn in order, so the nth one drawn is the nth of the outline.
    let drawn = 0
    const body = Markdown.viewBlocks(h, page.document, {
      views: {
        Heading: (h, heading, content) => {
          const entry = heading.level === 2 || heading.level === 3 ? outline[drawn++] : undefined
          const element = heading.level <= 2
            ? h.h2.class("mt-14 mb-4 text-[31px] leading-tight font-semibold tracking-tight")
            : heading.level === 3
            ? h.h3.class("mt-10 mb-3 text-[22px] leading-snug font-semibold tracking-tight")
            : h.h4.class("mt-8 mb-2 text-base font-semibold")
          if (entry === undefined) return element.children(content)
          return element.attr("id", entry.id).onMount(
            HtmlMount.OnScreen({ rootMargin: "-80px 0px -55% 0px" }).pipe(
              Mount.map((onScreen) => Message.HeadingOnScreen({ id: entry.id, onScreen }))
            )
          ).children(content)
        },
        Paragraph: (h, _paragraph, content) => h.p.class("my-5 text-base leading-7 text-[var(--prose)]").children(content),
        Link: (h, link, content) => {
          const external = /^https?:/.test(link.url)
          return h.a.attr("href", link.url).class(linkClass).children(
            content,
            external ? h.span.class("sr-only").children(" (another site)") : undefined
          )
        },
        InlineCode: (h, { value }) =>
          h.code.class("rounded-sm border bg-card px-1.5 py-0.5 font-mono text-[0.85em] text-foreground").children(value),
        Strong: (h, _strong, content) => h.strong.class("font-semibold text-foreground").children(content),
        CodeBlock: (h, block) =>
          CodeBlock(h, {
            class: "my-6",
            code: block.value,
            language: Option.getOrElse(block.language, () => "text"),
            title: Option.getOrUndefined(block.meta),
            copied: model.copied === block.value.replace(/\n+$/, ""),
            onCopy: (code) => Message.CopiedCode({ code })
          }),
        List: (h, list, items) =>
          (list.isOrdered ? h.ol.class("list-decimal") : h.ul.class("list-disc")).class(
            "my-5 grid gap-2 pl-6 text-base leading-7 text-[var(--prose)] marker:text-muted-foreground"
          ).children(items),
        ListItem: (h, item, blocks) =>
          Option.match(item.checked, {
            onNone: () => h.li.class("[&>p]:my-0").children(blocks),
            // A task: its box is drawn, and the words "Done" or "Planned" are there for a screen reader.
            onSome: (checked) =>
              h.li.class("-ml-6 flex list-none gap-3 [&>div>p]:my-0").children(
                h.span.class(cn(
                  "mt-1.5 inline-flex size-4 shrink-0 items-center justify-center rounded-sm border",
                  checked && "border-success bg-success/15 text-success"
                )).attr("aria-hidden", "true").children(checked ? Icon(h, { name: "check", class: "size-3" }) : undefined),
                h.div.class("min-w-0").children(
                  h.span.class("sr-only").children(checked ? "Done: " : "Planned: "),
                  blocks
                )
              )
          }),
        Blockquote: (h, _quote, blocks) =>
          h.div.attr("role", "note").class("my-6 rounded-lg border bg-card/60 px-5 py-1 [&>p]:my-3 [&>p]:text-[15px]").children(blocks),
        ThematicBreak: (h) => h.hr.class("my-10"),
        Table: (h, _table, headerRow, bodyRows) =>
          h.div.attrs({ tabindex: "0", role: "region", "aria-label": "Table" }).class("my-6 overflow-x-auto rounded-lg border").children(
            h.table.class("w-full min-w-[34rem] border-collapse text-left text-sm").children(
              h.thead.class("bg-card/60").children(headerRow),
              h.tbody.children(bodyRows)
            )
          ),
        TableRow: (h, _row, cells) => h.tr.class("border-b last:border-b-0").children(cells),
        TableCell: (h, _cell, content, _alignment, isHeader) =>
          isHeader
            ? h.th.attr("scope", "col").class(
              "border-b px-4 py-2.5 font-mono text-[11px] font-medium tracking-[0.12em] whitespace-nowrap text-muted-foreground uppercase"
            ).children(content)
            : h.td.class("px-4 py-2.5 align-top leading-6 text-[var(--prose)]").children(content)
      },
      islands: Markdown.islandsFor(islandDefinitions, {
        // A table to try, in a frame that says so.
        Example: (h, { name }) =>
          h.section.attr("aria-label", "Live example").class("my-8 overflow-hidden rounded-lg border").children(
            h.div.class("flex items-center gap-2 border-b bg-card/60 px-4 py-2").children(
              h.span.class("size-2 rounded-full bg-success").attr("aria-hidden", "true"),
              Eyebrow(h).children("Live example")
            ),
            h.div.class("p-4").children(examples[name](h, { key: "example-" + name }))
          ),
        // The feature grid on the welcome page.
        Features: (h) =>
          h.div.class("my-6 overflow-hidden rounded-lg border").children(
            Eyebrow(h, { class: "border-b bg-card/60 px-4 py-2.5" }).children("Out of the box"),
            h.dl.class("grid sm:grid-cols-2").children(
              features.map(([name, text]) =>
                h.div.key(name).class("border-b px-4 py-3.5 sm:odd:border-r sm:[&:nth-last-child(-n+2)]:border-b-0").children(
                  h.dt.class("text-sm font-semibold").children(name),
                  h.dd.class("mt-0.5 text-sm text-muted-foreground").children(text)
                )
              )
            )
          ),
        // A numbered way through the docs.
        Path: (h) =>
          h.ol.class("my-6 grid gap-3").children(
            path.map(([name, text], index) =>
              h.li.key(name).children(
                h.a.attr("href", href(name)).class("flex items-start gap-4 rounded-lg border p-4 hover:bg-card").children(
                  h.span.class("font-mono text-[11px] tracking-[0.14em] text-muted-foreground").attr("aria-hidden", "true").children(
                    String(index + 1).padStart(2, "0")
                  ),
                  h.span.class("min-w-0 flex-1").children(
                    h.span.class("block text-[15px] font-semibold").children(titleOf(name)),
                    h.span.class("block text-sm text-muted-foreground").children(text)
                  ),
                  Icon(h, { name: "arrowRight", class: "mt-1 size-4 text-muted-foreground" })
                )
              )
            )
          )
      })
    })

    return h.div.class("min-h-screen").children(
      SiteHeader(h, {
        root,
        section: groups[2]!.pages.includes(page.slug) ? "examples" : "docs",
        dark: model.dark,
        onToggleTheme: () => Message.ToggledTheme(),
        // The sidebar's links in a drawer, for a screen too narrow for the sidebar.
        start: Drawer(h, {
          key: "menu",
          props: { open: model.menu, swipeDirection: "left" },
          onEmit: {
            RequestedOpen: () => Message.ToggledMenu({ open: true }),
            RequestedClose: () => Message.ToggledMenu({ open: false }),
            Settled: () => undefined,
            Snapped: () => undefined
          },
          view: (drawer) =>
            h.div.class("lg:hidden").children(
              drawer.trigger(
                h.button.attr("aria-label", "Docs menu").class(
                  "-ml-1 inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                )
              ).children(Icon(h, { name: "menu", class: "size-5" })),
              drawer.portal(h.div)?.children(
                DrawerBackdrop(h, drawer),
                DrawerViewport(h, drawer).children(
                  DrawerPopup(h, drawer, { class: "w-[min(20rem,85%)]" }).children(
                    h.div.class("flex items-center justify-between border-b px-4 py-3").children(
                      drawer.title(h.h2.class("text-sm font-semibold")).children("Docs"),
                      drawer.close(
                        h.button.attr("aria-label", "Close menu").class(
                          "inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                        )
                      ).children(Icon(h, { name: "close", class: "size-5" }))
                    ),
                    drawer.content(h.div.class("min-h-0 flex-1 touch-pan-y overflow-y-auto p-3")).children(
                      Sidebar(h, { key: "drawer-links" })
                    )
                  )
                )
              )
            )
        })
      }),
      h.div.class("lg:grid lg:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[240px_minmax(0,1fr)_240px]").children(
        h.aside.attr("aria-label", "Docs sidebar").class(
          "sticky top-16 hidden h-[calc(100vh-4rem)] overflow-y-auto border-r p-4 lg:block"
        ).children(Sidebar(h, { key: "sidebar-links" })),
        h.main.attr("id", "content").class("min-w-0 px-5 py-12 sm:px-12").children(
          h.article.class("mx-auto max-w-[704px]").children(
            h.h1.class("text-4xl font-semibold tracking-tight text-balance sm:text-[48px] sm:leading-[1.1]").children(page.title),
            page.description === undefined
              ? undefined
              : h.p.key("lead").class("mt-5 text-lg leading-8 text-pretty text-muted-foreground").children(page.description),
            h.div.key("body").class("mt-10").children(body),
            h.nav.key("pager").attr("aria-label", "Previous and next page").class("mt-16 grid gap-3 border-t pt-8 sm:grid-cols-2").children(
              previous === undefined ? h.span.key("none") : h.a.key("previous").attr("href", href(previous)).class(
                "rounded-lg border p-4 hover:bg-card"
              ).children(
                h.span.class("block font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase").children("Previous"),
                h.span.class("mt-1 block text-[15px] font-semibold").children(titleOf(previous))
              ),
              next === undefined ? undefined : h.a.key("next").attr("href", href(next)).class(
                "rounded-lg border p-4 text-right hover:bg-card"
              ).children(
                h.span.class("block font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase").children("Next"),
                h.span.class("mt-1 block text-[15px] font-semibold").children(titleOf(next))
              )
            )
          )
        ),
        h.aside.attr("aria-label", "Page outline").class(
          "sticky top-16 hidden h-[calc(100vh-4rem)] overflow-y-auto border-l p-4 xl:block"
        ).children(
          outline.length === 0 ? undefined : h.nav.attr("aria-labelledby", "outline-title").children(
            h.h2.attr("id", "outline-title").class("border-b pb-3 text-sm font-semibold").children("On this page"),
            h.ul.class("mt-3 grid gap-0.5").children(
              outline.map((heading) =>
                h.li.key(heading.id).children(
                  h.a.attrs({ href: "#" + heading.id, "aria-current": heading.id === model.active ? "location" : undefined }).class(cn(
                    "block py-1.5 text-sm text-muted-foreground hover:text-foreground",
                    "aria-[current]:font-medium aria-[current]:text-foreground",
                    heading.level === 3 && "pl-3"
                  )).children(heading.text)
                )
              )
            )
          )
        )
      ),
      SiteFooter(h, { root })
    )
  }
})

const features = [
  ["Columns from a Schema", "One column for each field, with its header, kind and options."],
  ["State you can store", "The table's state is a Schema, checked when it is read back."],
  ["Sorting", "One column or several, with an order that suits each kind of value."],
  ["Filtering and search", "Text, number range, date range, options and yes/no."],
  ["Selection and pages", "Select-all for a page, Shift-click for a range."],
  ["Column layout", "Hide, move, resize and pin columns, by pointer or keyboard."],
  ["Grouping and totals", "Rows under headings, with a sum, mean or your own function."],
  ["Sub-rows", "Rows that hold rows, drawn as a tree."],
  ["Editable cells", "Drafts checked against the row's Schema."],
  ["Large data", "Virtual rows, and pages fetched from a server."]
] as const

const path = [
  ["installation", "Get the code and run the examples."],
  ["first-table", "A sortable, searchable table in one component."],
  ["columns", "How a Schema becomes columns, and how to change them."],
  ["table-state", "The one value that says what the table shows."],
  ["parts-and-bindings", "Everything DataTable hands your view."]
] as const

Effect.runFork(Layer.launch(
  BrowserHost.mount(Docs, {}, document.getElementById("app")!).pipe(
    Layer.provide(GetInvoices.layer),
    Layer.provide(Query.layer())
  )
))
