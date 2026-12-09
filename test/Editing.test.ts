import { Schema } from "effect"
import { describe, expect, test } from "vitest"
import { Column, Editing } from "../src/index.ts"

const Invoice = Schema.Struct({
  customer: Schema.NonEmptyString,
  amount: Schema.Number.check(Schema.isGreaterThan(0)),
  status: Schema.Literals(["Draft", "Paid"]),
  paid: Schema.Boolean
})
const [customer, amount, status, paid] = Column.fromStruct(Invoice) as [
  Column.Column<typeof Invoice.Type>,
  Column.Column<typeof Invoice.Type>,
  Column.Column<typeof Invoice.Type>,
  Column.Column<typeof Invoice.Type>
]

describe("Column.editable", () => {
  test("columns made from a Schema can be edited, unless their kind is other", () => {
    expect([customer, amount, status, paid].map((column) => column.editable)).toEqual([true, true, true, true])
    const [tags] = Column.fromStruct(Schema.Struct({ tags: Schema.Array(Schema.String) }))
    expect(tags!.editable).toBe(false)
  })

  test("a column made by hand can't, until it says so", () => {
    expect(Column.make({ id: "x", kind: "string", value: () => "" }).editable).toBe(false)
    expect(Column.make({ id: "x", kind: "string", value: () => "", editable: true }).editable).toBe(true)
  })
})

describe("Editing.validate", () => {
  test("a draft the Schema accepts gives the value to keep", () => {
    expect(Editing.validate({ column: customer, draft: "Ada" })).toEqual({ _tag: "Valid", value: "Ada" })
    expect(Editing.validate({ column: status, draft: "Paid" })).toEqual({ _tag: "Valid", value: "Paid" })
  })

  test("a number column reads the draft as a number", () => {
    expect(Editing.validate({ column: amount, draft: " 12.5 " })).toEqual({ _tag: "Valid", value: 12.5 })
    expect(Editing.validate({ column: amount, draft: "" })).toEqual({ _tag: "Invalid", errors: ["Enter a number"] })
    expect(Editing.validate({ column: amount, draft: "ten" })).toEqual({ _tag: "Invalid", errors: ["Enter a number"] })
  })

  test("a draft the Schema refuses gives the Schema's message", () => {
    expect(Editing.validate({ column: amount, draft: "-1" })).toEqual({
      _tag: "Invalid",
      errors: ["Expected a value greater than 0"]
    })
    expect(Editing.validate({ column: customer, draft: "" })._tag).toBe("Invalid")
    expect(Editing.validate({ column: status, draft: "Lost" })._tag).toBe("Invalid")
  })

  test("a column with no Schema accepts any text", () => {
    const free = Column.make({ id: "note", kind: "string", value: () => "", editable: true })
    expect(Editing.validate({ column: free, draft: "" })).toEqual({ _tag: "Valid", value: "" })
  })
})

describe("Editing.check", () => {
  test("checks a whole value against the column's Schema", () => {
    expect(Editing.check({ column: status, value: "Paid" })).toEqual({ _tag: "Valid", value: "Paid" })
    expect(Editing.check({ column: status, value: "Lost" })._tag).toBe("Invalid")
    expect(Editing.check({ column: paid, value: false })).toEqual({ _tag: "Valid", value: false })
    expect(Editing.check({ column: paid, value: "no" })._tag).toBe("Invalid")
  })
})

describe("Editing.of and draftOf", () => {
  test("of gives the editing only for its own cell", () => {
    const editing = { row: "1", column: "amount", draft: "5" }
    expect(Editing.of({ editing, row: "1", column: "amount" })).toBe(editing)
    expect(Editing.of({ editing, row: "2", column: "amount" })).toBeUndefined()
    expect(Editing.of({ editing: undefined, row: "1", column: "amount" })).toBeUndefined()
  })

  test("draftOf is the cell's value as text", () => {
    expect(Editing.draftOf({ column: amount, row: { customer: "Ada", amount: 10, status: "Paid", paid: true } })).toBe("10")
  })
})
