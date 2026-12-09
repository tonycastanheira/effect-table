import { describe, expect, test } from "vitest"
import { Column, Pinning } from "../src/index.ts"

type Row = Record<string, string>
const column = (id: string, options: Column.ColumnOptions<Row> = {}) =>
  Column.make<Row>({ id, kind: "string", value: (row) => row[id], size: 100, ...options })
const columns = [column("a"), column("b", { size: 60 }), column("c"), column("d"), column("fixed", { pinnable: false })]
const none: Pinning.Pinned = { left: [], right: [] }
const ids = (pinned: Pinning.Pinned) => Pinning.arrange({ columns, pinned }).map((entry) => entry.id)

describe("Pinning.pin", () => {
  test("pins a column to a side, moves it to the other, and lets it go", () => {
    const left = Pinning.pin({ pinned: none, column: "b", side: "left" })
    expect(left).toEqual({ left: ["b"], right: [] })
    const right = Pinning.pin({ pinned: left, column: "b", side: "right" })
    expect(right).toEqual({ left: [], right: ["b"] })
    expect(Pinning.pin({ pinned: right, column: "b" })).toEqual(none)
  })

  test("pinning a column twice lists it once", () => {
    const once = Pinning.pin({ pinned: none, column: "b", side: "left" })
    expect(Pinning.pin({ pinned: once, column: "b", side: "left" })).toEqual(once)
  })
})

describe("Pinning.arrange", () => {
  test("draws left-pinned columns first and right-pinned ones last, each in the table's order", () => {
    expect(ids(none)).toEqual(["a", "b", "c", "d", "fixed"])
    expect(ids({ left: ["c", "b"], right: ["a"] })).toEqual(["b", "c", "d", "fixed", "a"])
  })

  test("a column that isn't pinnable stays where it is", () => {
    expect(ids({ left: ["fixed"], right: [] })).toEqual(["a", "b", "c", "d", "fixed"])
    expect(Pinning.sideOf({ pinned: { left: ["fixed"], right: [] }, column: columns[4]! })).toBeUndefined()
  })
})

describe("Pinning.placeOf", () => {
  const pinned: Pinning.Pinned = { left: ["a", "b"], right: ["c", "d"] }
  const drawn = Pinning.arrange({ columns, pinned })
  const place = (id: string, sizes: Record<string, number> = {}) =>
    Pinning.placeOf({ columns: drawn, pinned, sizes, column: id })

  test("a left-pinned column sits after the pinned ones before it", () => {
    expect(place("a")).toEqual({ side: "left", offset: 0, edge: false })
    expect(place("b")).toEqual({ side: "left", offset: 100, edge: true })
  })

  test("a right-pinned column sits before the pinned ones after it", () => {
    expect(place("c")).toEqual({ side: "right", offset: 100, edge: true })
    expect(place("d")).toEqual({ side: "right", offset: 0, edge: false })
  })

  test("the offset follows a resized column", () => {
    expect(place("b", { a: 180 })?.offset).toBe(180)
  })

  test("a column that isn't pinned, or isn't drawn, has no place", () => {
    expect(place("fixed")).toBeUndefined()
    expect(place("gone")).toBeUndefined()
  })
})
