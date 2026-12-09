---
description: The core has no view. It is how a server pages a query and how a test checks a filter.
---

# Without a UI

## The same functions, anywhere

Everything in `effect-table` is a pure function that depends only on `effect`. `Table.rowModel` takes rows, columns and a state, and returns what to show.

```ts
import { Column, Table, TableState } from "effect-table"

const state = Table.toggleSort({ state: TableState.initial, column: "amount" })

const { visible, page } = Table.rowModel({ rows: invoices, columns, state })
```

`DataTable` calls the same function. Nothing it does to the rows is out of your reach.

## In a test

A filter is a value, so a test sets one and reads the rows back.

```ts
const state = Table.setFilter({
  state: TableState.initial,
  filter: { _tag: "OneOf", column: "status", values: ["Paid"] }
})

const { matching } = Table.rowModel({ rows: invoices, columns, state })

expect(matching.every((row) => row.status === "Paid")).toBe(true)
```

## The modules

| Module | What it covers |
| :-- | :-- |
| `Column` | Columns from a Schema, or made by hand. |
| `TableState` | The state's Schema and its starting value. |
| `Table` | The row model, and the common changes to the state. |
| `Sorting`, `Filtering`, `Pagination`, `Selection` | One feature each. |
| `Visibility`, `Ordering`, `Sizing`, `Pinning` | The layout of the columns. |
| `Grouping`, `Aggregation`, `Expanding`, `Tree`, `Headers` | Groups, totals, open rows, sub-rows and header groups. |
| `Faceting` | The values a column holds and how many rows have each. |
| `Editing` | A cell's draft, checked against the row's Schema. |
| `TableQuery` | The request and the page for [server-side rows](server-side-rows.html). |
