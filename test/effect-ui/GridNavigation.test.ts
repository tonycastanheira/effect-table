import { Effect, Layer, Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { HtmlLocator, HtmlPlay, TestAnimationFrames } from "effect/ui/html/testing"
import { DirectionProvider } from "effect/ui/kit"
import { TestHost } from "effect/ui/testing"
import { describe, test } from "vitest"
import { GridNavigation } from "../../src/effect-ui/index.ts"

// A header row and two body rows, three columns: "0:0" is the top left cell.
const grid = (h: Html.H<never>) =>
  GridNavigation(h, {
    props: { rows: 3, columns: 3 },
    view: (navigation) =>
      navigation.grid(h.table).children(
        [0, 1, 2].map((row) =>
          h.tr.key(String(row)).children(
            [0, 1, 2].map((column) =>
              navigation.cell({ element: (row === 0 ? h.th : h.td).key(String(column)), row, column })
                .attr("aria-label", `${row}:${column}`)
                .children(row === 1 && column === 1 ? h.input.attr("aria-label", "Note") : `${row}:${column}`)
            )
          )
        )
      )
  })

const Grid = Html.component({ name: "Grid", model: Schema.Null, message: Schema.Never }).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) => grid(h)
})

const RightToLeft = Html.component({ name: "RightToLeft", model: Schema.Null, message: Schema.Never }).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) => DirectionProvider(h, { props: { direction: "rtl" }, view: () => grid(h) })
})

const cell = (at: string) => HtmlLocator.label(at)

const mount = HtmlPlay.make(Grid, {})
const mountRtl = HtmlPlay.make(RightToLeft, {})
type Playing = Effect.Success<typeof mount>
const play = (steps: (p: Playing) => Effect.Effect<void, unknown>, from: typeof mount = mount) =>
  Effect.runPromise(from.pipe(Effect.flatMap(steps), Effect.scoped, Effect.provide(TestHost.layer())))

describe("GridNavigation", () => {
  test("the table is a grid with one cell in the Tab order", () =>
    play((p) =>
      Effect.gen(function*() {
        yield* p.expect(HtmlLocator.role("grid")).toHaveAttribute("role", "grid")
        yield* p.expect(cell("0:0")).toHaveAttribute("tabindex", "0")
        yield* p.expect(cell("0:1")).toHaveAttribute("tabindex", "-1")
        yield* p.expect(cell("2:2")).toHaveAttribute("tabindex", "-1")
      })
    ))

  test("the arrow keys move focus and the tab stop, and stop at the edges", () =>
    play((p) =>
      Effect.gen(function*() {
        yield* p.focus(cell("0:0"))
        yield* p.press("ArrowRight")
        yield* p.expect(cell("0:1")).toBeFocused()
        yield* p.expect(cell("0:1")).toHaveAttribute("tabindex", "0")
        yield* p.expect(cell("0:0")).toHaveAttribute("tabindex", "-1")
        yield* p.press("ArrowDown")
        yield* p.press("ArrowDown")
        yield* p.expect(cell("2:1")).toBeFocused()
        yield* p.press("ArrowDown")
        yield* p.expect(cell("2:1")).toBeFocused()
        yield* p.press("ArrowLeft")
        yield* p.press("ArrowLeft")
        yield* p.expect(cell("2:0")).toBeFocused()
        yield* p.press("ArrowUp")
        yield* p.expect(cell("1:0")).toBeFocused()
      })
    ))

  test("Home and End go to the ends of the row, and with Ctrl to the corners of the table", () =>
    play((p) =>
      Effect.gen(function*() {
        yield* p.focus(cell("1:0"))
        yield* p.press("End")
        yield* p.expect(cell("1:2")).toBeFocused()
        yield* p.press("Home")
        yield* p.expect(cell("1:0")).toBeFocused()
        yield* p.press("End", { ctrl: true })
        yield* p.expect(cell("2:2")).toBeFocused()
        yield* p.press("Home", { ctrl: true })
        yield* p.expect(cell("0:0")).toBeFocused()
      })
    ))

  test("a cell focused another way becomes the tab stop", () =>
    play((p) =>
      Effect.gen(function*() {
        yield* p.focus(cell("2:2"))
        yield* p.expect(cell("2:2")).toHaveAttribute("tabindex", "0")
        yield* p.expect(cell("0:0")).toHaveAttribute("tabindex", "-1")
      })
    ))

  test("in a right-to-left layout, Left goes on and Right goes back", () =>
    play((p) =>
      Effect.gen(function*() {
        yield* p.focus(cell("0:0"))
        yield* p.press("ArrowLeft")
        yield* p.expect(cell("0:1")).toBeFocused()
        yield* p.press("ArrowRight")
        yield* p.expect(cell("0:0")).toBeFocused()
      }), mountRtl as unknown as typeof mount))
})

