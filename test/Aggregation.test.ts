import { Schema } from "effect"
import { describe, expect, test } from "vitest"
import { Aggregation, Column } from "../src/index.ts"

const Invoice = Schema.Struct({
  customer: Schema.NullOr(Schema.String),
  amount: Schema.NullOr(Schema.Number),
  issuedAt: Schema.Date
})
type Invoice = typeof Invoice.Type
const columns = Column.fromStruct(Invoice, {
  columns: { customer: { aggregate: "unique" }, issuedAt: { aggregate: "max" } }
})
const column = (id: string) => columns.find((entry) => entry.id === id)!
const rows: ReadonlyArray<Invoice> = [
  { customer: "Ada", amount: 10, issuedAt: new Date(2026, 0, 3) },
  { customer: "Grace", amount: null, issuedAt: new Date(2026, 0, 9) },
  { customer: "Ada", amount: 30, issuedAt: new Date(2026, 0, 1) },
  { customer: null, amount: 20, issuedAt: new Date(2026, 0, 5) }
]
const of = (id: string, how?: Aggregation.Aggregate) => Aggregation.aggregate({ rows, column: column(id), how })

describe("Aggregation.aggregate", () => {
  test("a number column is summed unless told otherwise, leaving out rows with no number", () => {
    expect(column("amount").aggregate).toBe("sum")
    expect(of("amount")).toBe(60)
  })

  test("mean, min and max work from the rows that have a number", () => {
    expect(of("amount", "mean")).toBe(20)
    expect(of("amount", "min")).toBe(10)
    expect(of("amount", "max")).toBe(30)
  })

  test("count and unique work on any column, leaving out rows with no value", () => {
    expect(of("customer", "count")).toBe(3)
    expect(of("customer")).toBe(2)
  })

  test("a date aggregates as its time", () => {
    expect(of("issuedAt")).toBe(new Date(2026, 0, 9).getTime())
  })

  test("a column's own function gets the rows", () => {
    const widest = Column.make<Invoice>({
      id: "widest",
      value: (row) => row.customer,
      aggregate: (among) => among.reduce((longest, row) => Math.max(longest, row.customer?.length ?? 0), 0)
    })
    expect(Aggregation.aggregate({ rows, column: widest })).toBe(5)
  })

  test("is undefined for a column with no aggregate, and for a mean of nothing", () => {
    const plain = Column.make<Invoice>({ id: "plain", kind: "string", value: (row) => row.customer })
    expect(Aggregation.aggregate({ rows, column: plain })).toBeUndefined()
    expect(Aggregation.aggregate({ rows: [], column: column("amount"), how: "mean" })).toBeUndefined()
    expect(Aggregation.aggregate({ rows: [], column: column("amount") })).toBe(0)
  })
})
