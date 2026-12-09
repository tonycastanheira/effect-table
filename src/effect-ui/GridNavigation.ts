/**
 * Arrow-key movement between the cells of a table, as the ARIA grid pattern
 * describes it: the table is one stop in the Tab order, and the arrow keys
 * move focus from cell to cell.
 *
 * `GridNavigation` is a headless component for Effect UI. It keeps which
 * cell is the tab stop and moves focus with a Command, as the kit's
 * `Toolbar` does for its items, and it works out where a key leads with the
 * kit's `ListNavigation`, once for each axis. It follows the nearest
 * `DirectionProvider`, so Left and Right swap in a right-to-left layout.
 *
 * **Anatomy**
 *
 * | Part   | Element                          | What it adds                          |
 * | :----- | :------------------------------- | :------------------------------------ |
 * | `grid` | `<table>`                        | `role="grid"`, or `"treegrid"`        |
 * | `cell` | `<th>` or `<td>`, every cell     | `tabindex`, a ref, and its key moves  |
 * | `control` | a control inside a cell, optional | `tabindex="-1"` and a ref, so Enter moves to it |
 *
 * `cell` takes `{ element, row, column }`, counted from 0 over the cells as
 * drawn, header rows included. Pass every cell of the table through it.
 *
 * `control` takes the same, for the one control Enter should move to in
 * that cell: a switch, a date field, a link, a header's sort button. It
 * leaves the Tab order, so Tab moves past the grid instead of through every
 * control in it. A cell with a single button that opens something, such as
 * an editor, doesn't need it: act on `Activated`, and give that button
 * `tabindex="-1"` yourself.
 *
 * **Keyboard**
 *
 * | Key                    | Moves to                               |
 * | :--------------------- | :------------------------------------- |
 * | Arrow keys             | the next cell that way, stopping at the edges |
 * | Home, End              | the first or last cell of the row      |
 * | Ctrl+Home, Ctrl+End    | the first or last cell of the table    |
 * | Page Up, Page Down     | `pageSize` rows up or down, 10 unless set |
 * | Enter, F2              | the cell's `control`, when it has one  |
 * | Escape, on a control inside a cell | that cell                  |
 *
 * A key pressed in a text field inside a cell is left to the field. So is a
 * key on a control that handles keys itself, such as the kit's `Select`:
 * Effect UI gives an event to the innermost element with a handler for it,
 * so Escape and the arrow keys never reach the cell from there. Tab does.
 *
 * **Events**
 *
 * `Activated` reports Enter or F2 pressed on a cell, with its `row` and
 * `column`, which is how the grid pattern starts an edit. It is sent only
 * while the cell itself has focus, so Enter on a button or a link inside a
 * cell still works that control. Pass `onEmit` to act on it:
 * `onEmit: { Activated: ({ row, column }) => ... }`.
 *
 * **Tables that draw only some cells**
 *
 * `grid` and `cell` also take a `<div>`, for a table on the kit's
 * `VirtualGrid`. Give each body cell `role="gridcell"`. A key can move to a
 * cell that isn't drawn: `active` in the view is that cell at once, so pass
 * it to the table as the place to scroll to. Focus waits a few frames for
 * the cell to be drawn.
 *
 * This is a UI helper of its own: it needs no `DataTable`, and takes only
 * how many rows and columns are drawn.
 */
import { Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { DirectionProvider, ListNavigation } from "effect/ui/kit"

/**
 * The props of a `GridNavigation`: how many `rows` and `columns` of cells
 * are drawn, header rows included. `tree: true` is for rows that hold rows:
 * the table then has `role="treegrid"`, which lets its rows say their level.
 * `pageSize` is how many rows Page Up and Page Down move, 10 unless set.
 */
export const GridNavigationProps = Schema.Struct({
  rows: Schema.Number,
  columns: Schema.Number,
  tree: Schema.optionalKey(Schema.Boolean),
  pageSize: Schema.optionalKey(Schema.Number)
})

export type GridNavigationProps = typeof GridNavigationProps.Type

/**
 * What a `GridNavigation` emits: `Activated`, for Enter or F2 on a cell.
 */
export const GridNavigationEvents = UiSchema.TaggedEnum({
  Activated: { row: Schema.Number, column: Schema.Number }
})

const Message = UiSchema.TaggedEnum({
  FocusedCell: { row: Schema.Number, column: Schema.Number },
  BlurredCell: {},
  // What became of moving focus to a cell: it got there, or the cell isn't drawn yet.
  Reached: {},
  Missed: { row: Schema.Number, column: Schema.Number, tries: Schema.Number },
  Waited: { row: Schema.Number, column: Schema.Number, tries: Schema.Number },
  PressedActivate: { row: Schema.Number, column: Schema.Number },
  PressedEscape: { row: Schema.Number, column: Schema.Number },
  PressedKey: { row: Schema.Number, column: Schema.Number, key: Schema.String, ctrl: Schema.Boolean }
})

const Cell = Html.ref("GridNavigationCell", "td")

const refOf = (row: number, column: number) => Cell.at(`${row}:${column}`)

// The control Enter moves to in a cell, when the cell was given one.
const Control = Html.ref("GridNavigationControl", "button")

const controlOf = (row: number, column: number) => Control.at(`${row}:${column}`)

// What `control` accepts: the elements a control in a cell is drawn as.
const controlTags = ["button", "input", "select", "textarea", "a", "div", "span"] as const

// Inside the grid, whatever the last active cell was before rows or columns went away.
const clamp = (at: number, count: number): number => Math.max(0, Math.min(at, count - 1))

// How many times focus waits for a paint and tries again, for a cell that a
// table drawing only some of its cells hasn't drawn yet.
const focusTries = 8

// Moves focus to a cell, and says whether it was there to take it.
const focusCell = (at: { readonly row: number; readonly column: number }, tries: number) =>
  Command.map(
    HtmlCommand.Focus.make({ ref: refOf(at.row, at.column) }),
    ({ found }) => found || tries === 0 ? Message.Reached() : Message.Missed({ ...at, tries })
  )

const movesFocus = (key: string): boolean =>
  key === "ArrowUp" || key === "ArrowDown" || key === "ArrowLeft" || key === "ArrowRight" || key === "Home" ||
  key === "End" || key === "PageUp" || key === "PageDown"

export const GridNavigation = Html.component({
  name: "GridNavigation",
  props: GridNavigationProps,
  // `self`: whether the active cell itself has focus, and not a control inside it.
  model: Schema.Struct({ row: Schema.Number, column: Schema.Number, self: Schema.Boolean }),
  message: Message,
  events: GridNavigationEvents,
  reads: { direction: { provider: DirectionProvider, optional: true } }
}).make({
  init: () => ({ row: 0, column: 0, self: false }),
  update: {
    // A click or Tab into a cell makes it the tab stop.
    FocusedCell: ($, { column, row }) =>
      $.model.row === row && $.model.column === column && $.model.self ? $.model : { row, column, self: true },
    BlurredCell: ($) => $.model.self ? { ...$.model, self: false } : $.model,
    Reached: ($) => $.model,
    // The cell isn't drawn. Unless another cell became active since, look again after a paint.
    Missed: ($, { column, row, tries }) =>
      $.model.row === row && $.model.column === column
        ? $.set($.model).run(HtmlCommand.waitForPaint(() => Message.Waited({ row, column, tries: tries - 1 })))
        : $.model,
    Waited: ($, { column, row, tries }) =>
      $.model.row === row && $.model.column === column ? $.set($.model).run(focusCell({ row, column }, tries)) : $.model,
    // Tell the consumer, who may open an editor, and move to the cell's
    // control. A cell without one has nothing under that ref, so nothing moves.
    PressedActivate: ($, at) =>
      $.set($.model)
        .emit(GridNavigationEvents.Activated(at))
        .run(HtmlCommand.Focus.make({ ref: controlOf(at.row, at.column) }).pipe(Command.asNoop)),
    // Out of a control and back to its cell, where the arrow keys move again.
    PressedEscape: ($, at) =>
      $.set({ ...at, self: $.model.self }).run(HtmlCommand.Focus.make({ ref: refOf(at.row, at.column) }).pipe(Command.asNoop)),
    PressedKey: ($, { column, ctrl, key, row }) => {
      const lastRow = $.props.rows - 1
      const lastColumn = $.props.columns - 1
      const rtl = $.reads.direction?.direction === "rtl"
      const vertical = key === "ArrowUp" || key === "ArrowDown" || (ctrl && (key === "Home" || key === "End"))
      const horizontal = !vertical || ctrl
      const pageSize = $.props.pageSize ?? 10
      const target = key === "PageUp" || key === "PageDown"
        ? { row: clamp(row + (key === "PageUp" ? -pageSize : pageSize), $.props.rows), column }
        : {
          row: vertical
            ? ListNavigation.target(key, { at: row, last: lastRow, orientation: "vertical", loop: "none" }) ?? row
            : row,
          column: horizontal
            ? ListNavigation.target(key, { at: column, last: lastColumn, orientation: "horizontal", rtl, loop: "none" }) ??
              column
            : column
        }
      return target.row < 0 || target.column < 0 || (target.row === row && target.column === column)
        ? $.model
        : $.set({ ...target, self: $.model.self }).run(focusCell(target, focusTries))
    }
  },
  parts: (p, model) => {
    const active = { row: clamp(model.row, p.props.rows), column: clamp(model.column, p.props.columns) }
    const cell = p.part(["td", "th", "div"], (b, at: { readonly row: number; readonly column: number }) =>
      b
        .attr("tabindex", at.row === active.row && at.column === active.column ? "0" : "-1")
        .ref(refOf(at.row, at.column) as never)
        .on("focus", Message.FocusedCell(at))
        .on("blur", Message.BlurredCell())
        .on(
          "keydown",
          ({ alt, ctrl, editable, key, meta, shift }) => {
            if (editable || alt || meta) return undefined
            if (key === "Escape") return model.self ? undefined : Message.PressedEscape(at)
            if (movesFocus(key)) return Message.PressedKey({ ...at, key, ctrl })
            // Enter or F2 on the cell itself. On a control inside it, the key is the control's.
            return (key === "Enter" || key === "F2") && model.self && !ctrl && !shift ? Message.PressedActivate(at) : undefined
          },
          { preventDefault: true }
        ))
    const control = p.part(controlTags, (b, at: { readonly row: number; readonly column: number }) =>
      // Out of the Tab order: the grid is one Tab stop, and Enter reaches the control.
      b.attr("tabindex", "-1").ref(controlOf(at.row, at.column) as never))
    return {
      /** The cell that is the tab stop. */
      active,
      grid: p.part(["table", "div"], (b) => b.attr("role", p.props.tree === true ? "treegrid" : "grid")),
      cell: <B extends Parameters<typeof cell>[0]>(part: { readonly element: B; readonly row: number; readonly column: number }) =>
        cell(part.element, { row: part.row, column: part.column }),
      /** The control in a cell that Enter or F2 on the cell moves to. */
      control: <B extends Parameters<typeof control>[0]>(part: { readonly element: B; readonly row: number; readonly column: number }) =>
        control(part.element, { row: part.row, column: part.column })
    }
  }
})
