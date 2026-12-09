import { Schema } from "effect"
import { describe, expect, test } from "vitest"
import { Column, Visibility } from "../src/index.ts"

const Invoice = Schema.Struct({ id: Schema.String, customer: Schema.String, amount: Schema.Number })
const columns = Column.fromStruct(Invoice, { columns: { id: { hideable: false } } })
const ids = (hidden: ReadonlyArray<string>) => Visibility.visible({ columns, hidden }).map((column) => column.id)

describe("Visibility.visible", () => {
  test("shows every column when none is hidden", () => {
    expect(ids([])).toEqual(["id", "customer", "amount"])
  })

  test("leaves out the hidden ones, keeping the order", () => {
    expect(ids(["customer"])).toEqual(["id", "amount"])
  })

  test("always shows a column that isn't hideable", () => {
    expect(ids(["id", "amount"])).toEqual(["id", "customer"])
  })

  test("ignores an id that isn't a column", () => {
    expect(ids(["nope"])).toEqual(["id", "customer", "amount"])
  })
})

describe("Visibility.set and toggle", () => {
  test("set hides a column once and shows it again", () => {
    expect(Visibility.set({ hidden: [], column: "amount", visible: false })).toEqual(["amount"])
    expect(Visibility.set({ hidden: ["amount"], column: "amount", visible: false })).toEqual(["amount"])
    expect(Visibility.set({ hidden: ["amount", "customer"], column: "amount", visible: true })).toEqual(["customer"])
  })

  test("toggle switches a column", () => {
    expect(Visibility.toggle({ hidden: [], column: "amount" })).toEqual(["amount"])
    expect(Visibility.toggle({ hidden: ["amount"], column: "amount" })).toEqual([])
  })
})

test("a column is hideable unless it says otherwise", () => {
  expect(columns.map((column) => column.hideable)).toEqual([false, true, true])
})