describe("GridNavigation's Activated event", () => {
  const Message = UiSchema.TaggedEnum({ Activated: { at: Schema.String } })
  const Activating = Html.component({ name: "Activating", model: Schema.String, message: Message }).make({
    init: () => "none",
    update: { Activated: (_, { at }) => at },
    view: (h, last) =>
      h.div(
        h.p.attr("role", "status").children(last),
        GridNavigation(h, {
          props: { rows: 2, columns: 2 },
          onEmit: { Activated: ({ column, row }) => Message.Activated({ at: `${row}:${column}` }) },
          view: (navigation) =>
            navigation.grid(h.table).children(
              [0, 1].map((row) =>
                h.tr.key(String(row)).children(
                  [0, 1].map((column) =>
                    navigation.cell({ element: h.td.key(String(column)), row, column })
                      .attr("aria-label", `${row}:${column}`)
                      .children(
                        row === 1 && column === 0
                          ? h.input.attr("aria-label", "Note")
                          : row === 1 && column === 1
                          ? h.button.attr("aria-label", "Open").children("Open")
                          : "text"
                      )
                  )
                )
              )
            )
        })
      )
  })
  const status = HtmlLocator.role("status")
  const mountActivating = HtmlPlay.make(Activating, {})
  const activating = (steps: (p: Effect.Success<typeof mountActivating>) => Effect.Effect<void, unknown>) =>
    Effect.runPromise(
      mountActivating.pipe(Effect.flatMap(steps), Effect.scoped, Effect.provide(TestHost.layer())) as Effect.Effect<void>
    )

  test("Enter and F2 on a cell report it", () =>
    activating((p) =>
      Effect.gen(function*() {
        yield* p.focus(cell("0:1"))
        yield* p.press("Enter")
        yield* p.expect(status).toHaveText("0:1")
        yield* p.press("ArrowLeft")
        yield* p.press("F2")
        yield* p.expect(status).toHaveText("0:0")
      })
    ))

  test("a key pressed on a control inside a cell is the control's", () =>
    activating((p) =>
      Effect.gen(function*() {
        yield* p.focus(HtmlLocator.label("Open"))
        yield* p.press("Enter")
        yield* p.expectIgnored()
        yield* p.focus(HtmlLocator.label("Note"))
        yield* p.press("Enter")
        yield* p.expectIgnored()
        yield* p.press("F2")
        yield* p.expectIgnored()
        yield* p.expect(status).toHaveText("none")
      })
    ))

  test("Enter with Shift or Ctrl held is left alone", () =>
    activating((p) =>
      Effect.gen(function*() {
        yield* p.focus(cell("0:0"))
        yield* p.press("Enter", { ctrl: true })
        yield* p.expectIgnored()
        yield* p.press("Enter", { shift: true })
        yield* p.expectIgnored()
        yield* p.expect(status).toHaveText("none")
      })
    ))

  test("Escape on a control inside a cell goes back to the cell", () =>
    activating((p) =>
      Effect.gen(function*() {
        yield* p.focus(HtmlLocator.label("Open"))
        yield* p.press("Escape")
        yield* p.expect(cell("1:1")).toBeFocused()
        yield* p.press("Enter")
        yield* p.expect(status).toHaveText("1:1")
      })
    ))
})

describe("GridNavigation for a tree", () => {
  test("tree: true makes the table a treegrid", () => {
    const Tree = Html.component({ name: "Tree", model: Schema.Null, message: Schema.Never }).make({
      init: () => null,
      update: ($) => $.model,
      view: (h) =>
        GridNavigation(h, {
          props: { rows: 1, columns: 1, tree: true },
          view: (navigation) =>
            navigation.grid(h.table).children(h.tr(navigation.cell({ element: h.td, row: 0, column: 0 }).children("a")))
        })
    })
    return Effect.runPromise(
      HtmlPlay.make(Tree, {}).pipe(
        Effect.flatMap((p) => p.expect(HtmlLocator.role("treegrid")).toHaveAttribute("role", "treegrid")),
        Effect.scoped,
        Effect.provide(TestHost.layer())
      ) as Effect.Effect<void>
    )
  })
})

