import { DateTime, Effect, Schema } from "effect"
import { UiSchema, View } from "effect/ui"
import { Html, HtmlServer } from "effect/ui/html"
import { HtmlLocator, HtmlPlay, HtmlScene } from "effect/ui/html/testing"
import { Checkbox, CheckboxGroup, Input } from "effect/ui/kit"
import { Locator, TestHost } from "effect/ui/testing"
import { describe, expect, test } from "vitest"
import { DataTable } from "../../src/effect-ui/DataTable.ts"
import { Column, TableState } from "../../src/index.ts"

const Invoice = Schema.Struct({
  id: Schema.String,
  customer: Schema.String,
  amount: Schema.Number,
  tags: Schema.Array(Schema.String)
})

type Invoice = typeof Invoice.Type

const customers = ["Grace", "Ada", "Linus", "Margaret", "Alan"]

// Five invoices. In the order given: Grace 30, Ada 10, Linus 50, Margaret 20, Alan 40.
const rows: ReadonlyArray<Invoice> = [30, 10, 50, 20, 40].map((amount, index) => ({
  id: `INV-${index + 1}`,
  customer: customers[index]!,
  amount,
  tags: []
}))

const columns = Column.fromStruct(Invoice, { only: ["customer", "amount", "tags"] })

const Message = UiSchema.TaggedEnum({ ChangedTable: { state: TableState.TableState } })

// A page that owns the table state, as an app would. Two rows to a page.
const Invoices = Html.component({
  name: "Invoices",
  model: Schema.Struct({ table: TableState.TableState }),
  message: Message
}).make({
  init: () => ({ table: { ...TableState.initial, pagination: { pageIndex: 0, pageSize: 2 } } }),
  update: { ChangedTable: ($, { state }) => $.evolve({ table: state }) },
  view: (h, model) =>
    DataTable({
      rows,
      columns,
      state: model.table,
      rowId: (row: Invoice) => row.id,
      onChange: (state) => Message.ChangedTable({ state }),
      view: (table) =>
        h.div(
          Input(h, table.search()).attrs({ type: "search", "aria-label": "Search invoices" }),
          h.table.children(
            h.thead(
              h.tr(
                h.th(table.selectAll({ element: h.input.attr("aria-label", "Select page") })),
                table.columns.map((column) =>
                  table.columnHeader({ element: h.th.key(column.id), column: column.id }).children(
                    table.sortButton({ element: h.button, column: column.id }).children(column.header)
                  )
                )
              )
            ),
            h.tbody(
              table.visible.map((row) =>
                table.row({ element: h.tr, row }).children(
                  h.td(table.selectRow({ element: h.input.attr("aria-label", "Select " + row.customer), row })),
                  h.td(row.customer),
                  h.td(String(row.amount)),
                  h.td(row.tags.join(", "))
                )
              )
            )
          ),
          table.previousPage({ element: h.button }).children("Previous"),
          h.p.attrs({ role: "status", "aria-label": "Page" })
            .children(`${table.page.from} to ${table.page.to} of ${table.page.rowCount}`),
          table.nextPage({ element: h.button }).children("Next"),
          h.p.attrs({ role: "status", "aria-label": "Selected" }).children(table.state.selection.join(" "))
        )
    })
})

const scene = HtmlScene.make(Invoices, {})
const run = <A>(effect: Effect.Effect<A, never, any>) => Effect.runSync(Effect.scoped(effect) as Effect.Effect<A>)

const button = (name: string) => HtmlLocator.role("button", { name })
const checkbox = (name: string) => HtmlLocator.role("checkbox", { name })
const body = Locator.tag("tbody")
const status = HtmlLocator.role("status", { name: "Page" })
const selected = HtmlLocator.role("status", { name: "Selected" })

describe("DataTable on the server", () => {
  test("renders the first page with the table's attributes on the consumer's markup", async () => {
    const { html } = await Effect.runPromise(HtmlServer.renderToHtml(Invoices, {}))
    expect(html).toContain("Grace")
    expect(html).toContain("Ada")
    expect(html).not.toContain("Linus")
    expect(html).toContain("1 to 2 of 5")
    expect(html).toMatch(/<th[^>]* scope="col"/)
    expect(html).toMatch(/<input[^>]* type="search"/)
    expect(html).not.toContain("aria-sort")
  })
})

describe("DataTable sorting", () => {
  test("a press on a header sorts ascending, then descending, then not at all", () =>
    run(Effect.gen(function*() {
      const s = yield* scene
      s.click(button("Amount"))
      s.expect(HtmlLocator.role("columnheader", { name: "Amount" })).toHaveAttribute("aria-sort", "ascending")
      s.expect(body).toHaveText("Ada10Margaret20")
      s.click(button("Amount"))
      s.expect(HtmlLocator.role("columnheader", { name: "Amount" })).toHaveAttribute("aria-sort", "descending")
      s.expect(body).toHaveText("Linus50Alan40")
      s.click(button("Amount"))
      s.expect(HtmlLocator.role("columnheader", { name: "Amount" })).toHaveAttribute("aria-sort", false)
      s.expect(body).toHaveText("Grace30Ada10")
    })))

  test("only the sorted column says it is sorted", () =>
    run(Effect.gen(function*() {
      const s = yield* scene
      s.click(button("Customer"))
      s.expect(HtmlLocator.role("columnheader", { name: "Customer" })).toHaveAttribute("aria-sort", "ascending")
      s.expect(HtmlLocator.role("columnheader", { name: "Amount" })).toHaveAttribute("aria-sort", false)
    })))

  test("sorting goes back to the first page", () =>
    run(Effect.gen(function*() {
      const s = yield* scene
      s.click(button("Next"))
      s.expect(status).toHaveText("3 to 4 of 5")
      s.click(button("Amount"))
      s.expect(status).toHaveText("1 to 2 of 5")
    })))

  test("a column that can't be sorted has a disabled button", () =>
    run(Effect.gen(function*() {
      const s = yield* scene
      s.expect(button("Tags")).toBeDisabled()
      s.expect(button("Amount")).toBeDisabled(false)
    })))
})

describe("DataTable pagination", () => {
  test("the page buttons move through the pages and stop at the ends", () =>
    run(Effect.gen(function*() {
      const s = yield* scene
      s.expect(button("Previous")).toBeDisabled()
      s.expect(status).toHaveText("1 to 2 of 5")
      s.click(button("Next"))
      s.expect(status).toHaveText("3 to 4 of 5")
      s.expect(button("Previous")).toBeDisabled(false)
      s.click(button("Next"))
      s.expect(status).toHaveText("5 to 5 of 5")
      s.expect(button("Next")).toBeDisabled()
      s.click(button("Previous"))
      s.expect(status).toHaveText("3 to 4 of 5")
    })))
})

describe("DataTable search", () => {
  test("typing filters the rows and goes back to the first page", () =>
    run(Effect.gen(function*() {
      const s = yield* scene
      s.click(button("Next"))
      s.type(HtmlLocator.label("Search invoices"), "a")
      // Grace, Ada, Margaret and Alan contain an "a". Linus doesn't.
      s.expect(status).toHaveText("1 to 2 of 4")
      s.expect(HtmlLocator.label("Search invoices")).toHaveValue("a")
      s.type(HtmlLocator.label("Search invoices"), "lin")
      s.expect(status).toHaveText("1 to 1 of 1")
    })))
})

describe("DataTable selection", () => {
  test("a row's checkbox selects and clears the row", () =>
    run(Effect.gen(function*() {
      const s = yield* scene
      s.click(checkbox("Select Ada"))
      s.expect(checkbox("Select Ada")).toBeChecked()
      s.expect(checkbox("Select Grace")).toBeChecked(false)
      s.expect(selected).toHaveText("INV-2")
      s.click(checkbox("Select Ada"))
      s.expect(selected).toHaveText("")
    })))

  test("the header checkbox is mixed while part of the page is selected", () =>
    run(Effect.gen(function*() {
      const s = yield* scene
      s.expect(checkbox("Select page")).toHaveAttribute("aria-checked", false)
      s.click(checkbox("Select Ada"))
      s.expect(checkbox("Select page")).toHaveAttribute("aria-checked", "mixed")
      s.click(checkbox("Select Grace"))
      s.expect(checkbox("Select page")).toHaveAttribute("aria-checked", false)
      s.expect(checkbox("Select page")).toBeChecked()
    })))

  test("the header checkbox selects the page, and leaves other pages' rows selected", () =>
    run(Effect.gen(function*() {
      const s = yield* scene
      s.click(checkbox("Select page"))
      s.expect(selected).toHaveText("INV-1 INV-2")
      s.click(button("Next"))
      s.expect(checkbox("Select page")).toBeChecked(false)
      s.click(checkbox("Select page"))
      s.expect(selected).toHaveText("INV-1 INV-2 INV-3 INV-4")
      s.click(checkbox("Select page"))
      s.expect(selected).toHaveText("INV-1 INV-2")
    })))

  test("a selected row is marked on its element", () =>
    run(Effect.gen(function*() {
      const s = yield* scene
      s.click(checkbox("Select Ada"))
      s.expect(HtmlLocator.role("row", { name: /Ada/ })).toHaveAttribute("data-selected", "")
      s.expect(HtmlLocator.role("row", { name: /Grace/ })).toHaveAttribute("data-selected", false)
    })))
})

