---
description: Leave the rows on the server and ask for one page at a time.
---

# Server-side rows

Here 100,000 invoices stay on a pretend server that takes 400 ms to answer. Pages it has seen come back from the cache.

::Example{name="server"}

## The request and the answer

`TableQuery` is the part of the state that decides the rows: the sort, the filters, the search and the page. `TableQuery.Page(Invoice)` is the answer: the rows of one page, with how many rows match.

Both are Schemas, so they fit an `HttpApi` endpoint or an Effect UI `Query` as they are.

```ts
class GetInvoices extends Query.Service<GetInvoices>()("GetInvoices", {
  args: TableQuery.TableQuery.fields,
  success: TableQuery.Page(Invoice),
  error: Schema.Never,
  staleTime: "1 minute"
}) {}
```

## On the server

`TableQuery.run` answers a query from an array, with the same sorting and filtering the browser would do. A real server would turn the query into its database's own.

```ts
TableQuery.run({ rows: invoices, columns, query })
```

## In the component

`TableQuery.fromState` takes the query out of the table's state. Selecting a row changes the state but not the query, so it fetches nothing.

```ts
Html.component({
  name: "Invoices",
  model: Schema.Struct({ table: TableState.TableState }),
  message: Message,
  queries: {
    invoices: {
      query: GetInvoices,
      args: ({ model }) => TableQuery.fromState(model.table),
      debounce: "250 millis"
    }
  }
})
```

Then tell `DataTable` the rows are already sorted, filtered and paged:

```ts
DataTable({
  rows: page?.rows ?? [],
  columns,
  state: model.table,
  rowModel: TableQuery.rowModel<Invoice>(page),
  onChange,
  view
})
```

## Facets from the server

A facet is what a filter can offer: each status with how many invoices have it, or the smallest and largest amount. One page can't know that, so the server counts it over all its rows and sends it with the page, as `facets`.

`TableQuery.run` counts the columns you name. A real server fills the same field from its database.

```ts
TableQuery.run({ rows: invoices, columns, query, facets: ["status", "amount"] })
```

Pass them to `DataTable`. `table.facet("status")` then gives the server's numbers, and the view that draws them is the same as for a table that holds every row.

```ts
DataTable({
  rows: page?.rows ?? [],
  columns,
  state: model.table,
  rowModel: TableQuery.rowModel<Invoice>(page),
  ...(page?.facets === undefined ? {} : { facets: page.facets }),
  onChange,
  view
})
```

A column's own filter doesn't narrow its own facet. Tick "Paid" in the example: the table shows only paid invoices, and the other statuses keep their counts, so you can see what ticking them would add.

A column the server sent no facet for has no counts, so nothing is guessed from the ten rows on the page.
