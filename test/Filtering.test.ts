import { Schema } from "effect"
import { describe, expect, test } from "vitest"
import { Column, Filtering, type TableState } from "../src/index.ts"

const Invoice = Schema.Struct({
  id: Schema.String,
  customer: Schema.String,
  amount: Schema.NullOr(Schema.Number),
  paid: Schema.Boolean,
  status: Schema.Literals(["Draft", "Sent", "Paid"]),
  issuedAt: Schema.Date,
  tags: Schema.Array(Schema.String)
})

type Invoice = typeof Invoice.Type
type Filter = TableState.Filter

const day = (iso: string) => new Date(iso).getTime()

const rows: ReadonlyArray<Invoice> = [
  { id: "1", customer: "Grace Hopper", amount: 300, paid: true, status: "Paid", issuedAt: new Date("2026-03-01"), tags: [] },
  { id: "2", customer: "Ada Lovelace", amount: null, paid: false, status: "Draft", issuedAt: new Date("2026-01-01"), tags: [] },
  { id: "3", customer: "Linus Torvalds", amount: 20, paid: true, status: "Sent", issuedAt: new Date("2026-02-01"), tags: [] },
  { id: "4", customer: "Adam Smith", amount: 150, paid: false, status: "Sent", issuedAt: new Date("2026-04-01"), tags: [] }
]

const columns = Column.fromStruct(Invoice)

const ids = (filters: ReadonlyArray<Filter>, search?: string) =>
  Filtering.filter({ rows, columns, filters, ...(search === undefined ? {} : { search }) }).map((row) => row.id)

describe("Filtering.filter", () => {
  test("with no filters and no search, returns the rows as they came", () => {
    expect(Filtering.filter({ rows, columns, filters: [] })).toBe(rows)
    expect(Filtering.filter({ rows, columns, filters: [], search: "" })).toBe(rows)
  })

  test("Text keeps rows whose text contains it, ignoring case", () => {
    expect(ids([{ _tag: "Text", column: "customer", contains: "ADA" }])).toEqual(["2", "4"])
  })

  test("Text also works on an enum column", () => {
    expect(ids([{ _tag: "Text", column: "status", contains: "sen" }])).toEqual(["3", "4"])
  })

  test("NumberRange includes both bounds, and either can be left open", () => {
    expect(ids([{ _tag: "NumberRange", column: "amount", min: 20, max: 150 }])).toEqual(["3", "4"])
    expect(ids([{ _tag: "NumberRange", column: "amount", min: 150 }])).toEqual(["1", "4"])
    expect(ids([{ _tag: "NumberRange", column: "amount", max: 20 }])).toEqual(["3"])
  })

  test("DateRange includes both bounds, and either can be left open", () => {
    expect(ids([{ _tag: "DateRange", column: "issuedAt", from: day("2026-02-01"), to: day("2026-03-01") }]))
      .toEqual(["1", "3"])
    expect(ids([{ _tag: "DateRange", column: "issuedAt", from: day("2026-03-15") }])).toEqual(["4"])
  })

  test("OneOf keeps rows whose value is in the list", () => {
    expect(ids([{ _tag: "OneOf", column: "status", values: ["Draft", "Paid"] }])).toEqual(["1", "2"])
  })

  test("Boolean keeps rows with that value", () => {
    expect(ids([{ _tag: "Boolean", column: "paid", value: false }])).toEqual(["2", "4"])
  })

  test("a row with no value is left out by an active filter on that column", () => {
    // Row 2 has no amount.
    expect(ids([{ _tag: "NumberRange", column: "amount", min: 0 }])).toEqual(["1", "3", "4"])
  })

  test("a filter that asks for nothing keeps every row, including ones with no value", () => {
    expect(ids([{ _tag: "Text", column: "customer", contains: "" }])).toEqual(["1", "2", "3", "4"])
    expect(ids([{ _tag: "NumberRange", column: "amount" }])).toEqual(["1", "2", "3", "4"])
    expect(ids([{ _tag: "OneOf", column: "status", values: [] }])).toEqual(["1", "2", "3", "4"])
  })

  test("a row must pass every filter", () => {
    expect(ids([
      { _tag: "Text", column: "customer", contains: "ada" },
      { _tag: "Boolean", column: "paid", value: false },
      { _tag: "OneOf", column: "status", values: ["Sent"] }
    ])).toEqual(["4"])
  })

  test("skips a filter on an unknown column, or one that doesn't suit the column's kind", () => {
    expect(ids([{ _tag: "Text", column: "nope", contains: "x" }])).toEqual(["1", "2", "3", "4"])
    expect(ids([{ _tag: "Text", column: "amount", contains: "3" }])).toEqual(["1", "2", "3", "4"])
    expect(ids([{ _tag: "NumberRange", column: "customer", min: 1 }])).toEqual(["1", "2", "3", "4"])
  })

  test("search looks in every string and enum column, ignoring case", () => {
    expect(ids([], "linus")).toEqual(["3"])
    // "Sent" is a status, not part of any customer's name.
    expect(ids([], "SENT")).toEqual(["3", "4"])
  })

  test("search and filters apply together", () => {
    expect(ids([{ _tag: "Boolean", column: "paid", value: true }], "sent")).toEqual(["3"])
  })

  test("does not change the rows it was given", () => {
    const before = [...rows]
    ids([{ _tag: "Boolean", column: "paid", value: true }])
    expect(rows).toEqual(before)
  })
})