describe("DataTable mistakes", () => {
  const render = (view: Parameters<typeof DataTable<Invoice, never, unknown>>[0]["view"], rowId?: (row: Invoice) => string) =>
    DataTable<Invoice, never, unknown>({
      rows,
      columns,
      state: TableState.initial,
      ...(rowId === undefined ? {} : { rowId }),
      onChange: () => undefined as never,
      view
    })

  test("a part that names an unknown column throws", () => {
    expect(() => render((table) => table.sortButton({ element: Html.tags.button as never, column: "nope" })))
      .toThrow("DataTable: sortButton names \"nope\", which isn't in columns")
  })

  test("a selection part without rowId throws", () => {
    expect(() => render((table) => table.selectAll({ element: Html.tags.input as never })))
      .toThrow("DataTable: selectAll needs rowId")
  })
})

// The same page, with selection drawn by the kit's CheckboxGroup and Checkbox.
const KitInvoices = Html.component({
  name: "KitInvoices",
  model: Schema.Struct({ table: TableState.TableState }),
  message: Message
}).make({
  init: () => ({ table: { ...TableState.initial, pagination: { pageIndex: 0, pageSize: 2 } } }),
  update: { ChangedTable: ($, { state }) => $.evolve({ table: state }) },
  view: (h, model) =>
    DataTable({
      rows,
      columns,
      state: model.table,
      rowId: (row: Invoice) => row.id,
      onChange: (state) => Message.ChangedTable({ state }),
      view: (table) =>
        CheckboxGroup(h, {
          ...table.checkboxGroup(),
          view: (group) =>
            group.root(h.div).children(
              h.table.children(
                h.thead(
                  h.tr(
                    h.th(
                      Checkbox(h, {
                        key: "all",
                        props: { parent: true },
                        view: (checkbox) => checkbox.root(h.button.attr("aria-label", "Select page"))
                      })
                    ),
                    h.th("Customer")
                  )
                ),
                h.tbody(
                  table.visible.map((row) =>
                    table.row({ element: h.tr, row }).children(
                      h.td(
                        Checkbox(h, {
                          key: row.id,
                          props: { value: row.id },
                          view: (checkbox) => checkbox.root(h.button.attr("aria-label", "Select " + row.customer))
                        })
                      ),
                      h.td(row.customer)
                    )
                  )
                )
              ),
              table.nextPage({ element: h.button }).children("Next"),
              table.previousPage({ element: h.button }).children("Previous"),
              h.p.attrs({ role: "status", "aria-label": "Selected" }).children(table.state.selection.join(" "))
            )
        })
    })
})

describe("selection with the kit's CheckboxGroup", () => {
  // A scene doesn't run a child component's update, so these run as a Play:
  // the whole tree mounted on a test host.
  const mount = HtmlPlay.make(KitInvoices, {})
  const play = (steps: (p: Effect.Success<typeof mount>) => Effect.Effect<void, unknown>) =>
    Effect.runPromise(mount.pipe(Effect.flatMap(steps), Effect.scoped, Effect.provide(TestHost.layer())))
  const page = checkbox("Select page")

  test("a member selects its row, and the parent goes mixed", () =>
    play((p) =>
      Effect.gen(function*() {
        yield* p.click(checkbox("Select Grace"))
        yield* p.expect(selected).toHaveText("INV-1")
        yield* p.expect(checkbox("Select Grace")).toHaveAttribute("aria-checked", "true")
        yield* p.expect(page).toHaveAttribute("aria-checked", "mixed")
      })
    ))

  test("the parent selects the page, and rows selected on other pages stay", () =>
    play((p) =>
      Effect.gen(function*() {
        yield* p.click(checkbox("Select Grace"))
        yield* p.click(button("Next"))
        yield* p.expect(page).toHaveAttribute("aria-checked", "false")
        yield* p.click(page)
        yield* p.expect(selected).toHaveText("INV-1 INV-3 INV-4")
        yield* p.click(checkbox("Select Linus"))
        yield* p.expect(selected).toHaveText("INV-1 INV-4")
        yield* p.click(page)
        yield* p.click(page)
        yield* p.expect(selected).toHaveText("INV-1")
      })
    ))

  test("needs rowId", () => {
    expect(() =>
      DataTable({
        rows,
        columns,
        state: TableState.initial,
        onChange: (state) => Message.ChangedTable({ state }),
        view: (table) => table.checkboxGroup()
      })
    ).toThrow("DataTable: checkboxGroup needs rowId")
  })
})

describe("filter bindings", () => {
  const Order = Schema.Struct({
    customer: Schema.String,
    amount: Schema.Number,
    status: Schema.Literals(["Draft", "Paid"]),
    paid: Schema.Boolean,
    issuedAt: Schema.Date,
    tags: Schema.Array(Schema.String)
  })
  const orderColumns = Column.fromStruct(Order, { columns: { customer: { filterable: false } } })

  // The message is the next state itself, so a handler's result can be read.
  const bind = <A>(
    filters: TableState.TableState["filters"],
    view: (table: Parameters<Parameters<typeof DataTable<typeof Order.Type, TableState.TableState, A>>[0]["view"]>[0]) => A
  ) =>
    DataTable({
      rows: [],
      columns: orderColumns,
      state: { ...TableState.initial, filters, pagination: { pageIndex: 3, pageSize: 10 } },
      onChange: (state) => state,
      view
    })

  test("textFilter shows the filter's text and sets it, back on the first page", () => {
    const status = bind([{ _tag: "Text", column: "status", contains: "pa" }], (table) => table.textFilter("status"))
    expect(status.props).toEqual({ value: "pa" })
    const next = status.onUpdate({ value: "dra" })
    expect(next.filters).toEqual([{ _tag: "Text", column: "status", contains: "dra" }])
    expect(next.pagination.pageIndex).toBe(0)
    expect(status.onUpdate({ value: "" }).filters).toEqual([])
  })

  test("numberFilter sets one bound and keeps the other", () => {
    const empty = bind([], (table) => table.numberFilter({ column: "amount", bound: "min" }))
    expect(empty.props).toEqual({ value: null })
    expect(empty.onEmit.Updated({ value: 10 }).filters).toEqual([{ _tag: "NumberRange", column: "amount", min: 10 }])

    const filters = [{ _tag: "NumberRange", column: "amount", min: 10, max: 50 }] as const
    const max = bind(filters, (table) => table.numberFilter({ column: "amount", bound: "max" }))
    expect(max.props).toEqual({ value: 50 })
    expect(max.onEmit.Updated({ value: 40 }).filters).toEqual([{ _tag: "NumberRange", column: "amount", min: 10, max: 40 }])
    expect(max.onEmit.Updated({ value: null }).filters).toEqual([{ _tag: "NumberRange", column: "amount", min: 10 }])
  })

  test("numberFilter clears the filter when both bounds are empty", () => {
    const min = bind(
      [{ _tag: "NumberRange", column: "amount", min: 10 }],
      (table) => table.numberFilter({ column: "amount", bound: "min" })
    )
    expect(min.onEmit.Updated({ value: null }).filters).toEqual([])
  })

  test("dateFilter turns a picked day into local times, with `to` to the end of its day", () => {
    const picked = DateTime.makeUnsafe(Date.UTC(2026, 2, 5))
    const from = bind([], (table) => table.dateFilter({ column: "issuedAt", bound: "from" }))
    expect(from.props).toEqual({ value: null })
    const start = new Date(2026, 2, 5).getTime()
    expect(from.onEmit.Committed({ date: picked }).filters).toEqual([{ _tag: "DateRange", column: "issuedAt", from: start }])

    const end = new Date(2026, 2, 6).getTime() - 1
    const to = bind(
      [{ _tag: "DateRange", column: "issuedAt", from: start }],
      (table) => table.dateFilter({ column: "issuedAt", bound: "to" })
    )
    expect(to.onEmit.Committed({ date: picked }).filters).toEqual([
      { _tag: "DateRange", column: "issuedAt", from: start, to: end }
    ])

    // And back: both bounds show the day that was picked.
    const shown = bind(
      [{ _tag: "DateRange", column: "issuedAt", from: start, to: end }],
      (table) => [
        table.dateFilter({ column: "issuedAt", bound: "from" }).props.value,
        table.dateFilter({ column: "issuedAt", bound: "to" }).props.value
      ]
    )
    expect(shown.map((day) => day === null ? null : DateTime.toEpochMillis(day))).toEqual([
      Date.UTC(2026, 2, 5),
      Date.UTC(2026, 2, 5)
    ])
  })

  test("optionsFilter lists the column's options and sets the ticked ones", () => {
    const status = bind([{ _tag: "OneOf", column: "status", values: ["Paid"] }], (table) => table.optionsFilter("status"))
    expect(status.props).toEqual({ value: ["Paid"], allValues: ["Draft", "Paid"] })
    expect(status.onEmit.Updated({ value: ["Draft", "Paid"] }).filters).toEqual([
      { _tag: "OneOf", column: "status", values: ["Draft", "Paid"] }
    ])
    expect(status.onEmit.Updated({ value: [] }).filters).toEqual([])
  })

  test("booleanFilter is on while the filter asks for its value", () => {
    const off = bind([], (table) => table.booleanFilter({ column: "paid" }))
    expect(off.props).toEqual({ checked: false })
    expect(off.onToggle({ checked: true }).filters).toEqual([{ _tag: "Boolean", column: "paid", value: true }])

    const filters = [{ _tag: "Boolean", column: "paid", value: false }] as const
    expect(bind(filters, (table) => table.booleanFilter({ column: "paid" })).props).toEqual({ checked: false })
    const unpaid = bind(filters, (table) => table.booleanFilter({ column: "paid", value: false }))
    expect(unpaid.props).toEqual({ checked: true })
    expect(unpaid.onToggle({ checked: false }).filters).toEqual([])
  })

  test("a binding throws for a column it can't filter", () => {
    expect(() => bind([], (table) => table.textFilter("amount"))).toThrow(
      'DataTable: textFilter names "amount", a number column. It needs string or enum'
    )
    expect(() => bind([], (table) => table.textFilter("customer"))).toThrow(
      'DataTable: textFilter names "customer", which isn\'t filterable'
    )
    expect(() => bind([], (table) => table.optionsFilter("nope"))).toThrow(
      'DataTable: optionsFilter names "nope", which isn\'t in columns'
    )
  })
})

