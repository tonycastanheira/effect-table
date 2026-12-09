/**
 * A headless data table for Effect UI: sorting, search, pagination and row
 * selection on markup you write.
 *
 * `DataTable` is a view function. It keeps no state: the app owns the
 * `TableState`, passes it in, and stores the one `onChange` reports. It works
 * out the rows to show and hands your `view` a set of parts. A part takes one
 * of your elements and returns it with the attributes and handlers the table
 * needs. No part adds markup.
 *
 * Anatomy:
 *
 * | Part           | Element                       | What it adds                              |
 * | :------------- | :---------------------------- | :---------------------------------------- |
 * | `columnHeader` | `<th>`, one for each column   | `scope="col"`, `aria-sort`, `data-pinned` |
 * | `headerGroup`  | `<th>`, above its columns     | `scope="colgroup"` and its `colspan`      |
 * | `sortButton`   | `<button>`, inside a header   | a click sorts by the column               |
 * | `resizeHandle` | any element, inside a header  | a slider that sets the column's width     |
 * | `row`          | `<tr>`, one for each row      | a key, `data-selected`, `data-expanded`   |
 * | `groupButton`  | `<button>`, in a group's row  | opens the group, with `aria-expanded`     |
 * | `expandButton` | `<button>`, in a row          | shows its sub-rows, with `aria-expanded`  |
 * | `virtualGrid`  | none: props for `VirtualGrid` | only the rows and columns on screen exist |
 * | `treeRow`      | `<tr>`, in a treegrid         | `aria-level`, its place among its siblings |
 * | `editButton`   | `<button>`, in a cell         | opens the cell's editor                   |
 * | `editInput`    | `<input>`, in a cell          | Enter keeps the draft, Escape drops it    |
 * | `startEdit`    | none: a message               | opens a cell's editor, for your own trigger |
 * | `edit`         | none: props for the kit       | the draft, on the kit's `Input`           |
 * | `editNumber`   | none: props for the kit       | a number's draft, on a `NumberField`      |
 * | `editSelect`, `editToggle`, `editDate` | none: props for the kit | a choice, yes/no or date cell, on a `Select`, `Switch` or `DateField` |
 * | `selectAll`    | `<input>`, in the header      | a checkbox for the rows on the page       |
 * | `selectRow`    | `<input>`, one in each row    | a checkbox for the row                    |
 * | `checkboxGroup`| none: props for the kit       | selection with the kit's `CheckboxGroup`  |
 * | `textFilter` and the other filters | none: props for the kit | a column's filter, on a kit control |
 * | `search`       | none: props for the kit       | the search text, on the kit's `Input`     |
 * | `columnOrder`  | none: props for the kit       | the columns' order, on a `SortableList`   |
 * | `columnMenu`   | none: props for the kit       | move and resize a column, on a `Menu`     |
 * | `columnVisibility` | none: props for the kit   | which columns show, on a `Menu` or a `CheckboxGroup` |
 * | `previousPage` | `<button>`                    | goes back a page, disabled on the first   |
 * | `nextPage`     | `<button>`                    | goes on a page, disabled on the last      |
 *
 * Beside the parts, `view` gets the row model: `visible`, the rows to draw,
 * `matching`, `page` and `total`, as `Table.rowModel` describes them, and
 * `columns`, the ones to draw, `allColumns`, `state` and `selection`, which
 * is how much of the page is selected.
 *
 * Selection has two forms. `selectAll` and `selectRow` go on native
 * checkboxes. `checkboxGroup()` gives the props for the Effect UI kit's
 * `CheckboxGroup` instead, for a table drawn with the kit's `Checkbox`, as a
 * styled one from effectcn is. Use one form or the other.
 *
 * Data attributes:
 *
 * - `columnHeader` and `sortButton`: `data-sort`, `"asc"` or `"desc"`, while
 *   the column is sorted
 * - `row`: `data-selected`, present with an empty value or absent
 * - `sortButton`, `previousPage` and `nextPage`: `data-disabled`, present
 *   with an empty value while the button is disabled, as on the kit's Button
 *
 * Keyboard:
 *
 * Every control is a native `<button>` or `<input>`, so Tab reaches them and
 * Space and Enter work them without a key handler. A sort button pressed with
 * Shift held adds the column to the sort instead of replacing it.
 *
 * Naming:
 *
 * Naming the controls is yours: text inside a sort button, and a label or an
 * `aria-label` on the search field, the checkboxes and the page buttons.
 *
 * Attributes:
 *
 * A part writes its attributes when the element is built, as the kit's parts
 * do, so the part's win over yours whether you set them before the part or
 * chain them after it. Your other attributes, classes and children stay.
 *
 * A part that sets a handler throws at render when the element already has
 * one for the same event, set before the part or chained after it, as it
 * would be replaced.
 *
 * Limits:
 *
 * - The selection parts need `rowId`, and throw at render without it.
 * - The sort button of a column that isn't `sortable` is disabled.
 * - Arrow keys don't move between cells on their own. Wrap the table in
 *   `GridNavigation` for that.
 */
import { DateTime } from "effect"
import type { Validation } from "effect/ui"
import type { Html } from "effect/ui/html"
import type { InputElement } from "effect/ui/kit"
import type { Column, ColumnKind } from "../Column.ts"
import * as Aggregation from "../Aggregation.ts"
import * as Editing from "../Editing.ts"
import * as Expanding from "../Expanding.ts"
import * as Faceting from "../Faceting.ts"
import * as Filtering from "../Filtering.ts"
import * as Grouping from "../Grouping.ts"
import * as Headers from "../Headers.ts"
import type { PageInfo } from "../Pagination.ts"
import * as Ordering from "../Ordering.ts"
import * as Pagination from "../Pagination.ts"
import * as Pinning from "../Pinning.ts"
import * as Selection from "../Selection.ts"
import * as Sizing from "../Sizing.ts"
import * as Sorting from "../Sorting.ts"
import * as Table from "../Table.ts"
import * as Tree from "../Tree.ts"
import * as Visibility from "../Visibility.ts"
import type { Facets } from "../TableQuery.ts"
import type { Filter, SortDirection, TableState } from "../TableState.ts"

// `R` is what the consumer's element requires, which a part passes through.
type ContainerOf<Msg, Tag extends Html.ContainerTag, R> = Html.Element<
  Msg,
  R,
  Html.EventsOf<Tag>,
  HTMLElementTagNameMap[Tag],
  Tag
>

type InputOf<Msg, R> = Html.VoidElement<Msg, R, Html.EventsOf<"input">, HTMLInputElement, "input">

/**
 * What `DataTable` hands to `view`: the rows to draw, and the parts.
 */
