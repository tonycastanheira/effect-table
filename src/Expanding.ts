/**
 * Rows opened to show more below them, such as an invoice's lines.
 *
 * The state keeps the ids of the open rows. What an open row shows is the
 * view's: the table only says which rows are open.
 */

/** Whether a row is open. */
export const isExpanded = (options: {
  readonly expanded: ReadonlyArray<string>
  readonly id: string
}): boolean => options.expanded.includes(options.id)

/** The open rows after one is opened or closed. */
export const set = (options: {
  readonly expanded: ReadonlyArray<string>
  readonly id: string
  readonly open: boolean
}): ReadonlyArray<string> =>
  options.open
    ? options.expanded.includes(options.id) ? options.expanded : [...options.expanded, options.id]
    : options.expanded.filter((id) => id !== options.id)

/** The open rows after one is switched: closed when open, open when closed. */
export const toggle = (options: {
  readonly expanded: ReadonlyArray<string>
  readonly id: string
}): ReadonlyArray<string> => set({ ...options, open: !options.expanded.includes(options.id) })
