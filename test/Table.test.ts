import { Schema } from "effect"
import { describe, expect, test } from "vitest"
import { Column, Table, TableState } from "../src/index.ts"

const Invoice = Schema.Struct({
  id: Schema.String,
  customer: Schema.String,
  amount: Schema.Number,
  status: Schema.Literals(["Draft", "Sent", "Paid"])
})

type Invoice = typeof Invoice.Type

// 30 invoices: amounts 10, 20, ... 300. Every third one is Paid.
const rows: ReadonlyArray<Invoice> = Array.from({ length: 30 }, (_, index) => ({
  id: String(index + 1),
  customer: index % 2 === 0 ? "Ada" : "Grace",
  amount: (index + 1) * 10,
  status: index % 3 === 0 ? "Paid" : "Sent"
}))

const columns = Column.fromStruct(Invoice)

describe("Table.rowModel", () => {
  test("with the initial state, shows the first ten rows as they came", () => {
    const model = Table.rowModel({ rows, columns, state: TableState.initial })
    expect(model.visible.map((row) => row.id)).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"])
    expect(model.matching).toBe(rows)
    expect(model.total).toBe(30)
    expect([model.page.from, model.page.to, model.page.rowCount, model.page.pageCount]).toEqual([1, 10, 30, 3])
  })

  test("filters, then sorts, then cuts to the page", () => {
    const state: TableState.TableState = {
      ...TableState.initial,
      filters: [{ _tag: "OneOf", column: "status", values: ["Paid"] }],
      sorting: [{ column: "amount", direction: "desc" }],
      pagination: { pageIndex: 1, pageSize: 4 }
    }
    const model = Table.rowModel({ rows, columns, state })
    // Paid invoices are 1, 4, 7, ... 28: ten of them. Largest first, the
    // second page of four is the fifth to the eighth.
    expect(model.matching.map((row) => row.id)).toEqual(["28", "25", "22", "19", "16", "13", "10", "7", "4", "1"])
    expect(model.visible.map((row) => row.id)).toEqual(["16", "13", "10", "7"])
    expect([model.page.from, model.page.to, model.page.rowCount, model.page.pageCount]).toEqual([5, 8, 10, 3])
    expect(model.total).toBe(30)
  })

  test("applies the search with the filters", () => {
    const state: TableState.TableState = {
      ...TableState.initial,
      search: "grace",
      filters: [{ _tag: "NumberRange", column: "amount", max: 60 }]
    }
    expect(Table.rowModel({ rows, columns, state }).visible.map((row) => row.id)).toEqual(["2", "4", "6"])
  })

  test("shows the last page when the page index is past the matching rows", () => {
    const state: TableState.TableState = {
      ...TableState.initial,
      filters: [{ _tag: "NumberRange", column: "amount", max: 120 }],
      pagination: { pageIndex: 2, pageSize: 10 }
    }
    const model = Table.rowModel({ rows, columns, state })
    expect(model.visible.map((row) => row.id)).toEqual(["11", "12"])
    expect(model.page.pageIndex).toBe(1)
  })

  test("shows no rows and one empty page when nothing matches", () => {
    const model = Table.rowModel({ rows, columns, state: { ...TableState.initial, search: "nobody" } })
    expect(model.visible).toEqual([])
    expect([model.page.from, model.page.to, model.page.rowCount, model.page.pageCount]).toEqual([0, 0, 0, 1])
    expect(model.total).toBe(30)
  })
})

describe("changes that go back to the first page", () => {
  const onPageThree: TableState.TableState = {
    ...TableState.initial,
    pagination: { pageIndex: 2, pageSize: 10 },
    selection: ["4"]
  }

  test("toggleSort sorts the column and goes to the first page", () => {
    const state = Table.toggleSort({ state: onPageThree, column: "amount" })
    expect(state.sorting).toEqual([{ column: "amount", direction: "asc" }])
    expect(state.pagination).toEqual({ pageIndex: 0, pageSize: 10 })
  })

  test("toggleSort passes `multi` on", () => {
    const sorted = Table.toggleSort({ state: onPageThree, column: "amount" })
    expect(Table.toggleSort({ state: sorted, column: "customer", multi: true }).sorting).toEqual([
      { column: "amount", direction: "asc" },
      { column: "customer", direction: "asc" }
    ])
  })

  test("setFilter sets the filter and goes to the first page", () => {
    const state = Table.setFilter({ state: onPageThree, filter: { _tag: "Text", column: "customer", contains: "ada" } })
    expect(state.filters).toEqual([{ _tag: "Text", column: "customer", contains: "ada" }])
    expect(state.pagination.pageIndex).toBe(0)
  })

  test("clearFilter removes the filter and goes to the first page", () => {
    const filtered = Table.setFilter({
      state: onPageThree,
      filter: { _tag: "Text", column: "customer", contains: "ada" }
    })
    const state = Table.clearFilter({ state: { ...filtered, pagination: { pageIndex: 1, pageSize: 10 } }, column: "customer" })
    expect(state.filters).toEqual([])
    expect(state.pagination.pageIndex).toBe(0)
  })

  test("setSearch sets the text and goes to the first page", () => {
    const state = Table.setSearch({ state: onPageThree, search: "grace" })
    expect(state.search).toBe("grace")
    expect(state.pagination.pageIndex).toBe(0)
  })

  test("they keep the page size and the selection", () => {
    const state = Table.setSearch({ state: { ...onPageThree, pagination: { pageIndex: 2, pageSize: 25 } }, search: "x" })
    expect(state.pagination.pageSize).toBe(25)
    expect(state.selection).toEqual(["4"])
  })

  test("every result is still a valid state", () => {
    const valid = Schema.is(TableState.TableState)
    expect(valid(Table.toggleSort({ state: onPageThree, column: "amount" }))).toBe(true)
    expect(valid(Table.setFilter({ state: onPageThree, filter: { _tag: "Boolean", column: "paid", value: true } })))
      .toBe(true)
    expect(valid(Table.setSearch({ state: onPageThree, search: "a" }))).toBe(true)
  })
})