export interface DataTableParts<Row, Msg> {
  /** The rows of the current page, filtered and sorted. Draw one `row` for each. */
  readonly visible: ReadonlyArray<Row>
  /** Every row that passes the filters and the search, sorted, across all pages. */
  readonly matching: ReadonlyArray<Row>
  /** The current page, for a pager. */
  readonly page: PageInfo
  /** How many rows were given, before filtering. */
  readonly total: number
  /** The columns to draw: the ones that aren't hidden, in the state's order, pinned ones at the edges. */
  readonly columns: ReadonlyArray<Column<Row>>
  /** Every column, hidden or not, in the state's order. */
  readonly allColumns: ReadonlyArray<Column<Row>>
  readonly state: TableState
  /** How much of the current page is selected. `"none"` without `rowId`. */
  readonly selection: Selection.SelectionState
  /** The direction a column is sorted in, or `undefined`. For drawing an arrow. */
  readonly sortOf: (column: string) => SortDirection | undefined
  /** Whether a row is selected. `false` without `rowId`. */
  readonly isSelected: (row: Row) => boolean
  /**
   * The lines to draw while the state groups the rows: a heading for each
   * group, then its rows or its sub-groups when it is open. Groups are made
   * from every matching row, so a grouped table has no pages. Empty while
   * nothing is grouped: draw `visible` then.
   */
  readonly grouped: ReadonlyArray<Grouping.Entry<Row>>
  /**
   * The lines to draw for a table given `subRows`: each row of the page,
   * then its sub-rows while it is open, each with its `depth`. Empty without
   * `subRows`: draw `visible` then.
   */
  readonly tree: ReadonlyArray<Tree.Entry<Row>>
  /**
   * A row of a tree, for a table with `role="treegrid"`, which
   * `GridNavigation` sets with `tree: true`. In place of `row`, it adds the
   * line's `aria-level`, its `aria-posinset` and `aria-setsize` among its
   * siblings, and `aria-expanded` when it holds rows.
   */
  readonly treeRow: <R = never>(part: {
    readonly element: ContainerOf<Msg, "tr", R>
    readonly entry: Tree.Entry<Row>
  }) => ContainerOf<Msg, "tr", R>
  /**
   * The message that shows or hides a row's sub-rows, as `expandButton`
   * sends it, for your own trigger: Enter on the row's first cell, with
   * `GridNavigation`'s `Activated`. `undefined` for a row with none.
   */
  readonly toggleSubRows: (row: Row) => Msg | undefined
  /**
   * A row's button that shows and hides its sub-rows. It sets
   * `aria-expanded`, and `data-panel-open` while the row is open. On a row
   * with no sub-rows it is disabled: hide it there to keep the cells in line.
   */
  readonly expandButton: <R = never>(part: {
    readonly element: ContainerOf<Msg, "button", R>
    readonly row: Row
  }) => ContainerOf<Msg, "button", R>
  /**
   * A cell's editing, for drawing it: whether the cell `canEdit`, whether it
   * is `editing`, the `draft` typed so far and its `error`. `field` is the
   * same as a `Validation.Field`, for the kit's `fieldValidationProps`.
   */
  readonly editor: (cell: CellOf<Row>) => {
    readonly canEdit: boolean
    readonly editing: boolean
    readonly draft: string
    readonly error: string | undefined
    readonly field: Validation.Field<string>
  }
  /** A cell's button that opens its editor. Disabled on a cell that can't be edited. */
  readonly editButton: <R = never>(part: CellOf<Row> & {
    readonly element: ContainerOf<Msg, "button", R>
  }) => ContainerOf<Msg, "button", R>
  /**
   * The message that opens a cell's editor, as `editButton` sends it, for
   * your own trigger: Enter or F2 on a cell, with `GridNavigation`'s
   * `Activated`. `undefined` for a cell that can't be edited, and for a
   * yes/no or date cell, which has no editor to open.
   */
  readonly startEdit: (cell: CellOf<Row>) => Msg | undefined
  /**
   * The draft and what typing sends, for the kit's `Input`:
   * `Input(h, { ...table.edit(cell), element: table.editInput({ element: h.input, ...cell }) })`.
   */
  readonly edit: (cell: CellOf<Row>) => {
    readonly props: { readonly value: string }
    readonly onUpdate: (event: { readonly value: string }) => Msg
  }
  /**
   * The draft of a number cell and what a change sends, for the kit's
   * `NumberField`, which reads and formats the number for a locale and steps
   * it with the arrow keys. Draw its input through `editInput`, for Enter
   * and Escape: `numberField.input(table.editInput({ element: h.input, ...cell }))`.
   * Throws for a column that isn't a number.
   */
  readonly editNumber: (cell: CellOf<Row>) => {
    readonly props: { readonly value: number | null }
    readonly onEmit: {
      readonly Updated: (event: { readonly value: number | null }) => Msg
      readonly Committed: () => undefined
    }
  }
  /**
   * A choice cell as the kit's `Select`: the cell's value, the column's
   * options, and the popup open while the cell is being edited. A pick the
   * column's Schema accepts goes to `onEdit` at once. Throws for a column
   * that isn't a choice.
   */
  readonly editSelect: (cell: CellOf<Row>) => {
    readonly props: {
      readonly open: boolean
      readonly value: string | null
      readonly items: ReadonlyArray<{ readonly value: string; readonly label: string }>
      readonly disabled: boolean
    }
    readonly onEmit: {
      readonly RequestedOpen: () => Msg
      readonly RequestedClose: () => Msg
      readonly Picked: (event: { readonly value: string | null | ReadonlyArray<string> }) => Msg
      readonly Settled: () => undefined
    }
  }
  /**
   * A yes/no cell as the kit's `Switch`: a change goes to `onEdit` at once,
   * with no editor to open. For a `Checkbox`, pass `onToggle` as its
   * `Toggled`. Throws for a column that isn't
   * yes/no.
   */
  readonly editToggle: (cell: CellOf<Row>) => {
    readonly props: { readonly checked: boolean; readonly disabled: boolean }
    readonly onToggle: (event: { readonly checked: boolean }) => Msg
  }
  /**
   * A date cell as the kit's `DateField`: a finished date goes to `onEdit`
   * at once, as a `Date` at the start of that day. An emptied field changes
   * nothing. Throws for a column that isn't a date.
   */
  readonly editDate: (cell: CellOf<Row>) => {
    readonly props: { readonly value: DateTime.Utc | null; readonly disabled: boolean }
    readonly onEmit: { readonly Committed: (event: { readonly date: DateTime.Utc | null }) => Msg }
  }
  /**
   * The editor's input. Enter keeps a draft the column's Schema accepts and
   * closes the editor, Escape closes it and drops the draft. It sets
   * `aria-invalid` while the draft isn't accepted.
   */
  readonly editInput: <R = never>(part: CellOf<Row> & {
    readonly element: InputElement<Msg, R>
  }) => InputElement<Msg, R>
  /**
   * A group heading's button, which opens and closes the group. It sets
   * `aria-expanded`, and `data-panel-open` while the group is open.
   */
  readonly groupButton: <R = never>(part: {
    readonly element: ContainerOf<Msg, "button", R>
    readonly group: Grouping.Group<Row>
  }) => ContainerOf<Msg, "button", R>
  /**
   * Whether the rows are grouped by a column and what a press sends, for
   * the kit's `Toggle`. Pressing groups by the column, after any column
   * already grouped, and pressing again stops.
   */
  readonly groupToggle: (part: { readonly column: string }) => {
    readonly props: { readonly pressed: boolean; readonly disabled: boolean }
    readonly onToggle: (event: { readonly pressed: boolean }) => Msg
  }
  /**
   * A column's aggregate, such as the sum of its numbers: over a group's
   * `rows` for its heading, or over every matching row when `rows` is left
   * out, for a footer. `how` picks another aggregate than the column's own.
   * `undefined` for a column with none.
   */
  readonly aggregateOf: (part: {
    readonly column: string
    readonly rows?: ReadonlyArray<Row>
    readonly how?: Aggregation.Aggregate
  }) => unknown
  /** Whether a row is open. `false` without `rowId`. */
  readonly isExpanded: (row: Row) => boolean
  /**
   * Whether a row is open and what opening or closing it sends, for the
   * kit's `Collapsible`: its `trigger` in one of the row's cells and its
   * `panel` on the row drawn below. Needs `rowId`.
   */
  readonly expander: (row: Row) => {
    readonly props: { readonly open: boolean }
    readonly onEmit: {
      readonly Toggled: (event: { readonly open: boolean }) => Msg
      readonly Settled: () => undefined
    }
  }
  readonly columnHeader: <Tag extends "th" | "div" = "th", R = never>(part: {
    readonly element: ContainerOf<Msg, Tag, R>
    readonly column: string
  }) => ContainerOf<Msg, Tag, R>
  /**
   * The cells of a row of headings above the column headers, for columns
   * with a `group`. Empty when no column has one. Draw `headerGroup` for a
   * cell with a `header`, and an empty `<td>` with the cell's `span` as its
   * `colspan` for one without.
   */
  readonly headerGroups: ReadonlyArray<Headers.HeaderGroup<Row>>
  readonly headerGroup: <R = never>(part: {
    readonly element: ContainerOf<Msg, "th", R>
    readonly group: Headers.HeaderGroup<Row>
  }) => ContainerOf<Msg, "th", R>
  readonly sortButton: <R = never>(part: {
    readonly element: ContainerOf<Msg, "button", R>
    readonly column: string
  }) => ContainerOf<Msg, "button", R>
  /**
   * Where a pinned column sticks, or `undefined` when it isn't pinned: its
   * `side`, the `offset` from that edge in pixels, and whether it is the
   * `edge` column next to the scrolling ones. Set `position: sticky` and
   * the offset on the column's header cell and on each of its cells.
   */
  readonly pinOf: (column: string) =>
    | { readonly side: Pinning.Side; readonly offset: number; readonly edge: boolean }
    | undefined
  /**
   * Whether a column is pinned to `side`, `"left"` unless given, and what a
   * press sends, for the kit's `Toggle`. Pressing pins the column there, and
   * pressing again lets it go.
   */
  readonly pinToggle: (part: { readonly column: string; readonly side?: Pinning.Side }) => {
    readonly props: { readonly pressed: boolean; readonly disabled: boolean }
    readonly onToggle: (event: { readonly pressed: boolean }) => Msg
  }
  /**
   * The props for the kit's `VirtualList` drawn as this table's `<tbody>`:
   * one item for each row in `visible`, each exactly `rowHeight` pixels
   * tall, counted after the header row for a screen reader. Draw
   * `visible[index]` for each index the list gives. Use it with
   * `paginate: false`.
   */
  readonly virtualList: (part: { readonly rowHeight: number }) => {
    readonly props: {
      readonly count: number
      readonly itemSize: number
      readonly measure: false
      readonly setSize: number
      readonly firstPosition: number
    }
  }
  /**
   * The props for the kit's `VirtualGrid`, for a table with so many columns
   * that only the ones on screen should exist, as well as only the rows on
   * screen. Rows are `rowHeight` tall and each column is as wide as
   * `sizeOf` says, so resizing still works. `VirtualGrid` draws `<div>`s,
   * which `row` and `columnHeader` accept; give a header cell
   * `role="columnheader"`. Index `visible` with its `rows` and `columns`
   * with its `columns`. Needs `paginate: false`.
   */
  readonly virtualGrid: (part: { readonly rowHeight: number }) => {
    readonly props: {
      readonly rows: {
        readonly count: number
        readonly size: number
        readonly setSize: number
        readonly firstPosition: number
      }
      readonly columns: { readonly count: number; readonly size: number; readonly sizes: ReadonlyArray<number> }
    }
  }
  /**
   * What a column's filter could pick from, counted over the rows that pass
   * the search and every filter but the column's own: `counts`, how many
   * rows hold each value, and `range`, the smallest and largest value of a
   * number or date column. Counted from `rows` when called, so call it only
   * for the columns that show it. With the `facets` option, the server's
   * numbers as they came.
   */
  readonly facet: (column: string) => {
    readonly counts: ReadonlyArray<{ readonly value: string; readonly count: number }>
    readonly range: { readonly min: number; readonly max: number } | undefined
  }
  /** A column's width in pixels. Set it on the header cell or a `<col>`. */
  readonly sizeOf: (column: string) => number
  /** The widths of the drawn columns added up, for the table's own width. */
  readonly totalSize: number
  /**
   * A handle that makes a column wider or narrower. It is a slider: drag it,
   * or focus it and press Left or Right for 10 pixels, Home or End for the
   * column's limits. A double click gives the column its own size back. Give
   * it a label, such as `aria-label="Resize Amount"`.
   */
  readonly resizeHandle: <Tag extends "div" | "span", R = never>(part: {
    readonly element: ContainerOf<Msg, Tag, R>
    readonly column: string
  }) => ContainerOf<Msg, Tag, R>
  readonly row: <Tag extends "tr" | "div" = "tr", R = never>(part: {
    readonly element: ContainerOf<Msg, Tag, R>
    readonly row: Row
  }) => ContainerOf<Msg, Tag, R>
  /**
   * The props and the `onEmit` for the kit's `CheckboxGroup`, in place of
   * `selectAll` and `selectRow`. Spread it into the call, then draw a kit
   * `Checkbox` with `parent: true` in the header and one with the row's id as
   * its `value` in each row. Throws without `rowId`.
   */
  readonly checkboxGroup: () => {
    readonly props: { readonly value: ReadonlyArray<string>; readonly allValues: ReadonlyArray<string> }
    readonly onEmit: { readonly Updated: (event: { readonly value: ReadonlyArray<string> }) => Msg }
  }
  /**
   * The current value and the change handler of a column's filter, in the
   * shape of the kit control that edits it. Spread each into the control's
   * call. An emptied control clears the filter. Each throws for a column
   * that isn't filterable or whose kind doesn't suit.
   *
   * - `textFilter`: for the kit's `Input`, on a `string` or `enum` column.
   * - `numberFilter`: for a `NumberField`, one for each bound of a `number`
   *   column.
   * - `dateFilter`: for a `DateField`, one for each bound of a `date`
   *   column. Days are the user's local days, and `to` includes its whole
   *   day.
   * - `optionsFilter`: for a `CheckboxGroup`, on an `enum` column: one
   *   member `Checkbox` for each of the column's `options`.
   * - `booleanFilter`: for a `Switch`, on a `boolean` column. On keeps the
   *   rows whose value is `value`, `true` when left out. Off keeps them all.
   */
  readonly textFilter: (column: string) => {
    readonly props: { readonly value: string }
    readonly onUpdate: (event: { readonly value: string }) => Msg
  }
  readonly numberFilter: (part: { readonly column: string; readonly bound: "min" | "max" }) => {
    readonly props: { readonly value: number | null }
    readonly onEmit: {
      readonly Updated: (event: { readonly value: number | null }) => Msg
      readonly Committed: () => undefined
    }
  }
  readonly dateFilter: (part: { readonly column: string; readonly bound: "from" | "to" }) => {
    readonly props: { readonly value: DateTime.Utc | null }
    readonly onEmit: { readonly Committed: (event: { readonly date: DateTime.Utc | null }) => Msg }
  }
  readonly optionsFilter: (column: string) => {
    readonly props: { readonly value: ReadonlyArray<string>; readonly allValues: ReadonlyArray<string> }
    readonly onEmit: { readonly Updated: (event: { readonly value: ReadonlyArray<string> }) => Msg }
  }
  readonly booleanFilter: (part: { readonly column: string; readonly value?: boolean }) => {
    readonly props: { readonly checked: boolean }
    readonly onToggle: (event: { readonly checked: boolean }) => Msg
  }
  /**
   * Which columns show, for a control that lets the user pick them. A column
   * that isn't `hideable` is listed as shown and can't be changed.
   *
   * - `menu`: for the kit's `Menu` with a `checkboxItem` for each column. Put
   *   `items` in its props and `Picked` in its `onEmit`, beside the open
   *   state, which is yours.
   * - `checkboxGroup`: for a `CheckboxGroup` with a member `Checkbox` for
   *   each column. Pass `disabled` to the ones in `locked`.
   */
  readonly columnVisibility: () => {
    readonly menu: {
      readonly items: ReadonlyArray<{
        readonly value: string
        readonly label: string
        readonly checked: boolean
        readonly disabled: boolean
      }>
      readonly Picked: (event: { readonly value: string; readonly checked?: boolean | undefined }) => Msg
    }
    readonly checkboxGroup: {
      readonly props: { readonly value: ReadonlyArray<string>; readonly allValues: ReadonlyArray<string> }
      readonly onEmit: { readonly Updated: (event: { readonly value: ReadonlyArray<string> }) => Msg }
      readonly locked: ReadonlyArray<string>
    }
  }
  /**
   * A column's actions for the kit's `Menu`: move it left or right, make it
   * narrower or wider, and put its width back. They do with one click or
   * tap what the drag handles do, for people who can't drag. An item is
   * disabled when it would do nothing. The values are `"left"`, `"right"`,
   * `"narrower"`, `"wider"` and `"reset"`; the labels are English defaults.
   */
  readonly columnMenu: (column: string) => {
    readonly items: ReadonlyArray<{ readonly value: ColumnAction; readonly label: string; readonly disabled: boolean }>
    readonly Picked: (event: { readonly value: string }) => Msg
  }
  /**
   * The drawn columns' order and what a move sends, for the kit's
   * `SortableList`: its `list` on the header row, an `item` on each header
   * cell and a `handle` inside it, with `orientation: "horizontal"`. Pass
   * `{ all: true }` for a list of every column, hidden ones too, such as
   * one in a settings panel.
   */
  readonly columnOrder: (part?: { readonly all?: boolean }) => {
    readonly props: { readonly items: ReadonlyArray<string> }
    readonly onEmit: (event: { readonly from: number; readonly to: number }) => Msg
  }
  readonly selectAll: <R = never>(part: { readonly element: InputOf<Msg, R> }) => InputOf<Msg, R>
  readonly selectRow: <R = never>(part: { readonly element: InputOf<Msg, R>; readonly row: Row }) => InputOf<Msg, R>
  /**
   * The search text and what an edit sends, for the kit's `Input`:
   * `Input(h, table.search()).attr("type", "search")`.
   */
  readonly search: () => {
    readonly props: { readonly value: string }
    readonly onUpdate: (event: { readonly value: string }) => Msg
  }
  readonly previousPage: <R = never>(part: { readonly element: ContainerOf<Msg, "button", R> }) => ContainerOf<Msg, "button", R>
  readonly nextPage: <R = never>(part: { readonly element: ContainerOf<Msg, "button", R> }) => ContainerOf<Msg, "button", R>
}

