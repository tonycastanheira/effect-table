---
description: Everything the table shows follows from one value, which your component owns.
---

# Table state

## One value

`TableState` is a Schema. A value of it says how the table is sorted, filtered, paged and selected, which columns show and how wide they are.

```ts
import { TableState } from "effect-table"

const state = TableState.initial
```

`TableState.initial` has no sorting, filters, search or selection, on its first page of ten rows. Spread it to start somewhere else:

```ts
const state = {
  ...TableState.initial,
  pagination: { pageIndex: 0, pageSize: 25 }
}
```

## What is in it

| Key | What it holds |
| :-- | :-- |
| `sorting` | The sorted columns, in order, each with a direction. |
| `filters` | One filter for each filtered column. |
| `search` | The text searched for across the text columns. |
| `pagination` | `pageIndex`, counted from 0, and `pageSize`. |
| `selection` | The ids of the selected rows. |
| `hiddenColumns`, `columnOrder` | Which columns are hidden, and their order. |
| `pinnedColumns`, `columnSizes` | Which columns are pinned to an edge, and each column's width. |
| `grouping`, `expanded` | The columns the rows are grouped by, and the rows and groups that are open. |
| `editing` | The cell being edited, with its draft. |

## Why a Schema

Because the state is a Schema, it can be decoded. State read from a URL, from storage or from a saved view is checked before the table uses it, and a state saved before a key existed gets that key's default.

```ts
const decode = Schema.decodeUnknownExit(TableState.TableState)

const exit = decode(JSON.parse(stored))
```

## Changing it

The parts change the state for you and report it through `onChange`. To change it yourself, use the functions in `Table`. Each takes the state and returns the next one.

```ts
import { Table } from "effect-table"

const sorted = Table.toggleSort({ state, column: "amount" })
const searched = Table.setSearch({ state, search: "ada" })
const filtered = Table.setFilter({
  state,
  filter: { _tag: "NumberRange", column: "amount", min: 100 }
})
```

Each of these also goes back to the first page, since the rows on the old page may no longer exist.
