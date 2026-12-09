import { describe, expect, test } from "vitest"
import { Column, Sizing } from "../src/index.ts"

const name = Column.make<{ name: string }>({ id: "name", kind: "string", value: (row) => row.name })
const narrow = Column.make<{ name: string }>({
  id: "code",
  kind: "string",
  value: (row) => row.name,
  size: 80,
  minSize: 60,
  maxSize: 120
})

describe("Column sizes", () => {
  test("a column is 150 wide, between 48 and 800, and resizable unless told otherwise", () => {
    expect([name.size, name.minSize, name.maxSize, name.resizable]).toEqual([150, 48, 800, true])
    expect([narrow.size, narrow.minSize, narrow.maxSize]).toEqual([80, 60, 120])
  })
})

describe("Sizing", () => {
  test("a column has its own size until the state gives it one", () => {
    expect(Sizing.sizeOf({ sizes: {}, column: narrow })).toBe(80)
    expect(Sizing.sizeOf({ sizes: { code: 100 }, column: narrow })).toBe(100)
  })

  test("a size stays within the column's limits, as a whole number", () => {
    expect(Sizing.set({ sizes: {}, column: narrow, size: 10 })).toEqual({ code: 60 })
    expect(Sizing.set({ sizes: {}, column: narrow, size: 999 })).toEqual({ code: 120 })
    expect(Sizing.set({ sizes: {}, column: narrow, size: 90.6 })).toEqual({ code: 91 })
    // A saved size from before the limits changed is held to them too.
    expect(Sizing.sizeOf({ sizes: { code: 500 }, column: narrow })).toBe(120)
  })

  test("setting one column's size keeps the others", () => {
    expect(Sizing.set({ sizes: { name: 200 }, column: narrow, size: 70 })).toEqual({ name: 200, code: 70 })
  })

  test("reset gives a column its own size back", () => {
    expect(Sizing.reset({ sizes: { name: 200, code: 70 }, column: "code" })).toEqual({ name: 200 })
  })

  test("total adds the columns' sizes up", () => {
    expect(Sizing.total({ sizes: { name: 200 }, columns: [name, narrow] })).toBe(280)
  })
})