/**
 * A headless data table. Call it with the `rows`, the `columns`, the `state`
 * the app stores, an `onChange` that turns the next state into a message,
 * and a `view` that draws the table with the parts.
 *
 * **Details**
 *
 * - `rowId`: what identifies a row, such as its database id. Needed for the
 *   selection parts, and used to key each `row` so rows keep their DOM nodes
 *   when the order changes.
 * - `rowModel`: what works out the rows to show, `Table.rowModel` when left
 *   out. Pass one from `Table.makeRowModel()`, made outside the view, so a
 *   large table isn't filtered and sorted again on every draw.
 * - `subRows`: the rows a row holds, for a tree. `tree` then lists the lines
 *   to draw. Needs `rowId`. Filters, search and pages work on the top rows;
 *   sorting orders the sub-rows too.
 * - `onEdit`: what a finished edit sends. The rows are yours, so put the
 *   value in the row and keep `state`, which has the editor closed. Needs
 *   `rowId`. Without it no cell can be edited.
 * - `paginate`: `false` gives every matching row as `visible`, for a table
 *   that scrolls instead of turning pages. Draw it with the kit's
 *   `VirtualList` and `virtualList()`, so only the rows on screen exist.
 * - `facets`: a server's facets, from its `TableQuery.Page`, for a table
 *   that holds one page. `facet` then gives the server's numbers and counts
 *   nothing itself. A column the server sent no facet for has no counts.
 * - `onChange`: gets the whole next state. Store it and pass it back as
 *   `state`.
 *
 * `selectAll` stands for the rows on the current page. Rows selected on
 * other pages stay selected.
 *
 * A `selectRow` checkbox clicked with Shift held selects every row from the
 * one used last to the one clicked, among the rows on the page. Without a
 * row used last on this page, it selects the clicked row.
 */
