import { Schema } from "effect"
import { describe, expect, test } from "vitest"
import { Column, Table, TableQuery, TableState } from "../src/index.ts"

const Person = Schema.Struct({ id: Schema.String, name: Schema.String, age: Schema.Number })
type Person = typeof Person.Type
const columns = Column.fromStruct(Person)
const people: ReadonlyArray<Person> = ["Ada", "Grace", "Linus", "Margaret", "Alan"].map((name, index) => ({
  id: `p${index + 1}`,
  name,
  age: 30 + index * 5
}))

describe("TableQuery.fromState", () => {
  test("keeps what decides the rows and leaves the rest of the state out", () => {
    const state: TableState.TableState = {
      ...TableState.initial,
      sorting: [{ column: "age", direction: "desc" }],
      search: "a",
      selection: ["p1"],
      hiddenColumns: ["id"],
      columnSizes: { name: 200 }
    }
    expect(TableQuery.fromState(state)).toEqual({
      sorting: [{ column: "age", direction: "desc" }],
      filters: [],
      search: "a",
      pagination: { pageIndex: 0, pageSize: 10 }
    })
  })

  test("a change that isn't about the rows gives an equal query", () => {
    const before = TableQuery.fromState(TableState.initial)
    const after = TableQuery.fromState({ ...TableState.initial, selection: ["p1"], columnOrder: ["age"] })
    expect(after).toEqual(before)
  })

  test("the query and a page survive a trip through JSON", () => {
    const query = TableQuery.fromState({
      ...TableState.initial,
      filters: [{ _tag: "NumberRange", column: "age", min: 35 }]
    })
    const wire = JSON.parse(JSON.stringify(Schema.encodeSync(TableQuery.TableQuery)(query)))
    expect(Schema.decodeUnknownSync(TableQuery.TableQuery)(wire)).toEqual(query)

    const Page = TableQuery.Page(Person)
    const page = TableQuery.run({ rows: people, columns, query })
    expect(Schema.decodeUnknownSync(Page)(JSON.parse(JSON.stringify(Schema.encodeSync(Page)(page))))).toEqual(page)
  })
})

describe("TableQuery.run", () => {
  test("answers with the page asked for, and how many rows match", () => {
    const query: TableQuery.TableQuery = {
      sorting: [{ column: "age", direction: "desc" }],
      filters: [],
      search: "a",
      pagination: { pageIndex: 1, pageSize: 2 }
    }
    const page = TableQuery.run({ rows: people, columns, query })
    // "a" matches Ada, Grace, Margaret and Alan: oldest first, second page.
    expect(page.rows.map((person) => person.name)).toEqual(["Grace", "Ada"])
    expect(page).toMatchObject({ rowCount: 4, total: 5 })
  })

  test("gives the same rows the table would show with all of them in the browser", () => {
    const state = { ...TableState.initial, sorting: [{ column: "name", direction: "asc" as const }] }
    const local = Table.rowModel({ rows: people, columns, state })
    expect(TableQuery.run({ rows: people, columns, query: TableQuery.fromState(state) }).rows).toEqual(local.visible)
  })
})

describe("TableQuery.rowModel", () => {
  const state = { ...TableState.initial, pagination: { pageIndex: 1, pageSize: 2 }, search: "zzz" }
  const rows = people.slice(2, 4)

  test("shows the server's rows as they are, with the page worked out from its count", () => {
    const model = TableQuery.rowModel<Person>({ rowCount: 5, total: 9 })({ rows, state })
    // The search would match nothing here: the server already applied it.
    expect(model.visible).toBe(rows)
    expect(model.page).toMatchObject({ pageIndex: 1, pageCount: 3, from: 3, to: 4, rowCount: 5, hasNext: true })
    expect(model.total).toBe(9)
  })

  test("is an empty first page before the first answer", () => {
    const model = TableQuery.rowModel<Person>()({ rows: [], state: TableState.initial })
    expect(model.page).toMatchObject({ rowCount: 0, from: 0, to: 0, hasNext: false })
  })
})

describe("TableQuery.run with facets", () => {
  const query: TableQuery.TableQuery = {
    sorting: [],
    filters: [],
    search: "",
    pagination: { pageIndex: 0, pageSize: 2 }
  }

  test("a page has no facets unless they are asked for", () => {
    expect(TableQuery.run({ rows: people, columns, query })).not.toHaveProperty("facets")
  })

  test("facets are counted over every row, not the page", () => {
    const { facets, rows } = TableQuery.run({ rows: people, columns, query, facets: ["name", "age"] })
    expect(rows).toHaveLength(2)
    expect(facets?.age?.range).toEqual({ min: 30, max: 50 })
    expect(facets?.name?.counts).toHaveLength(5)
    // A text column has no smallest and largest value.
    expect(facets?.name).not.toHaveProperty("range")
  })

  test("a column's own filter doesn't narrow its facet, and narrows the others", () => {
    const { facets } = TableQuery.run({
      rows: people,
      columns,
      query: { ...query, filters: [{ _tag: "NumberRange", column: "age", min: 40 }] },
      facets: ["name", "age"]
    })
    expect(facets?.age?.range).toEqual({ min: 30, max: 50 })
    expect(facets?.name?.counts.map((entry) => entry.value).sort()).toEqual(["Alan", "Linus", "Margaret"])
  })

  test("the search narrows every facet", () => {
    const { facets } = TableQuery.run({ rows: people, columns, query: { ...query, search: "grace" }, facets: ["age"] })
    expect(facets?.age?.range).toEqual({ min: 35, max: 35 })
  })

  test("a name that is no column is left out", () => {
    expect(TableQuery.run({ rows: people, columns, query, facets: ["age", "height"] }).facets).toHaveProperty("age")
    expect(TableQuery.run({ rows: people, columns, query, facets: ["age", "height"] }).facets).not.toHaveProperty("height")
  })

  test("a page with facets survives a trip through JSON", () => {
    const Page = TableQuery.Page(Person)
    const page = TableQuery.run({ rows: people, columns, query, facets: ["name", "age"] })
    expect(Schema.decodeUnknownSync(Page)(JSON.parse(JSON.stringify(Schema.encodeSync(Page)(page))))).toEqual(page)
  })
})
