import { Schema } from "effect"
import { describe, expect, test } from "vitest"
import { Column } from "../src/index.ts"

const Invoice = Schema.Struct({
  id: Schema.String,
  customerName: Schema.String,
  amount: Schema.Number,
  paid: Schema.Boolean,
  status: Schema.Literals(["Paid", "Pending", "Failed"]),
  issuedAt: Schema.Date,
  note: Schema.optional(Schema.String),
  discount: Schema.NullOr(Schema.Number),
  tags: Schema.Array(Schema.String)
})

const invoice: typeof Invoice.Type = {
  id: "INV-1",
  customerName: "Ada Lovelace",
  amount: 120,
  paid: true,
  status: "Paid",
  issuedAt: new Date("2026-12-01"),
  discount: null,
  tags: ["vip"]
}

describe("Column.fromStruct", () => {
  const columns = Column.fromStruct(Invoice)
  const byId = (id: string) => columns.find((column) => column.id === id)!

  test("makes one column per field, in the Schema's order", () => {
    expect(columns.map((column) => column.id)).toEqual([
      "id",
      "customerName",
      "amount",
      "paid",
      "status",
      "issuedAt",
      "note",
      "discount",
      "tags"
    ])
  })

  test("reads each column's kind from the field's type", () => {
    expect(Object.fromEntries(columns.map((column) => [column.id, column.kind]))).toEqual({
      id: "string",
      customerName: "string",
      amount: "number",
      paid: "boolean",
      status: "enum",
      issuedAt: "date",
      note: "string",
      discount: "number",
      tags: "other"
    })
  })

  test("lists an enum column's values, and nothing for other kinds", () => {
    expect(byId("status").options).toEqual(["Paid", "Pending", "Failed"])
    expect(byId("amount").options).toEqual([])
  })

  test("writes a readable header from the field's key", () => {
    expect(byId("customerName").header).toBe("Customer name")
    expect(byId("issuedAt").header).toBe("Issued at")
    expect(byId("id").header).toBe("Id")
  })

  test("reads the column's value from a row", () => {
    expect(byId("customerName").value(invoice)).toBe("Ada Lovelace")
    expect(byId("discount").value(invoice)).toBe(null)
    expect(byId("note").value(invoice)).toBe(undefined)
  })

  test("`only` picks the fields and their order, and `columns` replaces header text", () => {
    const picked = Column.fromStruct(Invoice, {
      only: ["amount", "customerName"],
      columns: { amount: { header: "Total" } }
    })
    expect(picked.map((column) => [column.id, column.header])).toEqual([
      ["amount", "Total"],
      ["customerName", "Customer name"]
    ])
  })
})

describe("Column.make", () => {
  test("defines a column worked out from the row", () => {
    const column = Column.make<typeof Invoice.Type>({
      id: "amountDue",
      kind: "number",
      value: (row) => row.amount - (row.discount ?? 0)
    })
    expect(column.header).toBe("Amount due")
    expect(column.value(invoice)).toBe(120)
  })

  test("defaults to the `other` kind with no options", () => {
    const column = Column.make<typeof Invoice.Type>({ id: "tagCount", value: (row) => row.tags.length })
    expect(column.kind).toBe("other")
    expect(column.options).toEqual([])
  })
})

describe("sortable and filterable", () => {
  const columns = Column.fromStruct(Invoice, {
    columns: {
      note: { sortable: false, filterable: false },
      tags: {
        compare: (a, b) => a.tags.length - b.tags.length,
        test: ({ row, filter }) => filter._tag !== "Text" || row.tags.includes(filter.contains)
      }
    }
  })
  const byId = (id: string) => columns.find((column) => column.id === id)!

  test("are on for every kind but `other`", () => {
    expect([byId("amount").sortable, byId("amount").filterable]).toEqual([true, true])
    expect([byId("status").sortable, byId("status").filterable]).toEqual([true, true])
    const plain = Column.fromStruct(Invoice)
    const tags = plain.find((column) => column.id === "tags")!
    expect([tags.sortable, tags.filterable]).toEqual([false, false])
  })

  test("can be turned off for a column", () => {
    expect([byId("note").sortable, byId("note").filterable]).toEqual([false, false])
  })

  test("are on for an `other` column that brings its own compare and test", () => {
    expect([byId("tags").sortable, byId("tags").filterable]).toEqual([true, true])
  })

  test("a made column follows the same defaults", () => {
    const column = Column.make<typeof Invoice.Type>({ id: "tagCount", value: (row) => row.tags.length })
    expect([column.sortable, column.filterable]).toEqual([false, false])
    const numeric = Column.make<typeof Invoice.Type>({ id: "tagCount", kind: "number", value: (row) => row.tags.length })
    expect([numeric.sortable, numeric.filterable]).toEqual([true, true])
  })
})