describe("what a part writes", () => {
  const Probe = (draw: (h: any, table: any) => unknown) =>
    Html.component({ name: "Probe", model: Schema.Struct({}), message: Message }).make({
      init: () => ({}),
      update: { ChangedTable: ($) => $.model },
      view: (h) =>
        DataTable({
          rows,
          columns,
          state: { ...TableState.initial, sorting: [{ column: "amount", direction: "asc" }] },
          rowId: (row: Invoice) => row.id,
          onChange: (state) => Message.ChangedTable({ state }),
          view: (table) => draw(h, table) as never
        })
    })
  const htmlOf = (draw: (h: any, table: any) => unknown) =>
    Effect.runPromise(HtmlServer.renderToHtml(Probe(draw), {})).then(({ html }) => html)

  test("wins over an attribute chained after the part, and keeps the rest", async () => {
    const html = await htmlOf((h, table) =>
      h.table(h.thead(h.tr(
        table.columnHeader({ element: h.th, column: "amount" }).attr("aria-sort", "none").class("mine").children("Amount")
      )))
    )
    expect(html).toMatch(/<th[^>]* aria-sort="ascending"/)
    expect(html).toMatch(/<th[^>]* class="mine"/)
  })

  test("throws when the element already handles the part's event, set before or after", async () => {
    // A server render reports a view's throw instead of rethrowing it, so
    // each element is built inside the view and what it throws is kept.
    const thrown = async (draw: (h: any, table: any) => any) => {
      const seen: Array<unknown> = []
      await htmlOf((h, table) => {
        try {
          View.build(draw(h, table), [])
        } catch (error) {
          seen.push(error)
        }
        return h.div
      })
      return seen.map(String)
    }
    const clash = "Error: DataTable: the element already handles click, which sortButton would replace"
    expect(
      await thrown((h, table) => table.sortButton({ element: h.button.on("click", () => undefined), column: "amount" }))
    ).toEqual([clash])
    expect(
      await thrown((h, table) => table.sortButton({ element: h.button, column: "amount" }).on("click", () => undefined))
    ).toEqual([clash])
    expect(await thrown((h, table) => table.sortButton({ element: h.button, column: "amount" }))).toEqual([])
  })
})

describe("Shift held", () => {
  // Five rows to a page, so a range has room.
  const Wide = Html.component({
    name: "Wide",
    model: Schema.Struct({ table: TableState.TableState }),
    message: Message
  }).make({
    init: () => ({ table: TableState.initial }),
    update: { ChangedTable: ($, { state }) => $.evolve({ table: state }) },
    view: (h, model) =>
      DataTable({
        rows,
        columns,
        state: model.table,
        rowId: (row: Invoice) => row.id,
        onChange: (state) => Message.ChangedTable({ state }),
        view: (table) =>
          h.div(
            h.table(
              h.thead(h.tr(
                table.columnHeader({ element: h.th, column: "customer" }).children(
                  table.sortButton({ element: h.button, column: "customer" }).children("Customer")
                ),
                table.columnHeader({ element: h.th, column: "amount" }).children(
                  table.sortButton({ element: h.button, column: "amount" }).children("Amount")
                )
              )),
              h.tbody(
                table.visible.map((row) =>
                  table.row({ element: h.tr, row }).children(
                    h.td(table.selectRow({ element: h.input.attr("aria-label", "Select " + row.customer), row })),
                    h.td(row.customer)
                  )
                )
              )
            ),
            h.p.attrs({ role: "status", "aria-label": "Selected" }).children(table.state.selection.join(" ")),
            h.p.attrs({ role: "status", "aria-label": "Sorting" })
              .children(table.state.sorting.map((sort) => `${sort.column} ${sort.direction}`).join(", "))
          )
      })
  })
  const wide = HtmlScene.make(Wide, {})
  const shiftClick = { shift: true }

  test("a click on a row's checkbox selects from the row used last to this one", () =>
    run(Effect.gen(function*() {
      const s = yield* wide
      s.click(checkbox("Select Ada"))
      s.fire(checkbox("Select Margaret"), "click", shiftClick)
      s.expect(selected).toHaveText("INV-2 INV-3 INV-4")
    })))

  test("the range runs upwards too, and starts from a row that was unselected", () =>
    run(Effect.gen(function*() {
      const s = yield* wide
      s.click(checkbox("Select Margaret"))
      s.click(checkbox("Select Margaret"))
      s.expect(selected).toHaveText("")
      s.fire(checkbox("Select Grace"), "click", shiftClick)
      s.expect(selected).toHaveText("INV-1 INV-2 INV-3 INV-4")
    })))

  test("with no row used yet, the click selects its own row", () =>
    run(Effect.gen(function*() {
      const s = yield* wide
      s.fire(checkbox("Select Linus"), "click", shiftClick)
      s.expect(selected).toHaveText("INV-3")
    })))

  test("a click on a sort button adds the column to the sort", () =>
    run(Effect.gen(function*() {
      const s = yield* wide
      s.click(button("Amount"))
      s.fire(button("Customer"), "click", shiftClick)
      s.expect(HtmlLocator.role("status", { name: "Sorting" })).toHaveText("amount asc, customer asc")
    })))
})

describe("column visibility", () => {
  const locked = Column.fromStruct(Invoice, { only: ["customer", "amount", "tags"], columns: { customer: { hideable: false } } })
  const bind = <A>(hiddenColumns: ReadonlyArray<string>, view: (table: any) => A): A =>
    DataTable({
      rows,
      columns: locked,
      state: { ...TableState.initial, hiddenColumns, sorting: [{ column: "amount", direction: "desc" }] },
      onChange: (state) => state,
      view
    })

  test("`columns` holds the ones to draw and `allColumns` every one", () => {
    const seen = bind(["amount"], (table) => [table.columns, table.allColumns].map((list) => list.map((c: any) => c.id)))
    expect(seen).toEqual([["customer", "tags"], ["customer", "amount", "tags"]])
  })

  test("a hidden column still sorts the rows", () => {
    expect(bind(["amount"], (table) => table.visible[0].customer)).toBe("Linus")
  })

  test("the menu lists every column, checked while shown, and a pick switches one", () => {
    const { menu } = bind(["amount"], (table) => table.columnVisibility())
    expect(menu.items).toEqual([
      { value: "customer", label: "Customer", checked: true, disabled: true },
      { value: "amount", label: "Amount", checked: false, disabled: false },
      { value: "tags", label: "Tags", checked: true, disabled: false }
    ])
    expect(menu.Picked({ value: "amount", checked: true }).hiddenColumns).toEqual([])
    expect(menu.Picked({ value: "tags", checked: false }).hiddenColumns).toEqual(["amount", "tags"])
    expect(menu.Picked({ value: "tags" }).hiddenColumns).toEqual(["amount", "tags"])
  })

  test("the checkbox group gets the shown columns and hides the ones it stops listing", () => {
    const { checkboxGroup } = bind(["amount", "gone"], (table) => table.columnVisibility())
    expect(checkboxGroup.props).toEqual({ value: ["customer", "tags"], allValues: ["customer", "amount", "tags"] })
    expect(checkboxGroup.locked).toEqual(["customer"])
    expect(checkboxGroup.onEmit.Updated({ value: ["customer", "amount"] }).hiddenColumns).toEqual(["gone", "tags"])
    // The column that can't be hidden stays, even when the group leaves it out.
    expect(checkboxGroup.onEmit.Updated({ value: [] }).hiddenColumns).toEqual(["gone", "amount", "tags"])
  })
})

