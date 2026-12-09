// What every page of the site shares: the strip above the header, the header
// and the footer.
import manifest from "../../package.json"
import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { NavigationLinks } from "effect/ui/kit"
import { cn } from "#lib/cn"
import { Icon, Mark } from "./icons.ts"
import { docsHref } from "./nav.ts"

/** The width the homepage's sections and the header's content share. */
export const container = "mx-auto w-full max-w-[1216px] px-5 sm:px-8"

/** The small mono line above a heading, such as `// WHAT IT SOLVES`. */
export const Eyebrow = <Msg>(h: Html.H<Msg>, options: { readonly class?: string } = {}) =>
  h.p.class(cn("font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase", options.class))

const buttonBase = "inline-flex h-10 items-center justify-center gap-2 rounded-md border px-4 text-sm font-medium " +
  "transition-colors"

/** A link drawn as a button: filled for the main action, outlined for the other. */
export const buttonLink = (variant: "primary" | "secondary" = "secondary"): string =>
  cn(
    buttonBase,
    variant === "primary"
      ? "border-foreground bg-foreground text-background hover:bg-foreground/85"
      : "bg-card hover:bg-accent"
  )

const iconButton = "inline-flex size-9 items-center justify-center rounded-md text-muted-foreground " +
  "hover:bg-accent hover:text-foreground"

export type Section = "home" | "docs" | "examples"

/** Where the source and the published package live. The version is the one in package.json. */
export const githubUrl = "https://github.com/tonycastanheira/effect-table"
export const npmUrl = "https://www.npmjs.com/package/effect-table"
const version: string = manifest.version

const links = (root: string): ReadonlyArray<{ readonly section: Section; readonly label: string; readonly href: string }> => [
  { section: "docs", label: "Docs", href: docsHref({ root, slug: "index" }) },
  { section: "examples", label: "Examples", href: docsHref({ root, slug: "sorting-and-filtering" }) }
]

/**
 * The strip and the sticky header. `root` is the way from this page to the
 * site's top folder, `"./"` or `"../"`. `start` goes before the logo, for the
 * docs' menu button on a narrow screen.
 */
export const SiteHeader = <Msg, R = never>(h: Html.H<Msg>, options: {
  readonly root: string
  readonly section: Section
  readonly dark: boolean
  readonly onToggleTheme: () => Msg
  readonly start?: View.Content<Msg, R> | undefined
}) => [
  h.a.key("skip").attr("href", "#content").class(
    "sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:border " +
      "focus:bg-background focus:px-3 focus:py-2 focus:text-sm"
  ).children("Skip to content"),
  h.div.key("strip").class("border-b bg-card/50").children(
    h.a.attr("href", docsHref({ root: options.root, slug: "roadmap" })).class(
      "flex h-9 items-center justify-center gap-2 px-4 font-mono text-[11px] tracking-[0.14em] text-muted-foreground " +
        "uppercase hover:text-foreground"
    ).children(
      h.span.children(
        `// v${version} is on npm`,
        h.span.class("hidden sm:inline").children(" · early days"),
        " · see the roadmap"
      ),
      Icon(h, { name: "arrowRight", class: "size-3.5" })
    )
  ),
  h.header.key("header").class("sticky top-0 z-40 border-b bg-background/85 backdrop-blur").children(
    h.div.class("flex h-16 items-center gap-2 px-4 sm:px-6").children(
      options.start,
      h.a.key("logo").attr("href", options.root).class("mr-4 flex items-center gap-2 text-[17px] font-semibold tracking-tight whitespace-nowrap")
        .children(Mark(h), "effect-table"),
      NavigationLinks(h, {
        key: "main",
        view: (nav) =>
          // A page with a menu button has these links in its menu, so a narrow screen drops them here.
          nav.root(h.nav.attr("aria-label", "Main").class(options.start === undefined ? undefined : "hidden sm:block")).children(
            nav.list(h.ul.class("flex items-center gap-1")).children(
              links(options.root).map((link) =>
                nav.item(h.li.key(link.section)).children(
                  nav.link({
                    element: h.a.attr("href", link.href).class(
                      "rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground " +
                        "data-[active]:font-medium data-[active]:text-foreground"
                    ),
                    active: link.section === options.section
                  }).children(link.label)
                )
              )
            )
          )
      }),
      h.div.key("end").class("ml-auto flex items-center gap-1").children(
        h.a.attr("href", npmUrl).class(
          "mr-1 hidden rounded-md border px-2 py-1 font-mono text-[11px] text-muted-foreground hover:text-foreground sm:inline"
        ).children(h.span.class("sr-only").children("effect-table on npm, version "), "v" + version),
        h.a.attr("href", githubUrl).class(
          "hidden items-center gap-1 rounded-md px-2.5 py-1.5 text-sm text-muted-foreground hover:text-foreground md:inline-flex"
        ).children("GitHub", Icon(h, { name: "arrowUpRight", class: "size-3.5" })),
        h.button.attrs({
          type: "button",
          "aria-label": "Dark colour scheme",
          "aria-pressed": options.dark ? "true" : "false"
        }).class(iconButton).on("click", options.onToggleTheme).children(
          Icon(h, { name: options.dark ? "moon" : "sun", class: "size-[18px]" })
        )
      )
    )
  )
]

