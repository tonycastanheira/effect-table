import { Schema } from "effect"
import { describe, expect, test } from "vitest"
import { Column, Ordering } from "../src/index.ts"

const Invoice = Schema.Struct({ id: Schema.String, customer: Schema.String, amount: Schema.Number, status: Schema.String })
const columns = Column.fromStruct(Invoice)
const ids = (order: ReadonlyArray<string>) => Ordering.ordered({ columns, order }).map((column) => column.id)

describe("Ordering.ordered", () => {
  test("keeps the order of the definition when nothing was moved", () => {
    expect(ids([])).toEqual(["id", "customer", "amount", "status"])
  })

  test("follows the state's order", () => {
    expect(ids(["status", "id", "amount", "customer"])).toEqual(["status", "id", "amount", "customer"])
  })

  test("puts a column the state doesn't list after the ones it does", () => {
    expect(ids(["amount", "id"])).toEqual(["amount", "id", "customer", "status"])
  })

  test("skips an id that isn't a column", () => {
    expect(ids(["gone", "amount"])).toEqual(["amount", "id", "customer", "status"])
  })
})

describe("Ordering.move", () => {
  const all = ["a", "b", "c", "d"]

  test("moves a column forwards to the place another had", () => {
    expect(Ordering.move({ ids: all, column: "a", to: "c" })).toEqual(["b", "c", "a", "d"])
  })

  test("moves a column backwards to the place another had", () => {
    expect(Ordering.move({ ids: all, column: "d", to: "b" })).toEqual(["a", "d", "b", "c"])
  })

  test("moves to either end", () => {
    expect(Ordering.move({ ids: all, column: "b", to: "d" })).toEqual(["a", "c", "d", "b"])
    expect(Ordering.move({ ids: all, column: "c", to: "a" })).toEqual(["c", "a", "b", "d"])
  })

  test("changes nothing for a move onto itself or an id that isn't there", () => {
    expect(Ordering.move({ ids: all, column: "b", to: "b" })).toEqual(all)
    expect(Ordering.move({ ids: all, column: "x", to: "b" })).toBe(all)
    expect(Ordering.move({ ids: all, column: "b", to: "x" })).toBe(all)
  })
})