export const DataTable = <Row, Msg, V>(options: {
  readonly rows: ReadonlyArray<Row>
  readonly columns: ReadonlyArray<Column<Row>>
  readonly state: TableState
  readonly rowId?: (row: Row) => string
  readonly rowModel?: (options: {
    readonly rows: ReadonlyArray<Row>
    readonly columns: ReadonlyArray<Column<Row>>
    readonly state: TableState
  }) => Table.RowModel<Row>
  readonly paginate?: boolean
  readonly facets?: Facets
  readonly subRows?: (row: Row) => ReadonlyArray<Row> | undefined
  readonly onEdit?: (edit: CellEdit) => Msg
  readonly onChange: (state: TableState) => Msg
  readonly view: (table: DataTableParts<Row, Msg>) => V
}): V => {
  const { columns, onChange, onEdit, rowId, rows, state, subRows } = options
  const paged = (options.rowModel ?? Table.rowModel)({ rows, columns, state })
  // Without pages every matching row is "on the page", so the selection
  // parts and the page's numbers stand for all of them.
  const model = options.paginate === false
    ? {
      ...paged,
      visible: paged.matching,
      page: Pagination.info({
        pagination: { pageIndex: 0, pageSize: Math.max(1, paged.matching.length) },
        rowCount: paged.matching.length
      })
    }
    : paged
  const rowCount = model.page.rowCount
  // The row model gets `columns` as given, so a remembering one sees the same
  // array on every draw. Only what is drawn follows the order.
  const inOrder = Ordering.ordered({ columns, order: state.columnOrder })
  const drawn = Pinning.arrange({
    columns: Visibility.visible({ columns: inOrder, hidden: state.hiddenColumns }),
    pinned: state.pinnedColumns
  })
  const placeOf = (column: string) =>
    Pinning.placeOf({ columns: drawn, pinned: state.pinnedColumns, sizes: state.columnSizes, column })

  const sizeOf = (column: Column<Row>) => Sizing.sizeOf({ sizes: state.columnSizes, column })
  const columnOf = (part: string, id: string): Column<Row> => {
    const column = columns.find((column) => column.id === id)
    if (column === undefined) throw new Error(`DataTable: ${part} names "${id}", which isn't in columns`)
    return column
  }
  // A column that brings its own `test` takes any filter.
  const filterColumn = (part: string, id: string, kinds: ReadonlyArray<ColumnKind>): Column<Row> => {
    const column = columnOf(part, id)
    if (!column.filterable) throw new Error(`DataTable: ${part} names "${id}", which isn't filterable`)
    if (column.test === undefined && !kinds.includes(column.kind)) {
      throw new Error(`DataTable: ${part} names "${id}", a ${column.kind} column. It needs ${kinds.join(" or ")}`)
    }
    return column
  }
  const changeFilter = (column: string, filter: Filter | undefined): Msg =>
    onChange(filter === undefined ? Table.clearFilter({ state, column }) : Table.setFilter({ state, filter }))
  const idOf = (part: string, row: Row): string => {
    if (rowId === undefined) throw new Error(`DataTable: ${part} needs rowId`)
    return rowId(row)
  }
  // A cell whose control hands over a whole value: what it holds now, and
  // `keep`, which sends a value the column's Schema accepts to `onEdit`.
  const editOf = (part: string, cell: CellOf<Row>, kind: ColumnKind) => {
    const column = columnOf(part, cell.column)
    if (column.kind !== kind) {
      throw new Error(`DataTable: ${part} is for a column of kind ${kind}, and "${cell.column}" is ${column.kind}`)
    }
    const canEdit = onEdit !== undefined && rowId !== undefined && column.editable
    const { editing: _, ...closed } = state
    const value = column.value(cell.row)
    return {
      column,
      canEdit,
      closed,
      value,
      id: rowId === undefined ? "" : rowId(cell.row),
      keep: (next: unknown): Msg => {
        if (onEdit === undefined || rowId === undefined || !column.editable) return onChange(state)
        const result = Editing.check({ column, value: next })
        return result._tag === "Invalid" || Object.is(result.value, value)
          ? onChange(closed)
          : onEdit({ rowId: rowId(cell.row), column: cell.column, value: result.value, state: closed })
      }
    }
  }
  const editor: DataTableParts<Row, Msg>["editor"] = ({ column, row }) => {
    const canEdit = onEdit !== undefined && rowId !== undefined && columnOf("editor", column).editable
    const editing = canEdit ? Editing.of({ editing: state.editing, row: rowId(row), column }) : undefined
    if (editing === undefined) {
      const value = Editing.draftOf({ column: columnOf("editor", column), row })
      return {
        canEdit,
        editing: false,
        draft: value,
        error: undefined,
        field: { _tag: "NotValidated", value, empty: value === "", required: false }
      }
    }
    const result = Editing.validate({ column: columnOf("editor", column), draft: editing.draft })
    const shared = { value: editing.draft, empty: editing.draft === "", required: false }
    return {
      canEdit,
      editing: true,
      draft: editing.draft,
      error: result._tag === "Invalid" ? result.errors[0] : undefined,
      field: result._tag === "Invalid"
        ? { _tag: "Invalid", ...shared, errors: result.errors }
        : { _tag: "Valid", ...shared }
    }
  }
  const isExpanded = (row: Row) =>
    rowId !== undefined && Expanding.isExpanded({ expanded: state.expanded, id: rowId(row) })
  const sortOf = (column: string) => Sorting.directionOf({ sorting: state.sorting, column })
  const pageIds = rowId === undefined ? [] : model.visible.map(rowId)
  const selection = Selection.stateOf({ selection: state.selection, ids: pageIds })
  const isSelected = (row: Row) =>
    rowId !== undefined && Selection.isSelected({ selection: state.selection, id: rowId(row) })

  return options.view({
    ...model,
    columns: drawn,
    allColumns: inOrder,
    state,
    selection,
    sortOf,
    isSelected,
    grouped: state.grouping.length === 0 ? [] : Grouping.flatten({
      groups: Grouping.group({ rows: model.matching, columns, grouping: state.grouping }),
      expanded: state.expanded
    }),
    editor,
    editButton: ({ column, element, row }) => {
      const cell = editor({ row, column })
      return element.forward((node) => {
        claim("editButton", node.handlers, "click")
        const button = node.attrs({ type: "button", "data-disabled": cell.canEdit ? undefined : "" }).disabled(
          !cell.canEdit
        )
        return cell.canEdit
          ? button.on("click", () =>
            onChange({
              ...state,
              editing: { row: idOf("editButton", row), column, draft: Editing.draftOf({ column: columnOf("editor", column), row }) }
            }))
          : button
      })
    },
    startEdit: ({ column, row }) => {
      const kind = columnOf("startEdit", column).kind
      return editor({ row, column }).canEdit && (kind === "string" || kind === "number" || kind === "enum")
        ? onChange({
          ...state,
          editing: { row: idOf("startEdit", row), column, draft: Editing.draftOf({ column: columnOf("startEdit", column), row }) }
        })
        : undefined
    },
    edit: ({ column, row }) => ({
      props: { value: editor({ row, column }).draft },
      onUpdate: ({ value }) => onChange({ ...state, editing: { row: idOf("edit", row), column, draft: value } })
    }),
    editNumber: ({ column, row }) => {
      if (columnOf("editNumber", column).kind !== "number") {
        throw new Error(`DataTable: editNumber is for a number column, and "${column}" isn't one`)
      }
      const draft = editor({ row, column }).draft
      const value = draft.trim() === "" ? Number.NaN : Number(draft)
      return {
        props: { value: Number.isNaN(value) ? null : value },
        onEmit: {
          Updated: ({ value }) =>
            onChange({
              ...state,
              editing: { row: idOf("editNumber", row), column, draft: value === null ? "" : String(value) }
            }),
          Committed: () => undefined
        }
      }
    },
    editSelect: ({ column, row }) => {
      const cell = editOf("editSelect", { row, column }, "enum")
      return {
        props: {
          open: cell.canEdit && Editing.of({ editing: state.editing, row: cell.id, column }) !== undefined,
          value: typeof cell.value === "string" ? cell.value : null,
          items: cell.column.options.map((option) => ({ value: option, label: option })),
          disabled: !cell.canEdit
        },
        onEmit: {
          RequestedOpen: () =>
            onChange(cell.canEdit ? { ...state, editing: { row: cell.id, column, draft: String(cell.value ?? "") } } : state),
          RequestedClose: () => onChange(cell.closed),
          Picked: ({ value }) => cell.keep(value),
          Settled: () => undefined
        }
      }
    },
    editToggle: ({ column, row }) => {
      const cell = editOf("editToggle", { row, column }, "boolean")
      return {
        props: { checked: cell.value === true, disabled: !cell.canEdit },
        onToggle: ({ checked }) => cell.keep(checked)
      }
    },
    editDate: ({ column, row }) => {
      const cell = editOf("editDate", { row, column }, "date")
      const time = cell.value instanceof Date ? cell.value.getTime() : undefined
      return {
        props: { value: time === undefined ? null : dayOf(time), disabled: !cell.canEdit },
        onEmit: {
          Committed: ({ date }) => {
            if (date === null) return onChange(state)
            const next = timeOf({ date, end: false })
            // The same day keeps the time the cell had.
            return time !== undefined && dayOf(time).epochMilliseconds === date.epochMilliseconds
              ? onChange(cell.closed)
              : cell.keep(new Date(next))
          }
        }
      }
    },
    editInput: ({ column, element, row }) => {
      const cell = editor({ row, column })
      const id = idOf("editInput", row)
      const { editing: _, ...closed } = state
      return element.forward((node) => {
        claim("editInput", node.handlers, "keydown")
        return node.attr("aria-invalid", cell.error === undefined ? undefined : "true").on("keydown", ({ key }) => {
          if (key === "Escape") return onChange(closed)
          if (key !== "Enter" || onEdit === undefined) return undefined
          const result = Editing.validate({ column: columnOf("editor", column), draft: cell.draft })
          if (result._tag === "Invalid") return undefined
          return Object.is(result.value, columnOf("editor", column).value(row))
            ? onChange(closed)
            : onEdit({ rowId: id, column, value: result.value, state: closed })
          // Cancelled, so that an Enter that closes the editor doesn't go on to
          // press whatever takes focus next, such as the cell's edit button.
        }, { preventDefault: true })
      })
    },
    tree: subRows === undefined ? [] : Tree.flatten({
      rows: model.visible,
      subRows,
      rowId: (row) => idOf("subRows", row),
      expanded: state.expanded,
      order: (below) => Sorting.sort({ rows: below, columns, sorting: state.sorting }),
      // A top row's place counts the rows on the pages before this one.
      offset: options.paginate === false ? 0 : model.page.from - 1,
      total: model.page.rowCount
    }),
    treeRow: ({ element, entry }) =>
      (rowId === undefined ? element : element.key(rowId(entry.row)))
        .forward((node) =>
          node.attrs({
            "aria-level": String(entry.depth + 1),
            "aria-posinset": String(entry.position),
            "aria-setsize": String(entry.size),
            "aria-expanded": entry.hasSubRows ? (entry.open ? "true" : "false") : undefined,
            "data-selected": isSelected(entry.row) ? "" : undefined,
            "data-expanded": entry.open ? "" : undefined
          })
        ),
    toggleSubRows: (row) => {
      const id = idOf("toggleSubRows", row)
      return (subRows?.(row) ?? []).length === 0
        ? undefined
        : onChange({
          ...state,
          expanded: Expanding.set({ expanded: state.expanded, id, open: !state.expanded.includes(id) })
        })
    },
    expandButton: ({ element, row }) => {
      const id = idOf("expandButton", row)
      const has = (subRows?.(row) ?? []).length > 0
      const open = has && state.expanded.includes(id)
      return element.forward((node) => {
        claim("expandButton", node.handlers, "click")
        const button = node
          .attrs({
            type: "button",
            "aria-expanded": has ? (open ? "true" : "false") : undefined,
            "data-panel-open": open ? "" : undefined,
            "data-disabled": has ? undefined : ""
          })
          .disabled(!has)
        return has
          ? button.on("click", () =>
            onChange({ ...state, expanded: Expanding.set({ expanded: state.expanded, id, open: !open }) }))
          : button
      })
    },
    groupButton: ({ element, group }) => {
      const open = state.expanded.includes(group.id)
      return element.forward((node) => {
        claim("groupButton", node.handlers, "click")
        return node
          .attrs({ type: "button", "aria-expanded": open ? "true" : "false", "data-panel-open": open ? "" : undefined })
          .on("click", () =>
            onChange({ ...state, expanded: Expanding.set({ expanded: state.expanded, id: group.id, open: !open }) }))
      })
    },
    groupToggle: ({ column: id }) => {
      const column = columnOf("groupToggle", id)
      return {
        props: { pressed: column.groupable && state.grouping.includes(id), disabled: !column.groupable },
        onToggle: ({ pressed }) =>
          onChange({ ...state, grouping: Grouping.set({ grouping: state.grouping, column: id, grouped: pressed }) })
      }
    },
    aggregateOf: ({ column, how, rows: among }) =>
      Aggregation.aggregate({ rows: among ?? model.matching, column: columnOf("aggregateOf", column), how }),
    isExpanded,
    expander: (row) => {
      const id = idOf("expander", row)
      return {
        props: { open: Expanding.isExpanded({ expanded: state.expanded, id }) },
        onEmit: {
          Toggled: ({ open }) => onChange({ ...state, expanded: Expanding.set({ expanded: state.expanded, id, open }) }),
          Settled: () => undefined
        }
      }
    },
    columnHeader: ({ column, element }) => {
      const direction = sortOf(columnOf("columnHeader", column).id)
      return element.forward((node) =>
        node.attrs({
          // A `<div>` header, in a grid drawn without table elements, has no `scope`.
          scope: node.tag === "th" ? "col" : undefined,
          "aria-sort": direction === undefined ? undefined : direction === "asc" ? "ascending" : "descending",
          "data-sort": direction,
          "data-pinned": placeOf(column)?.side
        })
      )
    },
    headerGroups: Headers.groups(drawn),
    headerGroup: ({ element, group }) =>
      element.forward((node) => node.attrs({ scope: "colgroup", colspan: String(group.span) })),
    sortButton: ({ column, element }) => {
      const { id, sortable } = columnOf("sortButton", column)
      return element.forward((node) => {
        claim("sortButton", node.handlers, "click")
        return node
          .attrs({ type: "button", "data-sort": sortOf(id), "data-disabled": sortable ? undefined : "" })
          .disabled(!sortable)
          .on("click", ({ shift }) => onChange(Table.toggleSort({ state, column: id, multi: shift })))
      })
    },
    pinOf: (column) => placeOf(columnOf("pinOf", column).id),
    pinToggle: ({ column: id, side = "left" }) => {
      const column = columnOf("pinToggle", id)
      return {
        props: { pressed: placeOf(id)?.side === side, disabled: !column.pinnable },
        onToggle: ({ pressed }) =>
          onChange({
            ...state,
            pinnedColumns: Pinning.pin({ pinned: state.pinnedColumns, column: id, side: pressed ? side : undefined })
          })
      }
    },
    virtualList: ({ rowHeight }) => ({
      props: {
        count: model.visible.length,
        itemSize: rowHeight,
        measure: false,
        // The header row is row 1 of the table.
        setSize: model.visible.length + 1,
        firstPosition: 2
      }
    }),
    virtualGrid: ({ rowHeight }) => {
      const sizes = drawn.map(sizeOf)
      return {
        props: {
          // The header row is row 1 of the table.
          rows: { count: model.visible.length, size: rowHeight, setSize: model.visible.length + 1, firstPosition: 2 },
          // `sizes` decides each width. `size` is what the kit asks for besides.
          columns: { count: drawn.length, size: sizes[0] ?? 0, sizes }
        }
      }
    },
    facet: (id) => {
      const column = columnOf("facet", id)
      // A table that holds one page can't count: the server did, over all its rows.
      if (options.facets !== undefined) {
        const facet = options.facets[column.id]
        return { counts: facet?.counts ?? [], range: facet?.range }
      }
      const among = Faceting.rowsFor({ rows, columns, filters: state.filters, search: state.search, column: id })
      return { counts: Faceting.counts({ rows: among, column }), range: Faceting.range({ rows: among, column }) }
    },
    sizeOf: (column) => sizeOf(columnOf("sizeOf", column)),
    totalSize: Sizing.total({ sizes: state.columnSizes, columns: drawn }),
    resizeHandle: ({ column: id, element }) => {
      const column = columnOf("resizeHandle", id)
      const size = sizeOf(column)
      const drag = state.resizing?.column === id ? state.resizing : undefined
      const resize = (next: number) =>
        onChange({ ...state, columnSizes: Sizing.set({ sizes: state.columnSizes, column, size: next }) })
      // How the drag ends: at the size it reached, or back where it started.
      const end = (next: number) => {
        const { resizing: _, ...rest } = state
        return onChange({ ...rest, columnSizes: Sizing.set({ sizes: state.columnSizes, column, size: next }) })
      }
      const keys: Readonly<Record<string, number>> = {
        ArrowLeft: size - resizeStep,
        ArrowRight: size + resizeStep,
        Home: column.minSize,
        End: column.maxSize
      }
      return element.forward((node) => {
        ;["pointerdown", "pointermove", "pointerup", "pointercancel", "keydown", "dblclick"]
          .forEach((event) => claim("resizeHandle", node.handlers, event))
        const handle = node
          .attrs({
            role: "slider",
            tabindex: column.resizable ? "0" : undefined,
            "aria-orientation": "horizontal",
            "aria-valuenow": String(size),
            "aria-valuemin": String(column.minSize),
            "aria-valuemax": String(column.maxSize),
            "aria-disabled": column.resizable ? undefined : "true",
            "data-resizing": drag === undefined ? undefined : "",
            "data-disabled": column.resizable ? undefined : ""
          })
          // Without this a touch drag scrolls the page and the browser cancels it.
          .style({ touchAction: "none" })
        if (!column.resizable) return handle
        return handle
          .on(
            "pointerdown",
            ({ button, x }) =>
              button === 0 ? onChange({ ...state, resizing: { column: id, startX: x, startSize: size } }) : undefined,
            // The handle keeps the pointer, so the drag goes on outside it.
            { capturePointer: true }
          )
          .on("pointermove", ({ x }) => drag === undefined ? undefined : resize(drag.startSize + x - drag.startX))
          .on("pointerup", () => drag === undefined ? undefined : end(size))
          .on("pointercancel", () => drag === undefined ? undefined : end(drag.startSize))
          .on("keydown", ({ key }) => keys[key] === undefined ? undefined : resize(keys[key]), { preventDefault: true })
          .on("dblclick", () => onChange({ ...state, columnSizes: Sizing.reset({ sizes: state.columnSizes, column: id }) }))
      })
    },
    row: ({ element, row }) =>
      (rowId === undefined ? element : element.key(rowId(row)))
        .forward((node) =>
          node.attrs({
            "data-selected": isSelected(row) ? "" : undefined,
            "data-expanded": isExpanded(row) ? "" : undefined
          })
        ),
    checkboxGroup: () => {
      if (rowId === undefined) throw new Error("DataTable: checkboxGroup needs rowId")
      return {
        // The group only knows the page: it gets the page's ids and which of
        // them are selected, and what it reports is merged back so rows
        // selected on other pages stay.
        props: { value: pageIds.filter((id) => state.selection.includes(id)), allValues: pageIds },
        onEmit: {
          Updated: ({ value }) =>
            onChange({
              ...state,
              selection: Selection.replaceIn({ selection: state.selection, ids: pageIds, selected: value })
            })
        }
      }
    },
    textFilter: (column) => {
      const { id } = filterColumn("textFilter", column, ["string", "enum"])
      const current = Filtering.of({ filters: state.filters, column: id })
      return {
        props: { value: current?._tag === "Text" ? current.contains : "" },
        onUpdate: ({ value }) => changeFilter(id, value === "" ? undefined : { _tag: "Text", column: id, contains: value })
      }
    },
    numberFilter: ({ bound, column }) => {
      const { id } = filterColumn("numberFilter", column, ["number"])
      const current = Filtering.of({ filters: state.filters, column: id })
      const range = current?._tag === "NumberRange" ? current : undefined
      const other = bound === "min" ? "max" : "min"
      return {
        props: { value: range?.[bound] ?? null },
        onEmit: {
          Updated: ({ value }) =>
            changeFilter(
              id,
              value === null && range?.[other] === undefined ? undefined : {
                _tag: "NumberRange",
                column: id,
                ...(range?.[other] === undefined ? {} : { [other]: range[other] }),
                ...(value === null ? {} : { [bound]: value })
              }
            ),
          Committed: () => undefined
        }
      }
    },
    dateFilter: ({ bound, column }) => {
      const { id } = filterColumn("dateFilter", column, ["date"])
      const current = Filtering.of({ filters: state.filters, column: id })
      const range = current?._tag === "DateRange" ? current : undefined
      const other = bound === "from" ? "to" : "from"
      const time = range?.[bound]
      return {
        props: { value: time === undefined ? null : dayOf(time) },
        onEmit: {
          Committed: ({ date }) =>
            changeFilter(
              id,
              date === null && range?.[other] === undefined ? undefined : {
                _tag: "DateRange",
                column: id,
                ...(range?.[other] === undefined ? {} : { [other]: range[other] }),
                ...(date === null ? {} : { [bound]: timeOf({ date, end: bound === "to" }) })
              }
            )
        }
      }
    },
    optionsFilter: (column) => {
      const { id, options: allValues } = filterColumn("optionsFilter", column, ["enum"])
      const current = Filtering.of({ filters: state.filters, column: id })
      return {
        props: { value: current?._tag === "OneOf" ? current.values : [], allValues },
        onEmit: {
          Updated: ({ value }) =>
            changeFilter(id, value.length === 0 ? undefined : { _tag: "OneOf", column: id, values: value })
        }
      }
    },
    booleanFilter: ({ column, value = true }) => {
      const { id } = filterColumn("booleanFilter", column, ["boolean"])
      const current = Filtering.of({ filters: state.filters, column: id })
      return {
        props: { checked: current?._tag === "Boolean" && current.value === value },
        onToggle: ({ checked }) => changeFilter(id, checked ? { _tag: "Boolean", column: id, value } : undefined)
      }
    },
    columnMenu: (id) => {
      const column = columnOf("columnMenu", id)
      const side = (entry: Column<Row>) => Pinning.sideOf({ pinned: state.pinnedColumns, column: entry })
      // A column moves among the ones drawn in its own part of the table: pinned left, pinned right or neither.
      const beside = drawn.filter((entry) => side(entry) === side(column))
      const at = beside.findIndex((entry) => entry.id === id)
      const size = sizeOf(column)
      const moveTo = (target: Column<Row> | undefined) =>
        target === undefined ? state : {
          ...state,
          columnOrder: Ordering.move({ ids: inOrder.map((entry) => entry.id), column: id, to: target.id })
        }
      const sized = (next: number) => ({
        ...state,
        columnSizes: Sizing.set({ sizes: state.columnSizes, column, size: next })
      })
      const actions: Record<ColumnAction, { readonly label: string; readonly disabled: boolean; readonly next: () => TableState }> = {
        left: { label: "Move left", disabled: at <= 0, next: () => moveTo(beside[at - 1]) },
        right: { label: "Move right", disabled: at === -1 || at >= beside.length - 1, next: () => moveTo(beside[at + 1]) },
        narrower: {
          label: "Narrower",
          disabled: !column.resizable || size <= column.minSize,
          next: () => sized(size - menuResizeStep)
        },
        wider: {
          label: "Wider",
          disabled: !column.resizable || size >= column.maxSize,
          next: () => sized(size + menuResizeStep)
        },
        reset: {
          label: "Reset width",
          disabled: state.columnSizes[id] === undefined,
          next: () => ({ ...state, columnSizes: Sizing.reset({ sizes: state.columnSizes, column: id }) })
        }
      }
      return {
        items: columnActions.map((value) => ({ value, label: actions[value].label, disabled: actions[value].disabled })),
        Picked: ({ value }) => {
          const action = columnActions.find((entry) => entry === value)
          return onChange(action === undefined || actions[action].disabled ? state : actions[action].next())
        }
      }
    },
    columnOrder: (part) => {
      const items = (part?.all === true ? inOrder : drawn).map((column) => column.id)
      return {
        props: { items },
        onEmit: ({ from, to }) => {
          const column = items[from]
          const target = items[to]
          return onChange(
            column === undefined || target === undefined ? state : {
              ...state,
              columnOrder: Ordering.move({ ids: inOrder.map((entry) => entry.id), column, to: target })
            }
          )
        }
      }
    },
    columnVisibility: () => {
      const shown = (column: Column<Row>) => Visibility.isVisible({ hidden: state.hiddenColumns, column })
      const hideable = columns.filter((column) => column.hideable).map((column) => column.id)
      return {
        menu: {
          items: inOrder.map((column) => ({
            value: column.id,
            label: column.header,
            checked: shown(column),
            disabled: !column.hideable
          })),
          Picked: ({ checked, value }) =>
            onChange({
              ...state,
              hiddenColumns: checked === undefined
                ? Visibility.toggle({ hidden: state.hiddenColumns, column: value })
                : Visibility.set({ hidden: state.hiddenColumns, column: value, visible: checked })
            })
        },
        checkboxGroup: {
          props: { value: inOrder.filter(shown).map((column) => column.id), allValues: inOrder.map((column) => column.id) },
          onEmit: {
            // The group reports the columns to show. Hidden ones it doesn't
            // list, such as a column removed since, stay in the state.
            Updated: ({ value }) =>
              onChange({
                ...state,
                hiddenColumns: [
                  ...state.hiddenColumns.filter((id) => !hideable.includes(id)),
                  ...hideable.filter((id) => !value.includes(id))
                ]
              })
          },
          locked: columns.filter((column) => !column.hideable).map((column) => column.id)
        }
      }
    },
    selectAll: ({ element }) => {
      if (rowId === undefined) throw new Error("DataTable: selectAll needs rowId")
      return element.forward((node) => {
        claim("selectAll", node.handlers, "change")
        return node
          .attrs({ type: "checkbox", "aria-checked": selection === "some" ? "mixed" : undefined })
          .checked(selection === "all")
          .prop("indeterminate", selection === "some")
          .disabled(pageIds.length === 0)
          .on("change", () =>
            onChange({ ...state, selection: Selection.toggleAll({ selection: state.selection, ids: pageIds }) }))
      })
    },
    selectRow: ({ element, row }) => {
      const id = idOf("selectRow", row)
      return element.forward((node) => {
        claim("selectRow", node.handlers, "click")
        return node
          .attrs({ type: "checkbox" })
          .checked(Selection.isSelected({ selection: state.selection, id }))
          // A click, not a change: only a click says whether Shift was held.
          // Space on the checkbox arrives as a click too.
          .on("click", ({ shift }) =>
            onChange({
              ...state,
              selectionAnchor: id,
              selection: shift && state.selectionAnchor !== undefined
                ? Selection.range({ selection: state.selection, ids: pageIds, from: state.selectionAnchor, to: id })
                : Selection.toggle({ selection: state.selection, id })
            }))
      })
    },
    search: () => ({
      props: { value: state.search },
      onUpdate: ({ value }) => onChange(Table.setSearch({ state, search: value }))
    }),
    previousPage: ({ element }) =>
      element.forward((node) => {
        claim("previousPage", node.handlers, "click")
        return node
          .attrs({ type: "button", "data-disabled": model.page.hasPrevious ? undefined : "" })
          .disabled(!model.page.hasPrevious)
          .on("click", () =>
            onChange({ ...state, pagination: Pagination.previous({ pagination: state.pagination, rowCount }) }))
      }),
    nextPage: ({ element }) =>
      element.forward((node) => {
        claim("nextPage", node.handlers, "click")
        return node
          .attrs({ type: "button", "data-disabled": model.page.hasNext ? undefined : "" })
          .disabled(!model.page.hasNext)
          .on("click", () =>
            onChange({ ...state, pagination: Pagination.next({ pagination: state.pagination, rowCount }) }))
      })
  })
}