describe("column order", () => {
  const bind = <A>(state: Partial<TableState.TableState>, view: (table: any) => A): A =>
    DataTable({ rows, columns, state: { ...TableState.initial, ...state }, onChange: (next) => next, view })
  const drawn = (table: any) => table.columns.map((column: any) => column.id)

  test("the columns are drawn in the state's order", () => {
    expect(bind({ columnOrder: ["tags", "customer"] }, drawn)).toEqual(["tags", "customer", "amount"])
  })

  test("the binding lists the drawn columns, and a move reorders them", () => {
    const order = bind({}, (table) => table.columnOrder())
    expect(order.props).toEqual({ items: ["customer", "amount", "tags"] })
    expect(order.onEmit({ from: 0, to: 2 }).columnOrder).toEqual(["amount", "tags", "customer"])
    expect(order.onEmit({ from: 2, to: 0 }).columnOrder).toEqual(["tags", "customer", "amount"])
  })

  test("a move among the drawn columns keeps a hidden one where it was", () => {
    // Drawn: customer, tags. Moving tags before customer leaves amount after customer.
    const order = bind({ hiddenColumns: ["amount"] }, (table) => table.columnOrder())
    expect(order.props).toEqual({ items: ["customer", "tags"] })
    expect(order.onEmit({ from: 1, to: 0 }).columnOrder).toEqual(["tags", "customer", "amount"])
  })

  test("`all` lists the hidden columns too", () => {
    expect(bind({ hiddenColumns: ["amount"] }, (table) => table.columnOrder({ all: true }).props.items))
      .toEqual(["customer", "amount", "tags"])
  })

  test("a move with a position that isn't in the list changes nothing", () => {
    expect(bind({}, (table) => table.columnOrder().onEmit({ from: 0, to: 9 })).columnOrder).toEqual([])
  })

  test("the columns menu follows the order", () => {
    expect(bind({ columnOrder: ["tags"] }, (table) => table.columnVisibility().menu.items.map((item: any) => item.value)))
      .toEqual(["tags", "customer", "amount"])
  })
})

describe("column sizes", () => {
  const sized = Column.fromStruct(Invoice, {
    only: ["customer", "amount", "tags"],
    columns: { amount: { size: 100, minSize: 60, maxSize: 140 }, tags: { resizable: false } }
  })
  const Sized = Html.component({
    name: "Sized",
    model: Schema.Struct({ table: TableState.TableState }),
    message: Message
  }).make({
    init: () => ({ table: TableState.initial }),
    update: { ChangedTable: ($, { state }) => $.evolve({ table: state }) },
    view: (h, model) =>
      DataTable({
        rows,
        columns: sized,
        state: model.table,
        onChange: (state) => Message.ChangedTable({ state }),
        view: (table) =>
          h.div(
            h.table(h.thead(h.tr(
              table.columns.map((column) =>
                table.columnHeader({ element: h.th, column: column.id }).children(
                  column.header,
                  table.resizeHandle({ element: h.span.attr("aria-label", "Resize " + column.header), column: column.id })
                )
              )
            ))),
            h.p.attrs({ role: "status", "aria-label": "Sizes" }).children(
              table.columns.map((column) => table.sizeOf(column.id)).join(" ") + " = " + table.totalSize
            ),
            h.p.attrs({ role: "status", "aria-label": "Resizing" }).children(table.state.resizing?.column ?? "none")
          )
      })
  })
  const sizedScene = HtmlScene.make(Sized, {})
  const handle = (name: string) => HtmlLocator.role("slider", { name: "Resize " + name })
  const sizes = HtmlLocator.role("status", { name: "Sizes" })
  const resizing = HtmlLocator.role("status", { name: "Resizing" })

  test("the handle is a slider with the column's size and limits", () =>
    run(Effect.gen(function*() {
      const s = yield* sizedScene
      s.expect(sizes).toHaveText("150 100 150 = 400")
      s.expect(handle("Amount")).toHaveAttribute("aria-valuenow", "100")
      s.expect(handle("Amount")).toHaveAttribute("aria-valuemin", "60")
      s.expect(handle("Amount")).toHaveAttribute("aria-valuemax", "140")
      s.expect(handle("Amount")).toHaveAttribute("tabindex", "0")
    })))

  test("a drag follows the pointer, stays within the limits and ends on release", () =>
    run(Effect.gen(function*() {
      const s = yield* sizedScene
      s.fire(handle("Amount"), "pointerdown", { button: 0, x: 300 })
      s.expect(resizing).toHaveText("amount")
      s.fire(handle("Amount"), "pointermove", { x: 325 })
      s.expect(sizes).toHaveText("150 125 150 = 425")
      s.fire(handle("Amount"), "pointermove", { x: 500 })
      s.expect(sizes).toHaveText("150 140 150 = 440")
      s.fire(handle("Amount"), "pointermove", { x: 280 })
      s.fire(handle("Amount"), "pointerup", { x: 280 })
      s.expect(sizes).toHaveText("150 80 150 = 380")
      s.expect(resizing).toHaveText("none")
      // The pointer moving over the handle afterwards changes nothing.
      s.fire(handle("Amount"), "pointermove", { x: 400 })
      s.expectIgnored()
      s.expect(sizes).toHaveText("150 80 150 = 380")
    })))

  test("a cancelled drag puts the size back", () =>
    run(Effect.gen(function*() {
      const s = yield* sizedScene
      s.fire(handle("Customer"), "pointerdown", { button: 0, x: 100 })
      s.fire(handle("Customer"), "pointermove", { x: 160 })
      s.expect(sizes).toHaveText("210 100 150 = 460")
      s.fire(handle("Customer"), "pointercancel", {})
      s.expect(sizes).toHaveText("150 100 150 = 400")
      s.expect(resizing).toHaveText("none")
    })))

  test("a press with another mouse button doesn't start a drag", () =>
    run(Effect.gen(function*() {
      const s = yield* sizedScene
      s.fire(handle("Amount"), "pointerdown", { button: 2, x: 300 })
      s.expectIgnored()
      s.expect(resizing).toHaveText("none")
    })))

  test("Left and Right move by 10 pixels, Home and End go to the limits", () =>
    run(Effect.gen(function*() {
      const s = yield* sizedScene
      s.fire(handle("Amount"), "keydown", { key: "ArrowRight" })
      s.fire(handle("Amount"), "keydown", { key: "ArrowRight" })
      s.expect(sizes).toHaveText("150 120 150 = 420")
      s.fire(handle("Amount"), "keydown", { key: "ArrowLeft" })
      s.expect(sizes).toHaveText("150 110 150 = 410")
      s.fire(handle("Amount"), "keydown", { key: "Home" })
      s.expect(sizes).toHaveText("150 60 150 = 360")
      s.fire(handle("Amount"), "keydown", { key: "End" })
      s.expect(sizes).toHaveText("150 140 150 = 440")
      s.fire(handle("Amount"), "keydown", { key: "a" })
      s.expectIgnored()
      s.expect(sizes).toHaveText("150 140 150 = 440")
    })))

  test("a double click gives the column its own size back", () =>
    run(Effect.gen(function*() {
      const s = yield* sizedScene
      s.fire(handle("Amount"), "keydown", { key: "End" })
      s.fire(handle("Amount"), "dblclick", {})
      s.expect(sizes).toHaveText("150 100 150 = 400")
    })))

  test("a column that isn't resizable gets a disabled handle that does nothing", () =>
    run(Effect.gen(function*() {
      const s = yield* sizedScene
      s.expect(handle("Tags")).toHaveAttribute("aria-disabled", "true")
      s.expect(handle("Tags")).toHaveAttribute("tabindex", false)
      // No handler at all, so the scene refuses the key.
      expect(() => s.fire(handle("Tags"), "keydown", { key: "ArrowRight" })).toThrow(/nothing handles "keydown"/)
    })))
})