describe("Table.makeRowModel", () => {
  // Counts how often the table reads a value, which it does to filter and to sort.
  const counting = () => {
    const calls = { count: 0 }
    const counted = columns.map((column) => ({
      ...column,
      value: (row: (typeof rows)[number]) => {
        calls.count += 1
        return column.value(row)
      }
    }))
    return { calls, counted }
  }
  const filtered = Table.setFilter({
    state: TableState.initial,
    filter: { _tag: "Text", column: "customer", contains: "ada" }
  })
  const sorted = Table.toggleSort({ state: filtered, column: "amount" })

  test("gives what rowModel gives", () => {
    const rowModel = Table.makeRowModel<(typeof rows)[number]>()
    expect(rowModel({ rows, columns, state: sorted })).toEqual(Table.rowModel({ rows, columns, state: sorted }))
    expect(rowModel({ rows, columns, state: TableState.initial }))
      .toEqual(Table.rowModel({ rows, columns, state: TableState.initial }))
  })

  test("doesn't filter or sort again for another page or another selection", () => {
    const { calls, counted } = counting()
    const rowModel = Table.makeRowModel<(typeof rows)[number]>()
    const first = rowModel({ rows, columns: counted, state: sorted })
    const read = calls.count
    expect(read).toBeGreaterThan(0)

    const paged = { ...sorted, pagination: { pageIndex: 0, pageSize: 1 }, selection: ["1"] }
    const second = rowModel({ rows, columns: counted, state: paged })
    expect(calls.count).toBe(read)
    expect(second.matching).toBe(first.matching)
    expect(second.visible).toHaveLength(Math.min(1, first.matching.length))
  })

  test("filters again when the filters, the search or the rows change", () => {
    const { calls, counted } = counting()
    const rowModel = Table.makeRowModel<(typeof rows)[number]>()
    rowModel({ rows, columns: counted, state: sorted })
    const changes = [
      { rows, state: Table.setSearch({ state: sorted, search: "a" }) },
      { rows, state: Table.clearFilter({ state: sorted, column: "customer" }) },
      { rows: [...rows], state: sorted }
    ]
    changes.forEach((change) => {
      rowModel({ rows, columns: counted, state: sorted })
      const before = calls.count
      rowModel({ ...change, columns: counted })
      expect(calls.count).toBeGreaterThan(before)
    })
  })

  test("sorts again, without filtering again, when only the sorting changes", () => {
    const { calls, counted } = counting()
    const rowModel = Table.makeRowModel<(typeof rows)[number]>()
    const first = rowModel({ rows, columns: counted, state: filtered })
    const before = calls.count
    const second = rowModel({ rows, columns: counted, state: sorted })
    expect(second.matching).not.toBe(first.matching)
    expect(second.matching).toHaveLength(15)
    // Sorting reads the 15 rows that matched. Filtering again would read all 30 first.
    const sorting = calls.count - before
    expect(sorting).toBeGreaterThan(0)
    const { calls: fresh, counted: again } = counting()
    Table.rowModel({ rows, columns: again, state: sorted })
    expect(fresh.count).toBe(30 + sorting)
  })

  test("two tables don't share what they remember", () => {
    const one = Table.makeRowModel<(typeof rows)[number]>()
    const two = Table.makeRowModel<(typeof rows)[number]>()
    const a = one({ rows, columns, state: sorted })
    const b = two({ rows: rows.slice(0, 1), columns, state: sorted })
    expect(b.total).toBe(1)
    expect(one({ rows, columns, state: sorted }).matching).toBe(a.matching)
  })
})
