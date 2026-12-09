// Code samples, coloured with Shiki. The tokens become spans, so no HTML
// string is ever set on the page.
import type { Html } from "effect/ui/html"
import { createHighlighterCoreSync } from "shiki/core"
import { createJavaScriptRegexEngine } from "shiki/engine/javascript"
import bash from "shiki/langs/bash.mjs"
import typescript from "shiki/langs/typescript.mjs"
import dark from "shiki/themes/github-dark-default.mjs"
import light from "shiki/themes/github-light-default.mjs"
import { cn } from "#lib/cn"
import { Icon } from "./icons.ts"

const highlighter = createHighlighterCoreSync({
  themes: [light, dark],
  langs: [typescript, bash],
  engine: createJavaScriptRegexEngine()
})

const known = new Set(highlighter.getLoadedLanguages())

// A sample never changes, so its tokens are worked out once.
const cache = new Map<string, ReturnType<typeof highlighter.codeToTokens>["tokens"]>()

const tokensOf = (options: { readonly code: string; readonly language: string }) => {
  const key = options.language + "\n" + options.code
  const found = cache.get(key)
  if (found !== undefined) return found
  const tokens = highlighter.codeToTokens(options.code, {
    lang: known.has(options.language) ? options.language : "text",
    themes: { light: "github-light-default", dark: "github-dark-default" }
  }).tokens
  cache.set(key, tokens)
  return tokens
}

/** The coloured lines of a sample, to put inside a `<pre>`. */
export const CodeLines = <Msg>(h: Html.H<Msg>, options: { readonly code: string; readonly language: string }) =>
  h.code.children(
    tokensOf(options).map((line, row) =>
      h.span.key(String(row)).children(
        line.map((token, index) =>
          h.span.key(String(index)).class("code-token").style(token.htmlStyle ?? {}).children(token.content)
        ),
        "\n"
      )
    )
  )

/**
 * A sample in its frame: an optional title, the code, and a button that
 * copies it. `copied` shows the button's done state.
 */
export const CodeBlock = <Msg>(h: Html.H<Msg>, options: {
  readonly code: string
  readonly language?: string | undefined
  readonly title?: string | undefined
  readonly copied?: boolean | undefined
  readonly onCopy?: ((code: string) => Msg) | undefined
  readonly class?: string | undefined
}) => {
  const code = options.code.replace(/\n+$/, "")
  const onCopy = options.onCopy
  return h.div.class(cn("group/code relative overflow-hidden rounded-lg border bg-card/60", options.class)).children(
    options.title === undefined ? undefined : h.div.key("title").class(
      "border-b px-4 py-2 font-mono text-[11px] tracking-[0.12em] text-muted-foreground uppercase"
    ).children(options.title),
    h.pre.key("pre").attrs({ tabindex: "0", role: "region", "aria-label": options.title ?? "Code sample" }).class(
      "overflow-x-auto p-4 pr-12 font-mono text-[13px] leading-[1.7]"
    ).children(CodeLines(h, { code, language: options.language ?? "typescript" })),
    onCopy === undefined ? undefined : h.button.key("copy").attrs({
      type: "button",
      "aria-label": options.copied === true ? "Copied" : "Copy code"
    }).class(
      cn(
        "absolute right-2 inline-flex size-8 items-center justify-center rounded-md border bg-background",
        "text-muted-foreground hover:text-foreground",
        options.title === undefined ? "top-2" : "top-11"
      )
    ).on("click", () => onCopy(code)).children(Icon(h, { name: options.copied === true ? "check" : "copy" }))
  )
}