describe("column pinning", () => {
  const fixed = Column.fromStruct(Invoice, { only: ["customer", "amount", "tags"], columns: { tags: { pinnable: false } } })
  const bind = <A>(state: Partial<TableState.TableState>, view: (table: any) => A): A =>
    DataTable({ rows, columns: fixed, state: { ...TableState.initial, ...state }, onChange: (next) => next, view })
  const drawn = (table: any) => table.columns.map((column: any) => column.id)

  test("pinned columns are drawn at the edges", () => {
    expect(bind({ pinnedColumns: { left: ["amount"], right: ["customer"] } }, drawn)).toEqual(["amount", "tags", "customer"])
  })

  test("pinOf says where a pinned column sticks", () => {
    const pinned = { left: ["customer", "amount"], right: [] }
    expect(bind({ pinnedColumns: pinned }, (table) => table.pinOf("amount"))).toEqual({ side: "left", offset: 150, edge: true })
    expect(bind({ pinnedColumns: pinned, columnSizes: { customer: 90 } }, (table) => table.pinOf("amount").offset)).toBe(90)
    expect(bind({ pinnedColumns: pinned }, (table) => table.pinOf("tags"))).toBeUndefined()
  })

  test("a hidden pinned column takes no room", () => {
    const state = { pinnedColumns: { left: ["customer", "amount"], right: [] }, hiddenColumns: ["customer"] }
    expect(bind(state, (table) => table.pinOf("amount"))).toEqual({ side: "left", offset: 0, edge: true })
  })

  test("pinToggle pins a column, and lets it go again", () => {
    const toggle = bind({}, (table) => table.pinToggle({ column: "amount" }))
    expect(toggle.props).toEqual({ pressed: false, disabled: false })
    const next = toggle.onToggle({ pressed: true })
    expect(next.pinnedColumns).toEqual({ left: ["amount"], right: [] })
    const pressed = bind(next, (table) => table.pinToggle({ column: "amount" }))
    expect(pressed.props.pressed).toBe(true)
    expect(pressed.onToggle({ pressed: false }).pinnedColumns).toEqual({ left: [], right: [] })
  })

  test("pinToggle for the right side moves a column pinned left", () => {
    const state = { pinnedColumns: { left: ["amount"], right: [] } }
    const right = bind(state, (table) => table.pinToggle({ column: "amount", side: "right" }))
    expect(right.props.pressed).toBe(false)
    expect(right.onToggle({ pressed: true }).pinnedColumns).toEqual({ left: [], right: ["amount"] })
  })

  test("a column that isn't pinnable gets a disabled toggle", () => {
    expect(bind({}, (table) => table.pinToggle({ column: "tags" })).props).toEqual({ pressed: false, disabled: true })
  })

  test("the header says which side it is pinned to", async () => {
    const Pinned = Html.component({ name: "Pinned", model: Schema.Null, message: Message }).make({
      init: () => null,
      update: ($) => $.model,
      view: (h) =>
        DataTable({
          rows,
          columns: fixed,
          state: { ...TableState.initial, pinnedColumns: { left: [], right: ["customer"] } },
          onChange: (state) => Message.ChangedTable({ state }),
          view: (table) =>
            h.table(h.thead(h.tr(
              table.columns.map((column) => table.columnHeader({ element: h.th, column: column.id }).children(column.header))
            )))
        })
    })
    const { html } = await Effect.runPromise(HtmlServer.renderToHtml(Pinned, {}))
    expect(html).toMatch(/<th[^>]*data-pinned="right"[^>]*>Customer/)
    expect(html).not.toContain('data-pinned="left"')
  })
})

describe("without pages", () => {
  const bind = <A>(state: Partial<TableState.TableState>, view: (table: any) => A): A =>
    DataTable({
      rows,
      columns,
      state: { ...TableState.initial, pagination: { pageIndex: 1, pageSize: 2 }, ...state },
      rowId: (row: Invoice) => row.id,
      paginate: false,
      onChange: (next) => next,
      view
    })

  test("every matching row is visible, sorted and filtered, whatever the state's page", () => {
    expect(bind({}, (table) => table.visible.length)).toBe(5)
    const sorted = bind({ sorting: [{ column: "amount", direction: "desc" }] }, (table) => table.visible)
    expect(sorted.map((row: Invoice) => row.amount)).toEqual([50, 40, 30, 20, 10])
    expect(bind({ search: "ada" }, (table) => table.visible.length)).toBe(1)
  })

  test("the page is the whole table", () => {
    expect(bind({}, (table) => table.page)).toMatchObject({ from: 1, to: 5, pageCount: 1, hasNext: false, hasPrevious: false })
    expect(bind({ search: "nobody" }, (table) => table.page)).toMatchObject({ from: 0, to: 0, pageCount: 1 })
  })

  test("the selection parts stand for every row", () => {
    const group = bind({}, (table) => table.checkboxGroup())
    expect(group.props.allValues).toHaveLength(5)
  })

  test("virtualList gives the kit the row count, an exact height and the rows' place after the header", () => {
    expect(bind({}, (table) => table.virtualList({ rowHeight: 36 }).props)).toEqual({
      count: 5,
      itemSize: 36,
      measure: false,
      setSize: 6,
      firstPosition: 2
    })
    expect(bind({ search: "ada" }, (table) => table.virtualList({ rowHeight: 36 }).props.count)).toBe(1)
  })

  test("virtualGrid gives the kit both axes: the rows as virtualList does, and each drawn column's width", () => {
    const widths = bind({}, (table) => table.columns.map((column: { id: string }) => table.sizeOf(column.id)))
    expect(bind({}, (table) => table.virtualGrid({ rowHeight: 36 }).props)).toEqual({
      rows: { count: 5, size: 36, setSize: 6, firstPosition: 2 },
      columns: { count: widths.length, size: widths[0], sizes: widths }
    })
    expect(bind({ search: "ada" }, (table) => table.virtualGrid({ rowHeight: 36 }).props.rows.count)).toBe(1)
  })

  test("virtualGrid follows a resized column and leaves out a hidden one", () => {
    const first = bind({}, (table) => table.columns[0].id as string)
    const resized = bind({ columnSizes: { [first]: 240 } }, (table) => table.virtualGrid({ rowHeight: 36 }).props.columns)
    expect(resized.sizes[0]).toBe(240)
    const all = bind({}, (table) => table.virtualGrid({ rowHeight: 36 }).props.columns.count)
    const hidden = bind({ hiddenColumns: [first] }, (table) => table.virtualGrid({ rowHeight: 36 }).props.columns)
    expect(hidden.count).toBe(all - 1)
    expect(hidden.sizes).toHaveLength(all - 1)
  })
})

describe("a table drawn without table elements", () => {
  // What the kit's VirtualGrid needs: rows and header cells that are `<div>`s with roles.
  const Divs = Html.component({ name: "Divs", model: Schema.Null, message: Schema.Never }).make({
    init: () => null,
    update: ($) => $.model,
    view: (h) =>
      DataTable({
        rows,
        columns,
        state: { ...TableState.initial, sorting: [{ column: "amount", direction: "asc" }] },
        rowId: (row: Invoice) => row.id,
        onChange: (): never => {
          throw new Error("nothing changes here")
        },
        view: (table) =>
          h.div.attr("role", "table").children(
            h.div.attr("role", "row").children(
              table.columnHeader({ element: h.div.attr("role", "columnheader"), column: "amount" }).children("Amount")
            ),
            table.visible.map((row) =>
              table.row({ element: h.div.attr("role", "row"), row }).children(h.div.attr("role", "cell").children(row.customer))
            )
          )
      })
  })

  test("columnHeader on a div says how it is sorted, without a scope, and row keys by id", () =>
    run(Effect.gen(function*() {
      const s = yield* HtmlScene.make(Divs, {})
      const header = HtmlLocator.role("columnheader")
      s.expect(header).toHaveAttribute("aria-sort", "ascending")
      s.expect(header).toHaveAttribute("scope", false)
      s.expect(HtmlLocator.role("row")).toHaveCount(6)
    })))
})

describe("facets", () => {
  const bind = <A>(state: Partial<TableState.TableState>, view: (table: any) => A): A =>
    DataTable({ rows, columns: Column.fromStruct(Invoice), state: { ...TableState.initial, ...state }, onChange: (next) => next, view })
  const total = (counts: ReadonlyArray<{ count: number }>) => counts.reduce((sum, entry) => sum + entry.count, 0)

  test("with a server's facets, facet gives them as they came and counts nothing", () => {
    const facets = { customer: { counts: [{ value: "Somebody else", count: 480 }] }, amount: { counts: [], range: { min: 1, max: 9000 } } }
    const served = <A>(view: (table: any) => A): A =>
      DataTable({ rows, columns: Column.fromStruct(Invoice), state: TableState.initial, facets, onChange: (next) => next, view })
    expect(served((table) => table.facet("customer"))).toEqual({ counts: [{ value: "Somebody else", count: 480 }], range: undefined })
    expect(served((table) => table.facet("amount").range)).toEqual({ min: 1, max: 9000 })
    // No facet came for this column, so there is nothing to offer, whatever the rows hold.
    expect(served((table) => table.facet("id"))).toEqual({ counts: [], range: undefined })
  })

  test("a column's counts cover every row, whatever the page", () => {
    const facet = bind({ pagination: { pageIndex: 0, pageSize: 2 } }, (table) => table.facet("customer"))
    expect(total(facet.counts)).toBe(rows.length)
    expect(facet.range).toBeUndefined()
  })

  test("a column's own filter doesn't narrow its facet, and another column's does", () => {
    const own = bind({ filters: [{ _tag: "OneOf", column: "customer", values: ["Ada"] }] }, (table) => table.facet("customer"))
    expect(total(own.counts)).toBe(rows.length)
    const other = bind({ filters: [{ _tag: "NumberRange", column: "amount", min: 40 }] }, (table) => table.facet("customer"))
    expect(total(other.counts)).toBe(2)
  })

  test("a number column has a range", () => {
    expect(bind({}, (table) => table.facet("amount").range)).toEqual({ min: 10, max: 50 })
  })
})

