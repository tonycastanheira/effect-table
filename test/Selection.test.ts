import { describe, expect, test } from "vitest"
import { Selection } from "../src/index.ts"

describe("Selection.toggle and isSelected", () => {
  test("adds a row that wasn't selected, last", () => {
    expect(Selection.toggle({ selection: ["a"], id: "b" })).toEqual(["a", "b"])
  })

  test("removes a row that was selected", () => {
    expect(Selection.toggle({ selection: ["a", "b"], id: "a" })).toEqual(["b"])
  })

  test("isSelected reports whether a row is in the selection", () => {
    expect(Selection.isSelected({ selection: ["a"], id: "a" })).toBe(true)
    expect(Selection.isSelected({ selection: ["a"], id: "b" })).toBe(false)
  })
})

describe("Selection.stateOf", () => {
  const ids = ["a", "b", "c"]

  test("is all, some or none of the rows in view", () => {
    expect(Selection.stateOf({ selection: ["a", "b", "c"], ids })).toBe("all")
    expect(Selection.stateOf({ selection: ["b"], ids })).toBe("some")
    expect(Selection.stateOf({ selection: [], ids })).toBe("none")
  })

  test("ignores selected rows that aren't in view", () => {
    expect(Selection.stateOf({ selection: ["x", "y"], ids })).toBe("none")
    expect(Selection.stateOf({ selection: ["a", "b", "c", "x"], ids })).toBe("all")
  })

  test("is none when no rows are in view", () => {
    expect(Selection.stateOf({ selection: ["a"], ids: [] })).toBe("none")
  })
})

describe("Selection.toggleAll", () => {
  const ids = ["a", "b", "c"]

  test("selects the rows in view that are missing", () => {
    expect(Selection.toggleAll({ selection: ["b"], ids })).toEqual(["b", "a", "c"])
  })

  test("clears the rows in view when all of them are selected", () => {
    expect(Selection.toggleAll({ selection: ["a", "b", "c"], ids })).toEqual([])
  })

  test("leaves selected rows on other pages alone, both ways", () => {
    expect(Selection.toggleAll({ selection: ["x"], ids })).toEqual(["x", "a", "b", "c"])
    expect(Selection.toggleAll({ selection: ["x", "a", "b", "c"], ids })).toEqual(["x"])
  })
})

describe("Selection.range", () => {
  const ids = ["a", "b", "c", "d", "e"]

  test("adds every row from one to the other, downwards or upwards", () => {
    expect(Selection.range({ selection: ["b"], ids, from: "b", to: "d" })).toEqual(["b", "c", "d"])
    expect(Selection.range({ selection: ["d"], ids, from: "d", to: "b" })).toEqual(["d", "b", "c"])
  })

  test("keeps what was selected, in view or not", () => {
    expect(Selection.range({ selection: ["x", "e"], ids, from: "a", to: "b" })).toEqual(["x", "e", "a", "b"])
  })

  test("adds only the clicked row when the start isn't in view", () => {
    expect(Selection.range({ selection: ["x"], ids, from: "x", to: "c" })).toEqual(["x", "c"])
  })
})

describe("Selection.replaceIn", () => {
  const ids = ["a", "b", "c"]

  test("sets the rows in view to the ones reported", () => {
    expect(Selection.replaceIn({ selection: ["a"], ids, selected: ["b", "c"] })).toEqual(["b", "c"])
  })

  test("keeps selected rows that aren't in view, before the ones in view", () => {
    expect(Selection.replaceIn({ selection: ["x", "a", "y"], ids, selected: ["c"] })).toEqual(["x", "y", "c"])
  })

  test("clears the rows in view when none is reported", () => {
    expect(Selection.replaceIn({ selection: ["x", "a", "b"], ids, selected: [] })).toEqual(["x"])
  })

  test("ignores a reported row that isn't in view", () => {
    expect(Selection.replaceIn({ selection: [], ids, selected: ["a", "zzz"] })).toEqual(["a"])
  })
})

describe("Selection.selected", () => {
  const rows = [{ id: "a", n: 1 }, { id: "b", n: 2 }, { id: "c", n: 3 }]
  const rowId = (row: { readonly id: string }) => row.id

  test("returns the selected rows in the order of the rows", () => {
    expect(Selection.selected({ rows, selection: ["c", "a"], rowId })).toEqual([rows[0], rows[2]])
  })

  test("leaves out a selected id that has no row", () => {
    expect(Selection.selected({ rows, selection: ["gone", "b"], rowId })).toEqual([rows[1]])
  })
})
