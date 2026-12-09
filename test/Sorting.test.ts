import { Schema } from "effect"
import { describe, expect, test } from "vitest"
import { Column, Sorting } from "../src/index.ts"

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

const rows: ReadonlyArray<Invoice> = [
  { id: "1", customer: "Grace", amount: 300, paid: true, status: "Paid", issuedAt: new Date("2026-03-01"), tags: [] },
  { id: "2", customer: "ada", amount: null, paid: false, status: "Draft", issuedAt: new Date("2026-01-01"), tags: [] },
  { id: "3", customer: "Linus", amount: 20, paid: true, status: "Sent", issuedAt: new Date("2026-02-01"), tags: [] },
  { id: "4", customer: "Ada", amount: 300, paid: false, status: "Sent", issuedAt: new Date("2026-04-01"), tags: [] }
]

const columns = Column.fromStruct(Invoice)

const ids = (sorting: ReadonlyArray<{ column: string; direction: "asc" | "desc" }>) =>
  Sorting.sort({ rows, columns, sorting }).map((row) => row.id)

describe("Sorting.sort", () => {
  test("with no sorting, returns the rows as they came", () => {
    expect(Sorting.sort({ rows, columns, sorting: [] })).toBe(rows)
  })

  test("does not change the rows it was given", () => {
    const before = rows.map((row) => row.id)
    ids([{ column: "amount", direction: "desc" }])
    expect(rows.map((row) => row.id)).toEqual(before)
  })

  test("sorts numbers numerically, both ways", () => {
    expect(ids([{ column: "amount", direction: "asc" }])).toEqual(["3", "1", "4", "2"])
    expect(ids([{ column: "amount", direction: "desc" }])).toEqual(["1", "4", "3", "2"])
  })

  test("puts a row with no value last in both directions", () => {
    expect(ids([{ column: "amount", direction: "asc" }]).at(-1)).toBe("2")
    expect(ids([{ column: "amount", direction: "desc" }]).at(-1)).toBe("2")
  })

  test("sorts strings alphabetically, not by character code", () => {
    // By character code, "Grace" and "Linus" would come before "ada".
    expect(ids([{ column: "customer", direction: "asc" }])).toEqual(["2", "4", "1", "3"])
  })

  test("sorts false before true", () => {
    expect(ids([{ column: "paid", direction: "asc" }])).toEqual(["2", "4", "1", "3"])
  })

  test("sorts dates earliest first", () => {
    expect(ids([{ column: "issuedAt", direction: "asc" }])).toEqual(["2", "3", "1", "4"])
  })

  test("sorts an enum by the order of its options, not alphabetically", () => {
    // Alphabetically, "Paid" would come before "Sent".
    expect(ids([{ column: "status", direction: "asc" }])).toEqual(["2", "3", "4", "1"])
  })

  test("leaves rows in order for a column of kind `other`", () => {
    expect(ids([{ column: "tags", direction: "desc" }])).toEqual(["1", "2", "3", "4"])
  })

  test("keeps rows that compare equal in the order they came", () => {
    // Rows 1 and 4 both have amount 300.
    expect(ids([{ column: "amount", direction: "desc" }]).slice(0, 2)).toEqual(["1", "4"])
  })

  test("uses a second sort only for rows the first left equal", () => {
    expect(ids([
      { column: "paid", direction: "desc" },
      { column: "amount", direction: "asc" }
    ])).toEqual(["3", "1", "4", "2"])
  })

  test("skips a sort that names an unknown column", () => {
    expect(ids([
      { column: "nope", direction: "asc" },
      { column: "amount", direction: "asc" }
    ])).toEqual(["3", "1", "4", "2"])
  })
})

describe("a column's own options", () => {
  const byLength = Column.fromStruct(Invoice, {
    columns: {
      // Shortest name first, whatever the letters.
      customer: { compare: (a, b) => a.customer.length - b.customer.length },
      amount: { sortable: false }
    }
  })
  const idsWith = (sorting: ReadonlyArray<{ column: string; direction: "asc" | "desc" }>) =>
    Sorting.sort({ rows, columns: byLength, sorting }).map((row) => row.id)

  test("a column's `compare` replaces the order of its kind", () => {
    // Lengths: Grace 5, ada 3, Linus 5, Ada 3.
    expect(idsWith([{ column: "customer", direction: "asc" }])).toEqual(["2", "4", "1", "3"])
  })

  test("descending reverses a column's `compare`, keeping ties in order", () => {
    expect(idsWith([{ column: "customer", direction: "desc" }])).toEqual(["1", "3", "2", "4"])
  })

  test("a sort on a column that isn't sortable is skipped", () => {
    expect(idsWith([{ column: "amount", direction: "asc" }])).toEqual(["1", "2", "3", "4"])
  })
})

describe("Sorting.toggle", () => {
  test("steps a column through ascending, descending and unsorted", () => {
    const first = Sorting.toggle({ sorting: [], column: "amount" })
    const second = Sorting.toggle({ sorting: first, column: "amount" })
    const third = Sorting.toggle({ sorting: second, column: "amount" })
    expect(first).toEqual([{ column: "amount", direction: "asc" }])
    expect(second).toEqual([{ column: "amount", direction: "desc" }])
    expect(third).toEqual([])
  })

  test("replaces the other sorted columns by default", () => {
    expect(Sorting.toggle({ sorting: [{ column: "customer", direction: "desc" }], column: "amount" }))
      .toEqual([{ column: "amount", direction: "asc" }])
  })

  test("with `multi`, adds a new column last and keeps the others", () => {
    expect(Sorting.toggle({ sorting: [{ column: "customer", direction: "desc" }], column: "amount", multi: true }))
      .toEqual([
        { column: "customer", direction: "desc" },
        { column: "amount", direction: "asc" }
      ])
  })

  test("with `multi`, changes a sorted column in place and removes it on the third press", () => {
    const sorting = [
      { column: "customer", direction: "asc" },
      { column: "amount", direction: "asc" }
    ] as const
    const flipped = Sorting.toggle({ sorting, column: "customer", multi: true })
    expect(flipped).toEqual([
      { column: "customer", direction: "desc" },
      { column: "amount", direction: "asc" }
    ])
    expect(Sorting.toggle({ sorting: flipped, column: "customer", multi: true }))
      .toEqual([{ column: "amount", direction: "asc" }])
  })
})

describe("Sorting.directionOf", () => {
  test("reports a column's direction, or undefined when it isn't sorted", () => {
    const sorting = [{ column: "amount", direction: "desc" }] as const
    expect(Sorting.directionOf({ sorting, column: "amount" })).toBe("desc")
    expect(Sorting.directionOf({ sorting, column: "customer" })).toBe(undefined)
  })
})