describe("expanding rows", () => {
  const bind = <A>(state: Partial<TableState.TableState>, view: (table: any) => A, rowId = true): A =>
    DataTable({
      rows,
      columns,
      state: { ...TableState.initial, ...state },
      ...(rowId ? { rowId: (row: Invoice) => row.id } : {}),
      onChange: (next) => next,
      view
    })

  test("expander says whether a row is open, and opens and closes it", () => {
    const closed = bind({}, (table) => table.expander(rows[1]))
    expect(closed.props).toEqual({ open: false })
    const next = closed.onEmit.Toggled({ open: true })
    expect(next.expanded).toEqual(["INV-2"])
    const open = bind(next, (table) => ({ expander: table.expander(rows[1]), isExpanded: table.isExpanded(rows[1]) }))
    expect(open.isExpanded).toBe(true)
    expect(open.expander.onEmit.Toggled({ open: false }).expanded).toEqual([])
    expect(open.expander.onEmit.Settled()).toBeUndefined()
  })

  test("a row stays open when the page or the sort changes", () => {
    const state = { expanded: ["INV-2"], sorting: [{ column: "amount", direction: "desc" as const }] }
    expect(bind(state, (table) => table.isExpanded(rows[1]))).toBe(true)
  })

  test("expander needs rowId", () => {
    expect(() => bind({}, (table) => table.expander(rows[0]), false)).toThrow("DataTable: expander needs rowId")
    expect(bind({}, (table) => table.isExpanded(rows[0]), false)).toBe(false)
  })
})

describe("grouping", () => {
  const Grouped = Html.component({
    name: "Grouped",
    model: Schema.Struct({ table: TableState.TableState }),
    message: Message
  }).make({
    init: () => ({
      table: { ...TableState.initial, grouping: ["customer"], pagination: { pageIndex: 0, pageSize: 2 } }
    }),
    update: { ChangedTable: ($, { state }) => $.evolve({ table: state }) },
    view: (h, model) =>
      DataTable({
        rows: [...rows, { id: "INV-6", customer: "Ada", amount: 60, tags: [] }],
        columns,
        state: model.table,
        onChange: (state) => Message.ChangedTable({ state }),
        view: (table) =>
          h.table(h.tbody(
            table.grouped.map((entry) =>
              entry._tag === "Group"
                ? h.tr.key(entry.group.id).children(h.td(
                  table.groupButton({ element: h.button, group: entry.group })
                    .children(`${entry.group.value} (${entry.group.rows.length})`)
                ))
                : h.tr.key(entry.row.id).children(h.td(`${entry.row.id} ${entry.row.amount}`))
            )
          ))
      })
  })
  const groupedScene = HtmlScene.make(Grouped, {})

  test("groups every matching row, whatever the page, and a button opens a group", () =>
    run(Effect.gen(function*() {
      const s = yield* groupedScene
      s.expect(body).toHaveText("Grace (1)Ada (2)Linus (1)Margaret (1)Alan (1)")
      s.expect(button("Ada (2)")).toHaveAttribute("aria-expanded", "false")
      s.click(button("Ada (2)"))
      s.expect(button("Ada (2)")).toHaveAttribute("aria-expanded", "true")
      s.expect(body).toHaveText("Grace (1)Ada (2)INV-2 10INV-6 60Linus (1)Margaret (1)Alan (1)")
      s.click(button("Ada (2)"))
      s.expect(body).toHaveText("Grace (1)Ada (2)Linus (1)Margaret (1)Alan (1)")
    })))

  const bind = <A>(state: Partial<TableState.TableState>, view: (table: any) => A): A =>
    DataTable({ rows, columns, state: { ...TableState.initial, ...state }, onChange: (next) => next, view })

  test("nothing is grouped until the state says so", () => {
    expect(bind({}, (table) => table.grouped)).toEqual([])
  })

  test("groups follow the sort and the filters", () => {
    const state = { grouping: ["customer"], sorting: [{ column: "customer", direction: "asc" as const }], search: "a" }
    expect(bind(state, (table) => table.grouped.map((entry: any) => entry.group.value)))
      .toEqual(["Ada", "Alan", "Grace", "Margaret"])
  })

  test("groupToggle groups by a column, and stops", () => {
    const toggle = bind({}, (table) => table.groupToggle({ column: "customer" }))
    expect(toggle.props).toEqual({ pressed: false, disabled: false })
    const next = toggle.onToggle({ pressed: true })
    expect(next.grouping).toEqual(["customer"])
    const pressed = bind(next, (table) => table.groupToggle({ column: "customer" }))
    expect(pressed.props.pressed).toBe(true)
    expect(pressed.onToggle({ pressed: false }).grouping).toEqual([])
  })

  test("a column that isn't groupable gets a disabled toggle", () => {
    expect(bind({}, (table) => table.groupToggle({ column: "amount" })).props).toEqual({ pressed: false, disabled: true })
  })
})

describe("aggregates", () => {
  const bind = <A>(state: Partial<TableState.TableState>, view: (table: any) => A): A =>
    DataTable({ rows, columns, state: { ...TableState.initial, ...state }, onChange: (next) => next, view })

  test("without rows, a column is aggregated over every matching row, whatever the page", () => {
    expect(bind({ pagination: { pageIndex: 0, pageSize: 2 } }, (table) => table.aggregateOf({ column: "amount" }))).toBe(150)
    expect(bind({ search: "ada" }, (table) => table.aggregateOf({ column: "amount" }))).toBe(10)
  })

  test("with a group's rows, it is aggregated over those", () => {
    const sums = bind({ grouping: ["customer"] }, (table) =>
      table.grouped.map((entry: any) => table.aggregateOf({ column: "amount", rows: entry.group.rows })))
    expect(sums).toEqual([30, 10, 50, 20, 40])
  })

  test("how picks another aggregate, and a column with none gives undefined", () => {
    expect(bind({}, (table) => table.aggregateOf({ column: "amount", how: "max" }))).toBe(50)
    expect(bind({}, (table) => table.aggregateOf({ column: "customer" }))).toBeUndefined()
  })
})

describe("header groups", () => {
  const banded = Column.fromStruct(Invoice, {
    only: ["customer", "amount", "tags"],
    columns: { amount: { group: "Billing" }, tags: { group: "Billing" } }
  })
  const bind = <A>(state: Partial<TableState.TableState>, view: (table: any) => A): A =>
    DataTable({ rows, columns: banded, state: { ...TableState.initial, ...state }, onChange: (next) => next, view })
  const cells = (table: any) => table.headerGroups.map((cell: any) => `${cell.header ?? "-"}:${cell.span}`)

  test("follow the columns as drawn: hidden, moved and pinned", () => {
    expect(bind({}, cells)).toEqual(["-:1", "Billing:2"])
    expect(bind({ hiddenColumns: ["tags"] }, cells)).toEqual(["-:1", "Billing:1"])
    expect(bind({ columnOrder: ["amount", "customer", "tags"] }, cells)).toEqual(["Billing:1", "-:1", "Billing:1"])
    expect(bind({ pinnedColumns: { left: ["tags"], right: [] } }, cells)).toEqual(["Billing:1", "-:1", "Billing:1"])
  })

  test("the part spans its columns and says it heads a group of them", async () => {
    const Banded = Html.component({ name: "Banded", model: Schema.Null, message: Message }).make({
      init: () => null,
      update: ($) => $.model,
      view: (h) =>
        DataTable({
          rows,
          columns: banded,
          state: TableState.initial,
          onChange: (state) => Message.ChangedTable({ state }),
          view: (table) =>
            h.table(h.thead(h.tr(
              table.headerGroups.map((group) =>
                group.header === undefined
                  ? h.td.key(group.id).attr("colspan", String(group.span))
                  : table.headerGroup({ element: h.th.key(group.id), group }).children(group.header)
              )
            )))
        })
    })
    const { html } = await Effect.runPromise(HtmlServer.renderToHtml(Banded, {}))
    expect(html).toMatch(/<th[^>]*scope="colgroup"[^>]*>Billing/)
    expect(html).toMatch(/<th[^>]*colspan="2"[^>]*>Billing/)
  })
})

