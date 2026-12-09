/**
 * Row selection: which rows are selected, and changing that when a row's
 * checkbox or the header's checkbox is pressed.
 *
 * The selection is a list of row ids, not row positions, so it stays right
 * when the table is sorted, filtered or paged. The table doesn't know what
 * identifies a row, so the functions that read rows take a `rowId`.
 *
 * All are pure functions.
 */

/**
 * Whether the rows in view are all selected, partly selected, or not at all.
 * A header checkbox reads it: `"some"` is its mixed state.
 */
export type SelectionState = "all" | "some" | "none"

/**
 * Whether a row is selected.
 */
export const isSelected = (options: {
  readonly selection: ReadonlyArray<string>
  readonly id: string
}): boolean => options.selection.includes(options.id)

/**
 * The selection after a row's checkbox is pressed: the row is added last, or
 * removed if it was selected.
 */
export const toggle = (options: {
  readonly selection: ReadonlyArray<string>
  readonly id: string
}): ReadonlyArray<string> =>
  isSelected(options)
    ? options.selection.filter((id) => id !== options.id)
    : [...options.selection, options.id]

/**
 * How much of `ids` is selected. `ids` are the rows the header checkbox
 * stands for: the current page, or every row that passes the filters.
 * `"none"` when `ids` is empty.
 */
export const stateOf = (options: {
  readonly selection: ReadonlyArray<string>
  readonly ids: ReadonlyArray<string>
}): SelectionState => {
  const selected = options.ids.filter((id) => options.selection.includes(id)).length
  return selected === 0 ? "none" : selected === options.ids.length ? "all" : "some"
}

/**
 * The selection after the header checkbox is pressed. When every row in
 * `ids` is selected, they are all removed. Otherwise the ones missing are
 * added. Selected rows outside `ids`, such as those on other pages, stay.
 */
export const toggleAll = (options: {
  readonly selection: ReadonlyArray<string>
  readonly ids: ReadonlyArray<string>
}): ReadonlyArray<string> =>
  stateOf(options) === "all"
    ? options.selection.filter((id) => !options.ids.includes(id))
    : [...options.selection, ...options.ids.filter((id) => !options.selection.includes(id))]

/**
 * The selection with every row from `from` to `to` added, in whichever order
 * the two come in `ids`. Rows already selected stay. With a `from` or a `to`
 * that isn't in `ids`, only `to` is added.
 *
 * For a Shift-click: `from` is the row used last, `to` the one clicked, and
 * `ids` the rows in view, in the order shown.
 */
export const range = (options: {
  readonly selection: ReadonlyArray<string>
  readonly ids: ReadonlyArray<string>
  readonly from: string
  readonly to: string
}): ReadonlyArray<string> => {
  const from = options.ids.indexOf(options.from)
  const to = options.ids.indexOf(options.to)
  const between = from === -1 || to === -1
    ? [options.to]
    : options.ids.slice(Math.min(from, to), Math.max(from, to) + 1)
  return [...options.selection, ...between.filter((id) => !options.selection.includes(id))]
}

/**
 * The selection after the rows in view are set to `selected`: of `ids`, only
 * the ones in `selected` stay selected. Selected rows outside `ids`, such as
 * those on other pages, stay.
 *
 * For a control that owns the checkboxes of the rows in view and reports the
 * ticked ones, as the Effect UI kit's `CheckboxGroup` does.
 */
export const replaceIn = (options: {
  readonly selection: ReadonlyArray<string>
  readonly ids: ReadonlyArray<string>
  readonly selected: ReadonlyArray<string>
}): ReadonlyArray<string> => [
  ...options.selection.filter((id) => !options.ids.includes(id)),
  ...options.ids.filter((id) => options.selected.includes(id))
]

/**
 * Returns the selected rows, in the order of `rows`. A selected id with no
 * row, such as one for a row deleted since, is left out.
 */
export const selected = <Row>(options: {
  readonly rows: ReadonlyArray<Row>
  readonly selection: ReadonlyArray<string>
  readonly rowId: (row: Row) => string
}): ReadonlyArray<Row> => options.rows.filter((row) => options.selection.includes(options.rowId(row)))