describe("a column's own options", () => {
  const tagged: ReadonlyArray<Invoice> = rows.map((row, index) => ({ ...row, tags: index % 2 === 0 ? ["vip"] : [] }))
  const own = Column.fromStruct(Invoice, {
    columns: {
      // An array has no kind of its own, so the column says how to filter it.
      tags: { test: ({ row, filter }) => filter._tag !== "Text" || row.tags.includes(filter.contains) },
      customer: { filterable: false }
    }
  })
  const idsWith = (filters: ReadonlyArray<Filter>) =>
    Filtering.filter({ rows: tagged, columns: own, filters }).map((row) => row.id)

  test("a column's `test` decides which rows pass its filter", () => {
    expect(idsWith([{ _tag: "Text", column: "tags", contains: "vip" }])).toEqual(["1", "3"])
  })

  test("a column's `test` also gets a filter that asks for nothing", () => {
    // No invoice has an empty-string tag, so the column's own test keeps none.
    expect(idsWith([{ _tag: "Text", column: "tags", contains: "" }])).toEqual([])
  })

  test("a filter on a column that isn't filterable is skipped", () => {
    expect(idsWith([{ _tag: "Text", column: "customer", contains: "ada" }])).toEqual(["1", "2", "3", "4"])
  })
})

describe("Filtering.set, clear and of", () => {
  const text: Filter = { _tag: "Text", column: "customer", contains: "ada" }
  const paid: Filter = { _tag: "Boolean", column: "paid", value: true }

  test("set adds a filter for a column that has none", () => {
    expect(Filtering.set({ filters: [text], filter: paid })).toEqual([text, paid])
  })

  test("set replaces the filter already on the column, in place", () => {
    const replaced: Filter = { _tag: "Text", column: "customer", contains: "grace" }
    expect(Filtering.set({ filters: [text, paid], filter: replaced })).toEqual([replaced, paid])
  })

  test("clear removes the column's filter and leaves the others", () => {
    expect(Filtering.clear({ filters: [text, paid], column: "customer" })).toEqual([paid])
  })

  test("of finds the filter on a column, or undefined", () => {
    expect(Filtering.of({ filters: [text, paid], column: "paid" })).toEqual(paid)
    expect(Filtering.of({ filters: [text], column: "paid" })).toBe(undefined)
  })
})
