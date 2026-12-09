import { Schema } from "effect"
import { describe, expect, test } from "vitest"
import { Column, Faceting } from "../src/index.ts"

const Invoice = Schema.Struct({
  customer: Schema.String,
  status: Schema.Literals(["Draft", "Sent", "Paid"]),
  amount: Schema.Number,
  issuedAt: Schema.Date,
  note: Schema.NullOr(Schema.String)
})
type Invoice = typeof Invoice.Type
const columns = Column.fromStruct(Invoice)
const column = (id: string) => columns.find((entry) => entry.id === id)!
const row = (customer: string, status: Invoice["status"], amount: number, day: number, note: string | null = null): Invoice =>
  ({ customer, status, amount, issuedAt: new Date(2026, 0, day), note })
const rows = [row("Ada", "Draft", 10, 3), row("Ada", "Paid", 40, 1, "late"), row("Grace", "Paid", 25, 9), row("Linus", "Draft", 5, 5)]

describe("Faceting.counts", () => {
  test("lists every option of an enum column in its order, with 0 for one no row holds", () => {
    expect(Faceting.counts({ rows, column: column("status") })).toEqual([
      { value: "Draft", count: 2 },
      { value: "Sent", count: 0 },
      { value: "Paid", count: 2 }
    ])
  })

  test("lists the values of another column, the most common first", () => {
    expect(Faceting.counts({ rows, column: column("customer") })).toEqual([
      { value: "Ada", count: 2 },
      { value: "Grace", count: 1 },
      { value: "Linus", count: 1 }
    ])
  })

  test("doesn't count rows with no value", () => {
    expect(Faceting.counts({ rows, column: column("note") })).toEqual([{ value: "late", count: 1 }])
  })
})

describe("Faceting.range", () => {
  test("gives the smallest and largest number", () => {
    expect(Faceting.range({ rows, column: column("amount") })).toEqual({ min: 5, max: 40 })
  })

  test("gives a date column's range as times", () => {
    expect(Faceting.range({ rows, column: column("issuedAt") })).toEqual({
      min: new Date(2026, 0, 1).getTime(),
      max: new Date(2026, 0, 9).getTime()
    })
  })

  test("is undefined for a text column and for no rows", () => {
    expect(Faceting.range({ rows, column: column("customer") })).toBeUndefined()
    expect(Faceting.range({ rows: [], column: column("amount") })).toBeUndefined()
  })
})

describe("Faceting.rowsFor", () => {
  const filters = [
    { _tag: "OneOf" as const, column: "status", values: ["Paid"] },
    { _tag: "NumberRange" as const, column: "amount", min: 20 }
  ]

  test("applies every filter but the column's own", () => {
    const among = Faceting.rowsFor({ rows, columns, filters, search: "", column: "status" })
    // Amount of 20 or more, whatever the status.
    expect(among.map((entry) => entry.amount)).toEqual([40, 25])
    expect(Faceting.rowsFor({ rows, columns, filters, search: "", column: "amount" })).toHaveLength(2)
    expect(Faceting.rowsFor({ rows, columns, filters, search: "", column: "customer" })).toHaveLength(2)
  })

  test("applies the search", () => {
    expect(Faceting.rowsFor({ rows, columns, filters: [], search: "ada", column: "status" })).toHaveLength(2)
  })
})