describe("GridNavigation's pages and controls", () => {
  const Message = UiSchema.TaggedEnum({ Activated: { at: Schema.String } })
  // Twelve rows of two cells. The second cell of row 1 holds a switch, given as its control.
  const tall = (pageSize: number | undefined) =>
    Html.component({ name: "Tall", model: Schema.String, message: Message }).make({
      init: () => "none",
      update: { Activated: (_, { at }) => at },
      view: (h, last) =>
        h.div(
          h.p.attr("role", "status").children(last),
          GridNavigation(h, {
            props: { rows: 12, columns: 2, ...(pageSize === undefined ? {} : { pageSize }) },
            onEmit: { Activated: ({ column, row }) => Message.Activated({ at: `${row}:${column}` }) },
            view: (navigation) =>
              navigation.grid(h.table).children(
                Array.from({ length: 12 }, (_, row) =>
                  h.tr.key(String(row)).children(
                    [0, 1].map((column) =>
                      navigation.cell({ element: h.td.key(String(column)), row, column })
                        .attr("aria-label", `${row}:${column}`)
                        .children(
                          row === 1 && column === 1
                            ? navigation.control({ element: h.button.attr("aria-label", "Urgent"), row, column }).children("No")
                            : "text"
                        )
                    )
                  )
                )
              )
          })
        )
    })
  const play = (
    pageSize: number | undefined,
    steps: (p: Effect.Success<ReturnType<typeof mount>>) => Effect.Effect<void, unknown>
  ) => Effect.runPromise(mount(pageSize).pipe(Effect.flatMap(steps), Effect.scoped, Effect.provide(TestHost.layer())) as Effect.Effect<void>)
  const mount = (pageSize: number | undefined) => HtmlPlay.make(tall(pageSize), {})
  const status = HtmlLocator.role("status")

  test("Page Down and Page Up move by pageSize rows and stop at the edges", () =>
    play(5, (p) =>
      Effect.gen(function*() {
        yield* p.focus(cell("0:1"))
        yield* p.press("PageDown")
        yield* p.expect(cell("5:1")).toBeFocused()
        yield* p.press("PageDown")
        yield* p.press("PageDown")
        yield* p.expect(cell("11:1")).toBeFocused()
        yield* p.press("PageUp")
        yield* p.expect(cell("6:1")).toBeFocused()
        yield* p.press("PageUp")
        yield* p.press("PageUp")
        yield* p.expect(cell("0:1")).toBeFocused()
      })
    ))

  test("a page is ten rows unless pageSize says otherwise", () =>
    play(undefined, (p) =>
      Effect.gen(function*() {
        yield* p.focus(cell("0:0"))
        yield* p.press("PageDown")
        yield* p.expect(cell("10:0")).toBeFocused()
      })
    ))

  test("Enter on a cell moves to its control, and Escape comes back", () =>
    play(5, (p) =>
      Effect.gen(function*() {
        // Out of the Tab order, so Tab passes the grid by.
        yield* p.expect(HtmlLocator.label("Urgent")).toHaveAttribute("tabindex", "-1")
        yield* p.focus(cell("1:1"))
        yield* p.press("Enter")
        yield* p.expect(HtmlLocator.label("Urgent")).toBeFocused()
        yield* p.expect(status).toHaveText("1:1")
        yield* p.press("Escape")
        yield* p.expect(cell("1:1")).toBeFocused()
      })
    ))

  test("Enter on a cell with no control leaves focus on the cell", () =>
    play(5, (p) =>
      Effect.gen(function*() {
        yield* p.focus(cell("2:0"))
        yield* p.press("F2")
        yield* p.expect(status).toHaveText("2:0")
        yield* p.expect(cell("2:0")).toBeFocused()
      })
    ))
})

