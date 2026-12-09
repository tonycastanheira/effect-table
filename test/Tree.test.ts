import { describe, expect, test } from "vitest"
import { Tree } from "../src/index.ts"

interface Node {
  readonly id: string
  readonly below?: ReadonlyArray<Node>
}
const rows: ReadonlyArray<Node> = [
  { id: "a", below: [{ id: "a2", below: [{ id: "a2x" }] }, { id: "a1" }] },
  { id: "b" },
  { id: "c", below: [] }
]
const lines = (expanded: ReadonlyArray<string>, order?: (rows: ReadonlyArray<Node>) => ReadonlyArray<Node>) =>
  Tree.flatten({ rows, subRows: (row) => row.below, rowId: (row) => row.id, expanded, ...(order ? { order } : {}) })
    .map((entry) => `${entry.depth}${entry.row.id}${entry.hasSubRows ? (entry.open ? "-" : "+") : ""}`)

describe("Tree.flatten", () => {
  test("shows the top rows while every row is closed, and says which can open", () => {
    expect(lines([])).toEqual(["0a+", "0b", "0c"])
  })

  test("an open row is followed by its sub-rows, one level deeper", () => {
    expect(lines(["a"])).toEqual(["0a-", "1a2+", "1a1", "0b", "0c"])
    expect(lines(["a", "a2"])).toEqual(["0a-", "1a2-", "2a2x", "1a1", "0b", "0c"])
  })

  test("a row open inside a closed one stays hidden, and a row with no sub-rows can't be open", () => {
    expect(lines(["a2", "b", "c"])).toEqual(["0a+", "0b", "0c"])
  })

  test("order puts each row's sub-rows in order", () => {
    const byId = (below: ReadonlyArray<Node>) => [...below].sort((x, y) => x.id.localeCompare(y.id))
    expect(lines(["a"], byId)).toEqual(["0a-", "1a1", "1a2+", "0b", "0c"])
  })

  test("each line says its place among its siblings", () => {
    const places = (options: { offset?: number; total?: number } = {}) =>
      Tree.flatten({ rows, subRows: (row) => row.below, rowId: (row) => row.id, expanded: ["a", "a2"], ...options })
        .map((entry) => `${entry.row.id} ${entry.position}/${entry.size}`)
    expect(places()).toEqual(["a 1/3", "a2 1/2", "a2x 1/1", "a1 2/2", "b 2/3", "c 3/3"])
    // The second page of a list of 13: the top rows count on, the sub-rows start again.
    expect(places({ offset: 10, total: 13 })).toEqual(["a 11/13", "a2 1/2", "a2x 1/1", "a1 2/2", "b 12/13", "c 13/13"])
  })
})
