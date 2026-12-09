import { Schema } from "effect"
import { describe, expect, test } from "vitest"
import { Column, Grouping } from "../src/index.ts"

const Invoice = Schema.Struct({
  id: Schema.String,
  customer: Schema.NullOr(Schema.String),
  status: Schema.Literals(["Draft", "Paid"]),
  amount: Schema.Number
})
type Invoice = typeof Invoice.Type
const columns = Column.fromStruct(Invoice)
const row = (id: string, customer: string | null, status: Invoice["status"], amount = 1): Invoice =>
  ({ id, customer, status, amount })
const rows = [row("1", "Ada", "Paid"), row("2", "Grace", "Draft"), row("3", "Ada", "Draft"), row("4", "Grace", "Paid"), row("5", "Ada", "Paid")]
const ids = (entries: ReadonlyArray<Invoice>) => entries.map((entry) => entry.id).join("")

describe("Column.groupable", () => {
  test("is on for text, enum and boolean columns", () => {
    expect(Object.fromEntries(columns.map((column) => [column.id, column.groupable]))).toEqual({
      id: true,
      customer: true,
      status: true,
      amount: false
    })
  })
})

describe("Grouping.group", () => {
  test("gathers rows by a column's value, in the order each value first shows", () => {
    const groups = Grouping.group({ rows, columns, grouping: ["status"] })
    expect(groups.map((entry) => [entry.id, entry.value, entry.depth, ids(entry.rows)])).toEqual([
      ["status:Paid", "Paid", 0, "145"],
      ["status:Draft", "Draft", 0, "23"]
    ])
    expect(groups[0]!.groups).toEqual([])
  })

  test("a second column splits each group, with ids that tell the sub-groups apart", () => {
    const [paid, draft] = Grouping.group({ rows, columns, grouping: ["status", "customer"] })
    expect(paid!.groups.map((entry) => [entry.id, entry.depth, ids(entry.rows)])).toEqual([
      ["status:Paid/customer:Ada", 1, "15"],
      ["status:Paid/customer:Grace", 1, "4"]
    ])
    expect(draft!.groups.map((entry) => entry.id)).toEqual(["status:Draft/customer:Grace", "status:Draft/customer:Ada"])
  })

  test("rows with no value make a group of their own", () => {
    const groups = Grouping.group({ rows: [row("1", null, "Paid"), row("2", "Ada", "Paid")], columns, grouping: ["customer"] })
    expect(groups.map((entry) => entry.value)).toEqual(["", "Ada"])
  })

  test("skips a column that isn't groupable or isn't there", () => {
    expect(Grouping.group({ rows, columns, grouping: ["amount", "gone"] })).toEqual([])
    expect(Grouping.group({ rows, columns, grouping: ["amount", "status"] })).toHaveLength(2)
  })
})

describe("Grouping.flatten", () => {
  const groups = Grouping.group({ rows, columns, grouping: ["status", "customer"] })
  const lines = (expanded: ReadonlyArray<string>) =>
    Grouping.flatten({ groups, expanded }).map((entry) =>
      entry._tag === "Group" ? `${entry.open ? "-" : "+"}${entry.group.value}` : `${entry.depth}:${entry.row.id}`
    )

  test("shows only the headings while every group is closed", () => {
    expect(lines([])).toEqual(["+Paid", "+Draft"])
  })

  test("an open group shows its sub-groups, and an open sub-group its rows", () => {
    expect(lines(["status:Paid"])).toEqual(["-Paid", "+Ada", "+Grace", "+Draft"])
    expect(lines(["status:Paid", "status:Paid/customer:Ada"])).toEqual(["-Paid", "-Ada", "2:1", "2:5", "+Grace", "+Draft"])
  })

  test("a sub-group open inside a closed group stays hidden", () => {
    expect(lines(["status:Paid/customer:Ada"])).toEqual(["+Paid", "+Draft"])
  })
})

describe("Grouping.set", () => {
  test("adds a column after the ones grouped, once, and takes it out", () => {
    expect(Grouping.set({ grouping: ["status"], column: "customer", grouped: true })).toEqual(["status", "customer"])
    expect(Grouping.set({ grouping: ["status"], column: "status", grouped: true })).toEqual(["status"])
    expect(Grouping.set({ grouping: ["status", "customer"], column: "status", grouped: false })).toEqual(["customer"])
  })
})
