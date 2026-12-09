---
description: A column says how to read one value from a row, and how that value sorts, filters and edits.
---

# Columns

## From a Schema

`Column.fromStruct` reads one column for each field of a struct.

```ts
const columns = Column.fromStruct(Invoice)
```

For each field it works out three things:

| What | Where it comes from |
| :-- | :-- |
| `header` | The field's name, written as words: `issuedAt` becomes "Issued at". |
| `kind` | The field's type: `string`, `number`, `boolean`, `date`, `enum` or `other`. |
| `options` | For a set of literals, the literals. A filter or an editor offers them. |

The kind decides how the column sorts and which filter and editor suit it.

## Changing a column

Pass `only` to choose the fields and their order, and `columns` to change one.

```ts
const columns = Column.fromStruct(Invoice, {
  only: ["customer", "amount", "status"],
  columns: {
    amount: { header: "Total" },
    status: { sortable: false },
    customer: { compare: (a, b) => a.customer.length - b.customer.length }
  }
})
```

## Options

| Option | What it does |
| :-- | :-- |
| `header` | The column's name. |
| `sortable`, `filterable`, `hideable` | Turn a behaviour off for this column. |
| `groupable`, `pinnable`, `resizable` | The same, for grouping, pinning and resizing. |
| `editable` | Whether its cells can be edited. On by default for a column read from a Schema, unless its kind is `other`. |
| `size`, `minSize`, `maxSize` | The column's width in pixels, and how far a resize can take it. |
| `group` | The name of the header group the column sits under. |
| `aggregate` | `sum`, `mean`, `min`, `max`, `count`, or a function of the rows. |
| `compare` | Your own order for sorting. |
| `test` | Your own rule for whether a row passes a filter. |

## A column of your own

`Column.make` defines a column whose value is worked out from the row.

```ts
const initials = Column.make<Invoice>({
  id: "initials",
  kind: "string",
  value: (row) => row.customer.split(" ").map((word) => word[0]).join("")
})
```

Put it in the array beside the ones from the Schema.
