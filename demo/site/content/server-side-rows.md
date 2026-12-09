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
