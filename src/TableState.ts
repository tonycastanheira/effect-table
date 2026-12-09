/**
 * The state of a table: how it is sorted and filtered, which page is shown,
 * and which rows are selected.
 *
 * The state is a Schema, so it is plain data. It can live in a component's
 * Model, be written to a URL or to storage, and be checked when it is read
 * back. The table never owns it: the app stores it and passes it in.
 */
import { Effect, Schema } from "effect"

/**
 * Which way a column is sorted.
 */
export const SortDirection = Schema.Literals(["asc", "desc"])

export type SortDirection = typeof SortDirection.Type

/**
 * One sorted column, named by its column id.
 */
export const Sort = Schema.Struct({
  column: Schema.String,
  direction: SortDirection
})

export type Sort = typeof Sort.Type

/**
 * Keeps rows whose text contains `contains`, ignoring case. For `string` and
 * `enum` columns. An empty `contains` keeps every row.
 */
export const TextFilter = Schema.TaggedStruct("Text", {
  column: Schema.String,
  contains: Schema.String
})

/**
 * Keeps rows whose number is from `min` to `max`, both included. For `number`
 * columns. Leave a bound out to leave that side open.
 */
export const NumberRangeFilter = Schema.TaggedStruct("NumberRange", {
  column: Schema.String,
  min: Schema.optionalKey(Schema.Finite),
  max: Schema.optionalKey(Schema.Finite)
})

/**
 * Keeps rows whose date is from `from` to `to`, both included. For `date`
 * columns. The bounds are milliseconds since 1970, as `Date.getTime()` gives,
 * so the state stays plain JSON. Leave a bound out to leave that side open.
 */
export const DateRangeFilter = Schema.TaggedStruct("DateRange", {
  column: Schema.String,
  from: Schema.optionalKey(Schema.Finite),
  to: Schema.optionalKey(Schema.Finite)
})

/**
 * Keeps rows whose value is one of `values`. For `enum` and `string` columns.
 * An empty `values` keeps every row.
 */
export const OneOfFilter = Schema.TaggedStruct("OneOf", {
  column: Schema.String,
  values: Schema.Array(Schema.String)
})

/**
 * Keeps rows whose value is `value`. For `boolean` columns.
 */
export const BooleanFilter = Schema.TaggedStruct("Boolean", {
  column: Schema.String,
  value: Schema.Boolean
})

/**
 * A filter on one column, named by its column id. Which filter suits a column
 * depends on the column's kind.
 */
export const Filter = Schema.Union([
  TextFilter,
  NumberRangeFilter,
  DateRangeFilter,
  OneOfFilter,
  BooleanFilter
])

export type Filter = typeof Filter.Type

/**
 * The page shown and how many rows a page holds. `pageIndex` counts from 0.
 */
export const Pagination = Schema.Struct({
  pageIndex: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
  pageSize: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1))
})

export type Pagination = typeof Pagination.Type

/**
 * The cell being edited: its row's id, its column's id, and the text typed
 * so far.
 */
export const Editing = Schema.Struct({ row: Schema.String, column: Schema.String, draft: Schema.String })

export type Editing = typeof Editing.Type

/**
 * The whole state of a table.
 *
 * - `sorting`: the sorted columns, most important first. Empty means the rows
 *   keep the order they were given in.
 * - `filters`: at most one filter per column. A row is kept when it passes
 *   all of them.
 * - `search`: text looked for in every `string` and `enum` column at once. A
 *   row is kept when any of them contains it. Empty means no search.
 * - `pagination`: the page shown and its size.
 * - `selection`: the ids of the selected rows.
 * - `hiddenColumns`: the ids of the columns that aren't drawn. Empty means
 *   every column shows.
 * - `columnOrder`: the ids of the columns in the order to draw them. A
 *   column it doesn't list comes after them. Empty means the order the
 *   columns were defined in.
 * - `grouping`: the ids of the columns the rows are grouped by, outermost
 *   first.
 * - `expanded`: the ids of the rows opened to show more below them, and of
 *   the open groups.
 * - `pinnedColumns`: the ids of the columns kept at the left and at the
 *   right edge while the others scroll.
 * - `columnSizes`: the width in pixels of each column that was resized, by
 *   column id. A column it doesn't list has the column's own `size`.
 * - `resizing`: the column being dragged wider or narrower, with where the
 *   drag started. Only there during a drag.
 * - `editing`: the cell being edited, with the text typed so far. Only
 *   there while a cell is being edited.
 * - `selectionAnchor`: the row whose checkbox was last used, where a
 *   Shift-click's range starts. Absent until a row is selected or unselected.
 */
export const TableState = Schema.Struct({
  sorting: Schema.Array(Sort),
  filters: Schema.Array(Filter),
  search: Schema.String,
  pagination: Pagination,
  selection: Schema.Array(Schema.String),
  // A state saved before columns could be hidden or moved has no such keys.
  hiddenColumns: Schema.Array(Schema.String).pipe(Schema.withDecodingDefaultKey(Effect.succeed([]))),
  columnOrder: Schema.Array(Schema.String).pipe(Schema.withDecodingDefaultKey(Effect.succeed([]))),
  grouping: Schema.Array(Schema.String).pipe(Schema.withDecodingDefaultKey(Effect.succeed([]))),
  expanded: Schema.Array(Schema.String).pipe(Schema.withDecodingDefaultKey(Effect.succeed([]))),
  pinnedColumns: Schema.Struct({ left: Schema.Array(Schema.String), right: Schema.Array(Schema.String) }).pipe(
    Schema.withDecodingDefaultKey(Effect.succeed({ left: [], right: [] }))
  ),
  columnSizes: Schema.Record(Schema.String, Schema.Number).pipe(Schema.withDecodingDefaultKey(Effect.succeed({}))),
  resizing: Schema.optionalKey(Schema.Struct({ column: Schema.String, startX: Schema.Number, startSize: Schema.Number })),
  editing: Schema.optionalKey(Editing),
  selectionAnchor: Schema.optionalKey(Schema.String)
})

export type TableState = typeof TableState.Type

/**
 * A table with no sorting, filters, search or selection, on its first page of
 * ten rows. Spread it to start from other values:
 * `{ ...initial, sorting: [...] }`.
 */
export const initial: TableState = {
  sorting: [],
  filters: [],
  search: "",
  pagination: { pageIndex: 0, pageSize: 10 },
  selection: [],
  hiddenColumns: [],
  columnOrder: [],
  columnSizes: {},
  pinnedColumns: { left: [], right: [] },
  expanded: [],
  grouping: []
}
