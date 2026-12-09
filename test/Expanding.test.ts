import { describe, expect, test } from "vitest"
import { Expanding } from "../src/index.ts"

describe("Expanding", () => {
  test("opens and closes a row, keeping the others", () => {
    const open = Expanding.set({ expanded: ["a"], id: "b", open: true })
    expect(open).toEqual(["a", "b"])
    expect(Expanding.isExpanded({ expanded: open, id: "b" })).toBe(true)
    expect(Expanding.set({ expanded: open, id: "a", open: false })).toEqual(["b"])
  })

  test("opening an open row lists it once", () => {
    expect(Expanding.set({ expanded: ["a"], id: "a", open: true })).toEqual(["a"])
  })

  test("toggle switches a row", () => {
    expect(Expanding.toggle({ expanded: [], id: "a" })).toEqual(["a"])
    expect(Expanding.toggle({ expanded: ["a"], id: "a" })).toEqual([])
  })
})