describe("sub-rows", () => {
  // Grace holds Ada and Linus; the others stand alone.
  const [grace, ada, linus, margaret, alan] = rows as [Invoice, Invoice, Invoice, Invoice, Invoice]
  const below = new Map([[grace.id, [linus, ada]]])
  const Nested = Html.component({
    name: "Nested",
    model: Schema.Struct({ table: TableState.TableState }),
    message: Message
  }).make({
    init: () => ({ table: TableState.initial }),
    update: { ChangedTable: ($, { state }) => $.evolve({ table: state }) },
    view: (h, model) =>
      DataTable({
        rows: [grace, margaret, alan],
        columns,
        state: model.table,
        rowId: (row: Invoice) => row.id,
        subRows: (row: Invoice) => below.get(row.id),
        onChange: (state) => Message.ChangedTable({ state }),
        view: (table) =>
          h.table(
            h.thead(h.tr(
              table.columnHeader({ element: h.th, column: "amount" }).children(
                table.sortButton({ element: h.button, column: "amount" }).children("Amount")
              )
            )),
            h.tbody(
              table.tree.map((entry) =>
                table.row({ element: h.tr, row: entry.row }).children(
                  h.td(
                    table.expandButton({ element: h.button.attr("aria-label", "Rows under " + entry.row.customer), row: entry.row }),
                    `${entry.depth}:${entry.row.customer} `
                  )
                )
              )
            )
          )
      })
  })
  const nested = HtmlScene.make(Nested, {})
  const under = (name: string) => button("Rows under " + name)

  test("a row's button shows its sub-rows below it and hides them again", () =>
    run(Effect.gen(function*() {
      const s = yield* nested
      s.expect(body).toHaveText("0:Grace 0:Margaret 0:Alan")
      s.expect(under("Grace")).toHaveAttribute("aria-expanded", "false")
      s.click(under("Grace"))
      s.expect(under("Grace")).toHaveAttribute("aria-expanded", "true")
      s.expect(body).toHaveText("0:Grace 1:Linus 1:Ada 0:Margaret 0:Alan")
      s.click(under("Grace"))
      s.expect(body).toHaveText("0:Grace 0:Margaret 0:Alan")
    })))

  test("a row with no sub-rows gets a disabled button with no expanded state", () =>
    run(Effect.gen(function*() {
      const s = yield* nested
      s.expect(under("Margaret")).toBeDisabled()
      s.expect(under("Margaret")).toHaveAttribute("aria-expanded", false)
    })))

  test("sorting orders the sub-rows too", () =>
    run(Effect.gen(function*() {
      const s = yield* nested
      s.click(under("Grace"))
      s.click(button("Amount"))
      // Ascending: Margaret 20, Grace 30 (Ada 10, Linus 50), Alan 40.
      s.expect(body).toHaveText("0:Margaret 0:Grace 1:Ada 1:Linus 0:Alan")
    })))

  test("there is no tree without subRows", () => {
    expect(DataTable({ rows, columns, state: TableState.initial, onChange: (next) => next, view: (table) => table.tree }))
      .toEqual([])
  })
})

describe("a tree's rows in a treegrid", () => {
  const [grace, ada, linus, margaret] = rows as [Invoice, Invoice, Invoice, Invoice]
  const below = new Map([[grace.id, [linus, ada]]])
  const bind = <A>(state: TableState.TableState, pick: (table: any) => A): A =>
    DataTable<Invoice, { readonly state: TableState.TableState }, A>({
      rows: [grace, margaret],
      columns,
      state,
      rowId: (row) => row.id,
      subRows: (row) => below.get(row.id),
      onChange: (next) => ({ state: next }),
      view: (table) => pick(table)
    })
  const open = { ...TableState.initial, expanded: [grace.id] }
  const attrsOf = (state: TableState.TableState) =>
    Effect.gen(function*() {
      const Rows = Html.component({ name: "Rows", model: Schema.Null, message: Schema.Never }).make({
        init: () => null,
        update: ($) => $.model,
        view: (h) =>
          bind(state, (table) =>
            h.table(h.tbody(table.tree.map((entry: any) =>
              table.treeRow({ element: h.tr.attr("aria-label", entry.row.customer.split(" ")[0]), entry }).children(h.td(entry.row.customer))
            ))))
      })
      const s = yield* HtmlScene.make(Rows, {})
      return s
    })

  test("treeRow says a row's level, its place among its siblings and whether it is open", () =>
    run(Effect.gen(function*() {
      const s = yield* attrsOf(open)
      const row = (name: string) => HtmlLocator.label(name)
      s.expect(row("Grace")).toHaveAttribute("aria-level", "1")
      s.expect(row("Grace")).toHaveAttribute("aria-posinset", "1")
      s.expect(row("Grace")).toHaveAttribute("aria-setsize", "2")
      s.expect(row("Grace")).toHaveAttribute("aria-expanded", "true")
      s.expect(row("Ada")).toHaveAttribute("aria-level", "2")
      s.expect(row("Ada")).toHaveAttribute("aria-setsize", "2")
      s.expect(row("Margaret")).toHaveAttribute("aria-posinset", "2")
      s.expect(row("Margaret")).toHaveAttribute("aria-expanded", false)
    })))

  test("toggleSubRows is the message that opens and closes a row, and nothing for a row with none", () => {
    expect(bind(TableState.initial, (table) => table.toggleSubRows(grace)).state.expanded).toEqual([grace.id])
    expect(bind(open, (table) => table.toggleSubRows(grace)).state.expanded).toEqual([])
    expect(bind(open, (table) => table.toggleSubRows(margaret))).toBeUndefined()
  })
})

describe("editing cells", () => {
  const Checked = Schema.Struct({
    id: Schema.String,
    customer: Schema.NonEmptyString,
    amount: Schema.Number.check(Schema.isGreaterThan(0))
  })
  type Checked = typeof Checked.Type
  const checkedColumns = Column.fromStruct(Checked, { only: ["customer", "amount"] })
  const EditMessage = UiSchema.TaggedEnum({
    ChangedTable: { state: TableState.TableState },
    EditedCell: { rowId: Schema.String, column: Schema.String, value: Schema.Unknown, state: TableState.TableState }
  })
  const Editable = Html.component({
    name: "Editable",
    model: Schema.Struct({ table: TableState.TableState, rows: Schema.Array(Checked) }),
    message: EditMessage
  }).make({
    init: () => ({ table: TableState.initial, rows: [{ id: "1", customer: "Grace", amount: 30 }] }),
    update: {
      ChangedTable: ($, { state }) => $.evolve({ table: state }),
      EditedCell: ($, { column, rowId, state, value }) =>
        $.evolve({
          table: state,
          rows: $.model.rows.map((row) => row.id === rowId ? { ...row, [column]: value } as Checked : row)
        })
    },
    view: (h, model) =>
      DataTable({
        rows: model.rows,
        columns: checkedColumns,
        state: model.table,
        rowId: (row: Checked) => row.id,
        onChange: (state): typeof EditMessage.Type => EditMessage.ChangedTable({ state }),
        onEdit: (edit) => EditMessage.EditedCell(edit),
        view: (table) =>
          h.table(h.tbody(table.visible.map((row) =>
            h.tr(table.columns.map((column) => {
              const cell = { row, column: column.id }
              const editor = table.editor(cell)
              return h.td.key(column.id).children(
                editor.editing
                  ? [
                    Input(h, {
                      ...table.edit(cell),
                      element: table.editInput({ element: h.input.attr("aria-label", "New " + column.id), ...cell })
                    }),
                    h.p.attr("role", "alert").children(editor.error ?? "")
                  ]
                  : [
                    `${column.id}=${editor.draft} `,
                    table.editButton({ element: h.button.attr("aria-label", "Edit " + column.id), ...cell })
                  ]
              )
            }))
          )))
      })
  })
  const editable = HtmlScene.make(Editable, {})
  const input = (column: string) => HtmlLocator.label("New " + column)
  const alert = HtmlLocator.role("alert")
  const key = (name: string) => ({ key: name })

  test("the button opens the editor with the cell's value, and Enter keeps a new one", () =>
    run(Effect.gen(function*() {
      const s = yield* editable
      s.click(button("Edit amount"))
      s.expect(input("amount")).toHaveValue("30")
      s.type(input("amount"), "45")
      s.fire(input("amount"), "keydown", key("Enter"))
      s.expect(body).toHaveText("customer=Grace amount=45")
    })))

  test("a draft the Schema refuses shows its message, and Enter keeps the editor open", () =>
    run(Effect.gen(function*() {
      const s = yield* editable
      s.click(button("Edit amount"))
      s.type(input("amount"), "-5")
      s.expect(alert).toHaveText("Expected a value greater than 0")
      s.expect(input("amount")).toHaveAttribute("aria-invalid", "true")
      s.fire(input("amount"), "keydown", key("Enter"))
      s.expectIgnored()
      s.expect(input("amount")).toHaveValue("-5")
    })))

  test("Escape closes the editor and drops the draft", () =>
    run(Effect.gen(function*() {
      const s = yield* editable
      s.click(button("Edit customer"))
      s.type(input("customer"), "Ada")
      s.fire(input("customer"), "keydown", key("Escape"))
      s.expect(body).toHaveText("customer=Grace amount=30")
    })))

  test("Enter on an unchanged value just closes the editor", () =>
    run(Effect.gen(function*() {
      const s = yield* editable
      s.click(button("Edit customer"))
      s.fire(input("customer"), "keydown", key("Enter"))
      s.expect(body).toHaveText("customer=Grace amount=30")
    })))

  test("editNumber gives a NumberField the draft as a number, and stores what it reports as text", () => {
    const row = { id: "1", customer: "Grace", amount: 30 }
    const bind = (state: TableState.TableState, column = "amount") =>
      DataTable({
        rows: [row],
        columns: checkedColumns,
        state,
        rowId: (row: Checked) => row.id,
        onChange: (next) => next,
        onEdit: (edit) => edit.state,
        view: (table) => table.editNumber({ row: table.visible[0]!, column })
      })
    const editing = (draft: string) => ({ ...TableState.initial, editing: { row: "1", column: "amount", draft } })
    expect(bind(editing("45.5")).props).toEqual({ value: 45.5 })
    expect(bind(editing("")).props).toEqual({ value: null })
    expect(bind(editing("45")).onEmit.Updated({ value: 12 }).editing).toEqual({ row: "1", column: "amount", draft: "12" })
    expect(bind(editing("45")).onEmit.Updated({ value: null }).editing?.draft).toBe("")
    expect(() => bind(editing("x"), "customer")).toThrow(/editNumber is for a number column/)
  })

  test("without onEdit no cell can be edited", () => {
    const canEdit = DataTable({
      rows: [{ id: "1", customer: "Grace", amount: 30 }],
      columns: checkedColumns,
      state: TableState.initial,
      rowId: (row: Checked) => row.id,
      onChange: (next) => next,
      view: (table) => table.editor({ row: table.visible[0]!, column: "amount" }).canEdit
    })
    expect(canEdit).toBe(false)
  })
})

