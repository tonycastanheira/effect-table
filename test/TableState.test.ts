import { Schema } from "effect"
import { describe, expect, test } from "vitest"
import { TableState } from "../src/index.ts"

const valid = Schema.is(TableState.TableState)

describe("TableState", () => {
  test("the initial state is a valid state", () => {
    expect(valid(TableState.initial)).toBe(true)
  })

  test("a sorted, paged state with selected rows is valid", () => {
    expect(valid({
      sorting: [{ column: "amount", direction: "desc" }],
      filters: [
        { _tag: "Text", column: "customer", contains: "ada" },
        { _tag: "NumberRange", column: "amount", min: 10 }
      ],
      search: "inv",
      pagination: { pageIndex: 3, pageSize: 25 },
      selection: ["INV-1", "INV-2"],
      hiddenColumns: [],
      columnOrder: [],
      columnSizes: {},
      pinnedColumns: { left: [], right: [] },
      expanded: [],
      grouping: []
    })).toBe(true)
  })

  test("an unknown sort direction is rejected", () => {
    expect(valid({ ...TableState.initial, sorting: [{ column: "amount", direction: "up" }] })).toBe(false)
  })

  test("a page before the first, or a page of no rows, is rejected", () => {
    expect(valid({ ...TableState.initial, pagination: { pageIndex: -1, pageSize: 10 } })).toBe(false)
    expect(valid({ ...TableState.initial, pagination: { pageIndex: 0, pageSize: 0 } })).toBe(false)
    expect(valid({ ...TableState.initial, pagination: { pageIndex: 1.5, pageSize: 10 } })).toBe(false)
  })

  test("a filter of an unknown kind, or with a bound that isn't a number, is rejected", () => {
    expect(valid({ ...TableState.initial, filters: [{ _tag: "Regex", column: "customer", pattern: ".*" }] })).toBe(false)
    expect(valid({ ...TableState.initial, filters: [{ _tag: "NumberRange", column: "amount", min: "10" }] })).toBe(false)
    expect(valid({ ...TableState.initial, filters: [{ _tag: "NumberRange", column: "amount", min: Infinity }] })).toBe(false)
  })

  test("a state survives a trip through JSON, as it would in a URL", () => {
    const state: TableState.TableState = {
      sorting: [{ column: "customer", direction: "asc" }],
      filters: [
        { _tag: "DateRange", column: "issuedAt", from: new Date("2026-01-01").getTime() },
        { _tag: "OneOf", column: "status", values: ["Paid", "Sent"] },
        { _tag: "Boolean", column: "paid", value: true }
      ],
      search: "",
      pagination: { pageIndex: 2, pageSize: 50 },
      selection: ["INV-7"],
      hiddenColumns: ["notes"],
      columnOrder: ["amount", "customer"],
      columnSizes: { amount: 96 },
      pinnedColumns: { left: ["customer"], right: [] },
      expanded: ["INV-2"],
      grouping: ["status"]
    }
    const decoded = Schema.decodeUnknownSync(TableState.TableState)(JSON.parse(JSON.stringify(state)))
    expect(decoded).toEqual(state)
  })

  test("a state saved before columns could be hidden, moved, resized or pinned decodes with none of that", () => {
    const { columnOrder: _order, columnSizes: _sizes, hiddenColumns: _hidden, pinnedColumns: _pinned, expanded: _expanded, grouping: _grouping, ...saved } = TableState.initial
    expect(Schema.decodeUnknownSync(TableState.TableState)(JSON.parse(JSON.stringify(saved)))).toEqual(TableState.initial)
  })
})