describe("GridNavigation in a table that draws only some cells", () => {
  // Fifty rows of `<div>`s, of which only those near the active cell exist,
  // as in a table on the kit's VirtualGrid.
  const Windowed = Html.component({ name: "Windowed", model: Schema.Null, message: Schema.Never }).make({
    init: () => null,
    update: ($) => $.model,
    view: (h) =>
      GridNavigation(h, {
        props: { rows: 50, columns: 2 },
        view: (navigation) =>
          navigation.grid(h.div).children(
            Array.from({ length: 50 }, (_, row) => row)
              .filter((row) => Math.abs(row - navigation.active.row) <= 2)
              .map((row) =>
                h.div.key(String(row)).attr("role", "row").children(
                  [0, 1].map((column) =>
                    navigation.cell({ element: h.div.key(String(column)).attr("role", "gridcell"), row, column })
                      .attr("aria-label", `${row}:${column}`)
                      .children("text")
                  )
                )
              )
          )
      })
  })
  const play = (steps: (p: Effect.Success<typeof mount>) => Effect.Effect<void, unknown>) =>
    Effect.runPromise(mount.pipe(Effect.flatMap(steps), Effect.scoped, Effect.provide(TestHost.layer())) as Effect.Effect<void>)
  const mount = HtmlPlay.make(Windowed, {})

  test("a div grid has the grid role and one tab stop", () =>
    play((p) =>
      Effect.gen(function*() {
        yield* p.expect(HtmlLocator.role("grid")).toHaveCount(1)
        yield* p.expect(cell("0:0")).toHaveAttribute("tabindex", "0")
        yield* p.expect(cell("1:0")).toHaveAttribute("tabindex", "-1")
      })
    ))

  test("a key can move to a cell that wasn't drawn when it was pressed", () =>
    play((p) =>
      Effect.gen(function*() {
        yield* p.focus(cell("0:0"))
        yield* p.press("PageDown")
        yield* p.expect(cell("10:0")).toBeFocused()
        yield* p.press("End", { ctrl: true })
        yield* p.expect(cell("49:1")).toBeFocused()
        yield* p.press("ArrowUp")
        yield* p.expect(cell("48:1")).toBeFocused()
      })
    ))
})

describe("GridNavigation waiting for a cell", () => {
  const Message = UiSchema.TaggedEnum({ Showed: { row: Schema.Number } })
  // The rows near `shown` exist, and `shown` only moves when the button is
  // clicked: a table that draws the cell some time after the key.
  const Late = Html.component({ name: "Late", model: Schema.Number, message: Message }).make({
    init: () => 0,
    update: { Showed: (_, { row }) => row },
    view: (h, shown) =>
      h.div(
        // Not a button, so pressing it leaves the focus where it is.
        h.p.attr("aria-label", "Show row 10").on("click", Message.Showed({ row: 10 })).children("Show row 10"),
        GridNavigation(h, {
          props: { rows: 50, columns: 1 },
          view: (navigation) =>
            navigation.grid(h.div).children(
              Array.from({ length: 50 }, (_, row) => row)
                .filter((row) => Math.abs(row - shown) <= 1)
                .map((row) =>
                  h.div.key(String(row)).attr("role", "row").children(
                    navigation.cell({ element: h.div.attr("role", "gridcell"), row, column: 0 })
                      .attr("aria-label", `${row}:0`)
                      .children("text")
                  )
                )
            )
        })
      )
  })
  const mount = HtmlPlay.make(Late, {})

  test("focus reaches a cell that is drawn after the key was pressed", () =>
    Effect.runPromise(
      mount.pipe(
        Effect.flatMap((p) =>
          Effect.gen(function*() {
            yield* p.focus(cell("0:0"))
            yield* p.press("PageDown")
            // Not drawn yet: the grid waits for a paint, which is two frames.
            yield* p.click(HtmlLocator.label("Show row 10"))
            yield* p.expect(cell("10:0")).toBeFocused(false)
            yield* TestAnimationFrames.fire(16)
            yield* TestAnimationFrames.fire(16)
            yield* TestHost.settle
            yield* p.expect(cell("10:0")).toBeFocused()
          })
        ),
        Effect.scoped,
        // Frames never fire in a test unless it fires them.
        Effect.provide(Layer.merge(TestHost.layer(), TestAnimationFrames.layer))
      ) as Effect.Effect<void>
    ))
})