// A part sets one handler. One of the consumer's own on the same event would
// be replaced without a word, so it throws instead, as the kit's parts do.
// How far one press of Left or Right moves a column's edge, in pixels.
const resizeStep = 10

// A menu item changes the width by more than a key press does: it takes a click each time.
const menuResizeStep = 40

const columnActions = ["left", "right", "narrower", "wider", "reset"] as const

/** What a column's menu can do. */
export type ColumnAction = (typeof columnActions)[number]

/**
 * A finished edit: the row's id, the column's id, the value the column's
 * Schema accepted, and the table state with the editor closed.
 */
export interface CellEdit {
  readonly rowId: string
  readonly column: string
  readonly value: unknown
  readonly state: TableState
}

/** A cell: a row and a column's id. */
export interface CellOf<Row> {
  readonly row: Row
  readonly column: string
}

const claim = (part: string, handlers: object, event: string): void => {
  if ((handlers as Record<string, unknown>)[event] !== undefined) {
    throw new Error(`DataTable: the element already handles ${event}, which ${part} would replace`)
  }
}

// A filter keeps a time, and the kit's DateField a day as midnight UTC. The
// day shown is the time's local day, so it matches the dates a user reads in
// the table.
const dayOf = (time: number): DateTime.Utc => {
  const local = new Date(time)
  return DateTime.makeUnsafe(Date.UTC(local.getFullYear(), local.getMonth(), local.getDate()))
}

// The first moment of the day in local time, or the last one with `end`.
const timeOf = (options: { readonly date: DateTime.Utc; readonly end: boolean }): number => {
  const { day, month, year } = DateTime.toPartsUtc(options.date)
  return options.end ? new Date(year, month - 1, day + 1).getTime() - 1 : new Date(year, month - 1, day).getTime()
}