describe("a column's menu", () => {
  const menuOf = (state: TableState.TableState, column: string) =>
    DataTable({ rows, columns, state, onChange: (next) => next, view: (table) => table.columnMenu(column) })
  const disabled = (state: TableState.TableState, column: string) =>
    menuOf(state, column).items.filter((item) => item.disabled).map((item) => item.value)
  const order = (state: TableState.TableState) =>
    DataTable({ rows, columns, state, onChange: (next) => next, view: (table) => table.columns.map((column) => column.id) })

  test("offers to move and resize, and disables what would do nothing", () => {
    expect(menuOf(TableState.initial, "amount").items.map((item) => item.label)).toEqual([
      "Move left",
      "Move right",
      "Narrower",
      "Wider",
      "Reset width"
    ])
    expect(disabled(TableState.initial, "customer")).toEqual(["left", "reset"])
    expect(disabled(TableState.initial, "amount")).toEqual(["reset"])
    expect(disabled(TableState.initial, "tags")).toEqual(["right", "reset"])
  })

  test("moves the column one place", () => {
    const right = menuOf(TableState.initial, "customer").Picked({ value: "right" })
    expect(order(right)).toEqual(["amount", "customer", "tags"])
    const back = menuOf(right, "customer").Picked({ value: "left" })
    expect(order(back)).toEqual(["customer", "amount", "tags"])
  })

  test("makes the column wider and narrower within its limits, and resets it", () => {
    const wider = menuOf(TableState.initial, "amount").Picked({ value: "wider" })
    expect(wider.columnSizes).toEqual({ amount: 190 })
    expect(menuOf(wider, "amount").Picked({ value: "narrower" }).columnSizes).toEqual({ amount: 150 })
    expect(menuOf(wider, "amount").Picked({ value: "reset" }).columnSizes).toEqual({})
    const narrow = { ...TableState.initial, columnSizes: { amount: 60 } }
    expect(menuOf(narrow, "amount").Picked({ value: "narrower" }).columnSizes).toEqual({ amount: 48 })
    expect(disabled({ ...TableState.initial, columnSizes: { amount: 48 } }, "amount")).toEqual(["narrower"])
  })

  test("a pinned column moves among the pinned ones only", () => {
    const pinned = { ...TableState.initial, pinnedColumns: { left: ["tags"], right: [] } }
    expect(order(pinned)).toEqual(["tags", "customer", "amount"])
    expect(disabled(pinned, "tags")).toEqual(["left", "right", "reset"])
    expect(disabled(pinned, "customer")).toEqual(["left", "reset"])
  })

  test("a disabled or unknown pick changes nothing", () => {
    expect(menuOf(TableState.initial, "customer").Picked({ value: "left" })).toBe(TableState.initial)
    expect(menuOf(TableState.initial, "customer").Picked({ value: "sideways" })).toBe(TableState.initial)
  })
})

describe("editors that hand over a whole value", () => {
  const Task = Schema.Struct({
    id: Schema.String,
    status: Schema.Literals(["Open", "Done"]),
    urgent: Schema.Boolean,
    due: Schema.Date
  })
  type Task = typeof Task.Type
  const taskColumns = Column.fromStruct(Task, { only: ["status", "urgent", "due"] })
  const task: Task = { id: "1", status: "Open", urgent: false, due: new Date(2026, 0, 15, 9, 30) }
  type Sent = { readonly edit?: { readonly column: string; readonly value: unknown }; readonly state: TableState.TableState }
  const bind = <A>(state: TableState.TableState, pick: (table: any) => A, editable = true): A =>
    DataTable<Task, Sent, A>({
      rows: [task],
      columns: taskColumns,
      state,
      rowId: (row) => row.id,
      onChange: (next) => ({ state: next }),
      ...(editable ? { onEdit: (edit) => ({ edit: { column: edit.column, value: edit.value }, state: edit.state }) } : {}),
      view: (table) => pick(table)
    })
  const cell = (column: string) => ({ row: task, column })
  const open = { ...TableState.initial, editing: { row: "1", column: "status", draft: "Open" } }

  test("editSelect shows the options, opens as the cell's editor and keeps a pick", () => {
    const select = bind(TableState.initial, (table) => table.editSelect(cell("status")))
    expect(select.props).toEqual({
      open: false,
      value: "Open",
      items: [{ value: "Open", label: "Open" }, { value: "Done", label: "Done" }],
      disabled: false
    })
    expect(select.onEmit.RequestedOpen().state.editing).toEqual({ row: "1", column: "status", draft: "Open" })
    const opened = bind(open, (table) => table.editSelect(cell("status")))
    expect(opened.props.open).toBe(true)
    expect(opened.onEmit.Picked({ value: "Done" })).toEqual({
      edit: { column: "status", value: "Done" },
      state: TableState.initial
    })
    expect(opened.onEmit.RequestedClose()).toEqual({ state: TableState.initial })
  })

  test("a pick the Schema refuses, or the value the cell has, only closes the editor", () => {
    const opened = bind(open, (table) => table.editSelect(cell("status")))
    expect(opened.onEmit.Picked({ value: "Lost" })).toEqual({ state: TableState.initial })
    expect(opened.onEmit.Picked({ value: "Open" })).toEqual({ state: TableState.initial })
  })

  test("editToggle keeps a change at once", () => {
    const toggle = bind(TableState.initial, (table) => table.editToggle(cell("urgent")))
    expect(toggle.props).toEqual({ checked: false, disabled: false })
    expect(toggle.onToggle({ checked: true }).edit).toEqual({ column: "urgent", value: true })
    expect(toggle.onToggle({ checked: false }).edit).toBeUndefined()
  })

  test("editDate shows the cell's day and keeps another as a Date at the start of that day", () => {
    const date = bind(TableState.initial, (table) => table.editDate(cell("due")))
    expect(DateTime.toPartsUtc(date.props.value)).toMatchObject({ year: 2026, month: 1, day: 15 })
    const kept = date.onEmit.Committed({ date: DateTime.makeUnsafe(Date.UTC(2026, 1, 3)) })
    expect(kept.edit).toEqual({ column: "due", value: new Date(2026, 1, 3) })
    expect(date.onEmit.Committed({ date: date.props.value }).edit).toBeUndefined()
    expect(date.onEmit.Committed({ date: null })).toEqual({ state: TableState.initial })
  })

  test("without onEdit each control is disabled and a change is dropped", () => {
    const toggle = bind(TableState.initial, (table) => table.editToggle(cell("urgent")), false)
    expect(toggle.props.disabled).toBe(true)
    expect(toggle.onToggle({ checked: true })).toEqual({ state: TableState.initial })
    expect(bind(TableState.initial, (table) => table.editSelect(cell("status")), false).props.disabled).toBe(true)
  })

  test("each throws for a column of another kind", () => {
    expect(() => bind(TableState.initial, (table) => table.editSelect(cell("urgent")))).toThrow(/editSelect is for a column of kind enum/)
    expect(() => bind(TableState.initial, (table) => table.editToggle(cell("due")))).toThrow(/kind boolean/)
    expect(() => bind(TableState.initial, (table) => table.editDate(cell("status")))).toThrow(/kind date/)
  })

  test("startEdit is the message that opens an editor, and nothing for a cell with none to open", () => {
    const opened = bind(TableState.initial, (table) => table.startEdit(cell("status")))
    expect(opened.state.editing).toEqual({ row: "1", column: "status", draft: "Open" })
    expect(bind(TableState.initial, (table) => table.startEdit(cell("urgent")))).toBeUndefined()
    expect(bind(TableState.initial, (table) => table.startEdit(cell("due")))).toBeUndefined()
    expect(bind(TableState.initial, (table) => table.startEdit(cell("status")), false)).toBeUndefined()
    expect(() => bind(TableState.initial, (table) => table.startEdit(cell("nope")))).toThrow(/startEdit/)
  })
})
