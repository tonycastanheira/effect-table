import { Effect, Schema } from "effect"
import { Html, HtmlServer } from "effect/ui/html"
import { VirtualGrid } from "effect/ui/kit"
import { expect, test } from "vitest"

// The library builds on three things from the installed `effect`: Schema, the
// Effect UI HTML host, and the kit's VirtualGrid. This test fails if any of
// them is missing from the version in node_modules.
test("the installed effect renders a VirtualGrid on the server", async () => {
  const Sheet = Html.component({
    name: "Sheet",
    model: Schema.Struct({}),
    message: Schema.Never
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      VirtualGrid(h, {
        props: {
          rows: { count: 100, size: 32, initialCount: 3 },
          columns: { count: 4, size: 120, initialCount: 4 }
        },
        view: (grid) =>
          grid.viewport(h.div).children(
            grid.grid(h.div).children(
              grid.body(h.div).children(
                grid.rows.map((row) =>
                  grid.row({ element: h.div.key(String(row)), index: row }).children(
                    grid.columns.map((column) =>
                      grid.cell({ element: h.div.key(String(column)), index: column }).children(row + ":" + column)
                    )
                  )
                )
              )
            )
          )
      })
  })

  const { html } = await Effect.runPromise(HtmlServer.renderToHtml(Sheet, {}))

  expect(html).toContain('aria-rowcount="100"')
  expect(html).toContain("2:3")
  expect(html).not.toContain("3:0")
})
