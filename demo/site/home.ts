// The homepage: what effect-table is, a table to try, and the way into the docs.
import { Effect, Layer, Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { BrowserHost, Html } from "effect/ui/html"
import { Tabs } from "effect/ui/kit"
import { cn } from "#lib/cn"
import { Example as EditableExample } from "../examples/editable.ts"
import { Example as FullExample } from "../examples/full.ts"
import { Example as GroupedExample } from "../examples/grouped.ts"
import { Example as TreeExample } from "../examples/tree.ts"
import { Example as VirtualExample } from "../examples/virtual.ts"
import { buttonLink, container, Eyebrow, SiteFooter, SiteHeader } from "./chrome.ts"
import { CodeBlock } from "./code.ts"
import { CopyText, isDark, SetTheme } from "./commands.ts"
import { Icon, type IconName } from "./icons.ts"
import { docsHref } from "./nav.ts"
import "../styles/site.css"

const root = "./"
const docs = (slug: string) => docsHref({ root, slug })

// The tables to try. Each is the example its guide shows.
const demos = [
  {
    value: "full",
    tab: "Sort and filter",
    title: "DataTable",
    text: "500 invoices. Press a header to sort, hold Shift to add a second column, and filter by any field.",
    guide: "sorting-and-filtering"
  },
  {
    value: "editable",
    tab: "Editing",
    title: "onEdit",
    text: "Every cell edits through its kit control. A draft is checked against the row's Schema first.",
    guide: "editing"
  },
  {
    value: "tree",
    tab: "Sub-rows",
    title: "subRows",
    text: "Rows that hold rows. Tab into the table and move between cells with the arrow keys.",
    guide: "sub-rows"
  },
  {
    value: "grouped",
    tab: "Grouping",
    title: "groupToggle",
    text: "Rows under a heading for each value of a column, with a total for every group.",
    guide: "grouping"
  },
  {
    value: "virtual",
    tab: "100,000 rows",
    title: "virtualList",
    text: "One scrolling table with no pages. Only the rows on screen are drawn.",
    guide: "virtual-rows"
  }
] as const

// The command in the hero, which a visitor copies to add the package.
const one = "npm install effect-table effect"

const solves: ReadonlyArray<{
  readonly problem: string
  readonly icon: IconName
  readonly title: string
  readonly points: ReadonlyArray<string>
}> = [
  {
    problem: "Column definitions that repeat what your types already say.",
    icon: "layers",
    title: "Columns from a Schema",
    points: ["One column for each field", "Header, kind and options read for you", "Change any column in one place"]
  },
  {
    problem: "A saved view or a shared link that breaks when the table changes.",
    icon: "shield",
    title: "State as a Schema",
    points: ["State from a URL or storage is checked", "An old state gets defaults for new keys", "One value in, one value out"]
  },
  {
    problem: "Sorting and filtering written again for every table.",
    icon: "sliders",
    title: "Row models",
    points: ["Sort by one column or several", "Text, number, date, option and yes/no filters", "Runs on a server or in a test"]
  },
  {
    problem: "Accessibility left for later, then never done.",
    icon: "keyboard",
    title: "Accessible parts",
    points: ["aria-sort and the mixed checkbox set for you", "Every control works from the keyboard", "A menu beside every drag"]
  },
  {
    problem: "A hundred thousand rows that freeze the tab.",
    icon: "server",
    title: "Large data",
    points: ["Virtual rows with the kit's VirtualList", "Server-side pages with TableQuery", "Pages kept by an Effect UI Query"]
  },
  {
    problem: "An edit that reaches your data before anything checks it.",
    icon: "pencil",
    title: "Checked edits",
    points: ["Drafts checked against the row's Schema", "The Schema's own message in the cell", "Editors for text, number, choice, yes/no and date"]
  }
]

const model = `const Invoice = Schema.Struct({
  id: Schema.String,
  customer: Schema.String,
  status: Schema.Literals(["Draft", "Sent", "Paid"]),
  amount: Schema.Number
})

// One column for each field of the Schema.
const columns = Column.fromStruct(Invoice)

DataTable({
  rows: invoices,
  columns,
  // Your component keeps the state and stores each change.
  state: model.table,
  onChange: (state) => Message.ChangedTable({ state }),
  // The markup is yours. A part adds attributes and handlers to it.
  view: (table) =>
    h.table(
      h.thead(
        h.tr(table.columns.map((column) =>
          table
            .columnHeader({ element: h.th.key(column.id), column: column.id })
            .children(
              table
                .sortButton({ element: h.button, column: column.id })
                .children(column.header)
            )
        ))
      ),
      h.tbody(table.visible.map((row) =>
        table.row({ element: h.tr, row }).children(
          table.columns.map((column) =>
            h.td.key(column.id).children(String(column.value(row)))
          )
        )
      ))
    )
})`

const steps = [
  ["No markup of its own", "A part takes an element you wrote and returns it with what the table needs."],
  ["The kit's controls", "Bindings spread into Input, Select, Menu, Switch and the rest of Effect UI's kit."],
  ["A core without a UI", "The row models depend only on effect, so they also run on a server."],
  ["Yours to style", "No styles to undo. An effectcn block is ready when you want a drawn table."]
] as const

const Message = UiSchema.TaggedEnum({
  ToggledTheme: {},
  SelectedDemo: { value: Schema.String },
  CopiedCode: { code: Schema.String }
})

const check = "mt-0.5 size-4 shrink-0 text-success"

const Home = Html.component({
  name: "Home",
  model: Schema.Struct({ dark: Schema.Boolean, demo: Schema.String, copied: Schema.NullOr(Schema.String) }),
  message: Message
}).make({
  init: () => ({ dark: isDark(), demo: "full", copied: null }),
  update: {
    ToggledTheme: ($) =>
      $.set({ ...$.model, dark: !$.model.dark }).run(SetTheme.make({ dark: !$.model.dark }).pipe(Command.asNoop)),
    SelectedDemo: ($, { value }) => $.evolve({ demo: value }),
    CopiedCode: ($, { code }) => $.set({ ...$.model, copied: code }).run(CopyText.make({ text: code }).pipe(Command.asNoop))
  },
  view: (h, page) => {
    const copy = (code: string) => Message.CopiedCode({ code })
    const section = "border-b px-5 py-20 sm:px-10 lg:py-28"
    return h.div.class("min-h-screen").children(
      SiteHeader(h, { root, section: "home", dark: page.dark, onToggleTheme: () => Message.ToggledTheme() }),
      h.main.attr("id", "content").class("mx-auto w-full max-w-[1216px] border-x").children(
        // Hero
        h.section.class("relative border-b px-5 pt-20 pb-16 text-center sm:px-10 lg:pt-28").children(
          h.div.class("grid-lines pointer-events-none absolute inset-0").attr("aria-hidden", "true"),
          h.div.class("relative").children(
            h.a.attr("href", docs("index")).class(
              "inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase " +
                "hover:text-foreground"
            ).children("// Headless data tables for Effect UI", Icon(h, { name: "arrowRight", class: "size-3.5" })),
            h.h1.class("mx-auto mt-5 max-w-3xl text-4xl font-bold tracking-tight text-balance sm:text-[54px] sm:leading-[1.1]")
              .children("Data tables for Effect, from your Schema"),
            h.p.class("mx-auto mt-5 max-w-xl text-lg text-pretty text-muted-foreground").children(
              "Sorting, filtering, selection and editing for Effect UI. ",
              "The columns come from your Schema, the state is a Schema, and the markup is yours."
            ),
            h.div.class("mx-auto mt-8 flex max-w-xl items-center rounded-lg border bg-card text-left").children(
              h.span.class("border-r px-3 py-3 font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase").children("sh"),
              h.code.class("min-w-0 flex-1 overflow-x-auto px-3 font-mono text-[13px] whitespace-nowrap").children(one),
              h.button.attrs({ type: "button", "aria-label": page.copied === one ? "Copied" : "Copy the install command" }).class(
                "mr-1.5 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground " +
                  "hover:bg-accent hover:text-foreground"
              ).on("click", () => copy(one)).children(Icon(h, { name: page.copied === one ? "check" : "copy" }))
            ),
            h.div.class("mt-5 flex flex-wrap justify-center gap-2").children(
              h.a.attr("href", docs("index")).class(buttonLink("primary")).children(
                Icon(h, { name: "arrowRight" }),
                "Get started"
              ),
              h.a.attr("href", docs("sorting-and-filtering")).class(buttonLink()).children("See the examples")
            ),
            Eyebrow(h, { class: "mt-14" }).children("// Built on"),
            h.ul.class("mt-4 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-[15px] font-semibold").attr(
              "aria-label",
              "Built on"
            ).children(
              ["Effect", "Schema", "Effect UI", "The Effect UI kit", "effectcn"].map((name) => h.li.key(name).children(name))
            )
          )
        ),
        // Tables to try
        h.section.attr("aria-labelledby", "try-title").class("border-b").children(
          h.h2.attr("id", "try-title").class("sr-only").children("Try it"),
          Tabs(h, {
            key: "demos",
            props: { value: page.demo, tabs: demos.map((demo) => ({ value: demo.value })) },
            onEmit: { Selected: ({ value }) => Message.SelectedDemo({ value }) },
            view: (tabs) =>
              tabs.root(h.div).children(
                tabs.list(h.div.attr("aria-label", "Examples").class("flex overflow-x-auto border-b")).children(
                  demos.map((demo) =>
                    tabs.tab({
                      element: h.button.key(demo.value).class(
                        "min-w-36 flex-1 border-r px-4 py-3.5 font-mono text-[11px] tracking-[0.14em] whitespace-nowrap " +
                          "text-muted-foreground uppercase last:border-r-0 hover:text-foreground " +
                          "data-[active]:bg-card data-[active]:font-semibold data-[active]:text-foreground " +
                          "focus-visible:-outline-offset-2"
                      ),
                      value: demo.value
                    }).children(demo.tab)
                  )
                ),
                demos.map((demo) =>
                  tabs.panel({ element: h.div.key(demo.value).class("p-3 sm:p-5"), value: demo.value })?.children(
                    h.div.class("flex flex-wrap items-center gap-3 rounded-md border bg-card px-4 py-3").children(
                      h.span.class("inline-flex size-8 shrink-0 items-center justify-center rounded-md bg-success/15 text-success")
                        .children(Icon(h, { name: "rows" })),
                      h.div.class("min-w-0 flex-1").children(
                        h.p.class("font-mono text-[13px] font-semibold").children(demo.title),
                        h.p.class("text-[13px] text-muted-foreground").children(demo.text)
                      ),
                      h.a.attr("href", docs(demo.guide)).class(
                        "inline-flex items-center gap-1.5 text-[13px] font-medium hover:underline"
                      ).children("Read the guide", Icon(h, { name: "arrowRight", class: "size-3.5" }))
                    ),
                    h.div.class("mt-4").children(
                      demo.value === "full"
                        ? FullExample(h, { key: "full" })
                        : demo.value === "editable"
                        ? EditableExample(h, { key: "editable" })
                        : demo.value === "tree"
                        ? TreeExample(h, { key: "tree" })
                        : demo.value === "grouped"
                        ? GroupedExample(h, { key: "grouped" })
                        : VirtualExample(h, { key: "virtual" })
                    )
                  )
                )
              )
          })
        ),
        // What it solves
        h.section.attr("aria-labelledby", "solves-title").class(section).children(
          Eyebrow(h).children("// What it solves"),
          h.h2.attr("id", "solves-title").class("mt-3 max-w-md text-3xl font-semibold tracking-tight text-balance sm:text-[39px] sm:leading-[1.15]")
            .children("Built-in answers for the hard parts of a table"),
          h.ul.class("mt-12 grid gap-3 md:grid-cols-2 lg:grid-cols-3").children(
            solves.map((item) =>
              h.li.key(item.title).class("border bg-background p-5").children(
                h.p.class("min-h-10 text-sm text-pretty text-muted-foreground").children(item.problem),
                h.div.class("my-4 flex items-center gap-3 text-muted-foreground").attr("aria-hidden", "true").children(
                  h.span.class("h-px flex-1 bg-border"),
                  Icon(h, { name: "arrowDown", class: "size-3.5" }),
                  h.span.class("h-px flex-1 bg-border")
                ),
                h.h3.class("flex items-center gap-2 font-mono text-[13px] font-semibold tracking-[0.08em] uppercase").children(
                  Icon(h, { name: item.icon }),
                  item.title
                ),
                h.ul.class("mt-3 grid gap-2 text-[13px] text-muted-foreground").children(
                  item.points.map((point) =>
                    h.li.key(point).class("flex gap-2.5").children(Icon(h, { name: "check", class: check }), point)
                  )
                )
              )
            )
          )
        ),
        // The mental model
        h.section.attr("aria-labelledby", "model-title").class(cn(section, "grid items-start gap-12 lg:grid-cols-[2fr_3fr]")).children(
          h.div.class("lg:sticky lg:top-28").children(
            Eyebrow(h).children("// The mental model"),
            h.h2.attr("id", "model-title").class("mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-[39px] sm:leading-[1.15]")
              .children("One Schema in, one state out"),
            h.p.class("mt-4 text-lg text-pretty text-muted-foreground").children(
              "Your component keeps the table's state. The table reads it, works out the rows to show, ",
              "and hands every change back as the whole next state."
            ),
            h.ul.class("mt-6 grid gap-2.5 text-sm").children(
              [
                "Nothing hidden: no store, no context, no effects",
                "The state is plain data, so it goes in a URL or a test",
                "A mistake in a part throws with the part and the column named"
              ].map((point) => h.li.key(point).class("flex gap-2.5").children(Icon(h, { name: "check", class: check }), point))
            ),
            h.a.attr("href", docs("first-table")).class(cn(buttonLink(), "mt-8")).children(
              "Build a first table",
              Icon(h, { name: "arrowRight" })
            )
          ),
          CodeBlock(h, {
            code: model,
            title: "A table, start to finish",
            copied: page.copied === model,
            onCopy: copy
          })
        ),
        // Built on the kit
        h.section.attr("aria-labelledby", "kit-title").class(section).children(
          Eyebrow(h).children("// Built on the kit"),
          h.h2.attr("id", "kit-title").class("mt-3 max-w-md text-3xl font-semibold tracking-tight text-balance sm:text-[39px] sm:leading-[1.15]")
            .children("Nothing here that Effect UI already has"),
          h.ol.class("mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4").children(
            steps.map(([title, text], index) =>
              h.li.key(title).children(
                h.p.class("font-mono text-[11px] tracking-[0.14em] text-muted-foreground").attr("aria-hidden", "true").children(
                  String(index + 1).padStart(2, "0")
                ),
                h.p.class("mt-3 text-[15px] text-pretty text-muted-foreground").children(
                  h.strong.class("font-semibold text-foreground").children(title + ": "),
                  text
                )
              )
            )
          )
        ),
        // The last word
        h.section.attr("aria-labelledby", "start-title").class("relative px-5 py-24 text-center sm:px-10").children(
          h.div.class("grid-lines pointer-events-none absolute inset-0 rotate-180").attr("aria-hidden", "true"),
          h.div.class("relative").children(
            h.h2.attr("id", "start-title").class("mx-auto max-w-xl text-3xl font-bold tracking-tight text-balance sm:text-[44px] sm:leading-[1.1]")
              .children("Stop rebuilding the same table"),
            h.div.class("mt-8 flex flex-wrap justify-center gap-2").children(
              h.a.attr("href", docs("index")).class(buttonLink("primary")).children(Icon(h, { name: "arrowRight" }), "Get started"),
              h.a.attr("href", docs("roadmap")).class(buttonLink()).children("Read the roadmap")
            )
          )
        )
      ),
      SiteFooter(h, { root })
    )
  }
})

Effect.runFork(Layer.launch(BrowserHost.mount(Home, {}, document.getElementById("app")!)))
