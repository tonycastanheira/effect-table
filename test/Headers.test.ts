import { describe, expect, test } from "vitest"
import { Column, Headers } from "../src/index.ts"

type Row = Record<string, string>
const column = (id: string, group?: string) =>
  Column.make<Row>({ id, kind: "string", value: (row) => row[id], ...(group === undefined ? {} : { group }) })
const cells = (columns: ReadonlyArray<Column.Column<Row>>) =>
  Headers.groups(columns).map((cell) => `${cell.header ?? "-"}:${cell.columns.map((entry) => entry.id).join("")}:${cell.span}`)

describe("Headers.groups", () => {
  test("is empty when no column has a group", () => {
    expect(Headers.groups([column("a"), column("b")])).toEqual([])
  })

  test("a heading spans the columns of its group that are next to each other", () => {
    expect(cells([column("a", "One"), column("b", "One"), column("c", "Two")])).toEqual(["One:ab:2", "Two:c:1"])
  })

  test("a column with no group gets a gap of its own", () => {
    expect(cells([column("a"), column("b"), column("c", "Two"), column("d")])).toEqual(["-:a:1", "-:b:1", "Two:c:1", "-:d:1"])
  })

  test("a group split by another column shows its heading again, with ids that differ", () => {
    const split = [column("a", "One"), column("c", "Two"), column("b", "One")]
    expect(cells(split)).toEqual(["One:a:1", "Two:c:1", "One:b:1"])
    expect(new Set(Headers.groups(split).map((cell) => cell.id)).size).toBe(3)
  })
})
