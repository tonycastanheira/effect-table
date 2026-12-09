import axe from "axe-core"
import { Effect, Layer } from "effect"
import { Query } from "effect/ui"
import { HtmlServer } from "effect/ui/html"
import { JSDOM } from "jsdom"
import { describe, expect, test } from "vitest"
import { Example as Block } from "../demo/examples/block.ts"
import { Example as Editable } from "../demo/examples/editable.ts"
import { Example as Full } from "../demo/examples/full.ts"
import { Example as Grouped } from "../demo/examples/grouped.ts"
import { Example as Native } from "../demo/examples/native.ts"
import { Example as Server, GetInvoices } from "../demo/examples/server.ts"
import { Example as Tree } from "../demo/examples/tree.ts"
import { Example as Virtual } from "../demo/examples/virtual.ts"
import { Example as Wide } from "../demo/examples/wide.ts"

// Every example on the site, rendered as the server would render it and read
// by axe-core, the checker behind most accessibility tools. It catches a
// control with no name, an ARIA attribute that isn't allowed where it is, a
// table cell outside a row, and the like.
//
// What it can't see: it reads the first render only, so nothing that opens
// later, and there is no layout here, so no colour contrast or target size.
const examples = { Block, Editable, Full, Grouped, Native, Server, Tree, Virtual, Wide }

// The server example reads its rows through a query, so every render gets the layers for one.
const layers = Layer.mergeAll(GetInvoices.layer, Query.layer())

const violations = async (html: string) => {
  const dom = new JSDOM(`<!doctype html><html lang="en"><head><title>Example</title></head><body><main>${html}</main></body></html>`, {
    runScripts: "outside-only"
  })
  dom.window.eval(axe.source)
  // `eval` gives back whatever the script does, so say what axe's `run` resolves to.
  const results = await (dom.window.eval(
    // Colour contrast needs a canvas and real layout, which this document has neither of.
    "axe.run(document, { resultTypes: ['violations'], rules: { 'color-contrast': { enabled: false } } })"
  ) as Promise<axe.AxeResults>)
  return results.violations.map((violation) => ({
    rule: violation.id,
    help: violation.help,
    where: violation.nodes.map((node) => node.html.slice(0, 160))
  }))
}

// A checker that finds nothing proves nothing, so first show that it can fail.
test("the checker reports a button with no name and a role that doesn't exist", async () => {
  const found = await violations('<button type="button"></button><div role="tabel">Rows</div>')
  expect(found.map((violation) => violation.rule).sort()).toEqual(["aria-roles", "button-name"])
})

describe("the examples pass an accessibility checker", () => {
  test.each(Object.entries(examples))("%s", async (_, Example) => {
    const { html } = await Effect.runPromise(
      HtmlServer.renderToHtml(Example as typeof Native, {}).pipe(Effect.provide(layers)) as Effect.Effect<{ readonly html: string }>
    )
    expect(html).toMatch(/<table|role="table"/)
    expect(await violations(html)).toEqual([])
  })
})