const footerColumns = (root: string) => [
  {
    title: "Docs",
    links: [
      { label: "Welcome", href: docsHref({ root, slug: "index" }) },
      { label: "Installation", href: docsHref({ root, slug: "installation" }) },
      { label: "A first table", href: docsHref({ root, slug: "first-table" }) },
      { label: "Parts and bindings", href: docsHref({ root, slug: "parts-and-bindings" }) }
    ]
  },
  {
    title: "Examples",
    links: [
      { label: "Sorting and filtering", href: docsHref({ root, slug: "sorting-and-filtering" }) },
      { label: "Editable cells", href: docsHref({ root, slug: "editing" }) },
      { label: "100,000 rows", href: docsHref({ root, slug: "virtual-rows" }) },
      { label: "Server-side rows", href: docsHref({ root, slug: "server-side-rows" }) }
    ]
  },
  {
    title: "Project",
    links: [
      { label: "Roadmap", href: docsHref({ root, slug: "roadmap" }) },
      { label: "Accessibility", href: docsHref({ root, slug: "accessibility" }) },
      { label: "The effectcn block", href: docsHref({ root, slug: "block" }) },
      { label: "GitHub", href: githubUrl, external: true },
      { label: "npm", href: npmUrl, external: true }
    ]
  },
  {
    title: "Built on",
    links: [
      { label: "Effect", href: "https://effect.website", external: true },
      { label: "effectcn", href: "https://www.effectcn.com", external: true }
    ]
  }
]

/** The footer: four columns of links, then the mark and the small print. */
export const SiteFooter = <Msg>(h: Html.H<Msg>, options: { readonly root: string }) =>
  h.footer.class("border-t").children(
    h.div.class(cn(container, "py-14")).children(
      h.div.class("grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4").children(
        footerColumns(options.root).map((column) =>
          h.nav.key(column.title).attr("aria-label", column.title).class("md:border-l md:border-dashed md:pl-6 md:first:border-l-0 md:first:pl-0")
            .children(
              h.h2.class("font-mono text-[11px] font-semibold tracking-[0.14em] uppercase").children(column.title),
              h.ul.class("mt-4 grid gap-2.5 text-sm text-muted-foreground").children(
                column.links.map((link) =>
                  h.li.key(link.label).children(
                    h.a.attr("href", link.href).class("inline-flex items-center gap-1.5 hover:text-foreground").children(
                      link.label,
                      "external" in link ? Icon(h, { name: "arrowUpRight", class: "size-3.5" }) : undefined
                    )
                  )
                )
              )
            )
        )
      ),
      h.div.class("mt-12 flex flex-wrap items-center justify-between gap-4 border-t pt-8").children(
        h.a.attr("href", options.root).class("flex items-center gap-2 text-[17px] font-semibold tracking-tight").children(
          Mark(h),
          "effect-table"
        ),
        h.p.class("text-[13px] text-muted-foreground").children("MIT licensed")
      ),
      h.p.class("mt-6 max-w-2xl text-[13px] text-muted-foreground").children(
        "effect-table is a community project. It is not affiliated with or endorsed by Effectful Technologies."
      )
    )
  )
