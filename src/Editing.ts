/**
 * Editing one cell at a time: the text being typed is a draft in the table
 * state, and it is checked against the column's Schema before it is kept.
 *
 * The rows are the consumer's, so nothing here changes one: `validate` says
 * whether the draft is a value the column accepts, and the UI hands that
 * value over.
 */
import { Cause, Exit, Schema } from "effect"
import type { Column } from "./Column.ts"
import type { Editing } from "./TableState.ts"

/** What `validate` finds: the value to keep, or why the draft can't be kept. */
export type Result =
  | { readonly _tag: "Valid"; readonly value: unknown }
  | { readonly _tag: "Invalid"; readonly errors: readonly [string, ...Array<string>] }

/** The text a cell's editor starts with: the cell's value as text. */
export const draftOf = <Row>(options: { readonly column: Column<Row>; readonly row: Row }): string => {
  const value = options.column.value(options.row)
  return value === undefined || value === null ? "" : String(value)
}

/** The cell being edited, when it is this row's cell of this column. */
export const of = (options: {
  readonly editing: Editing | undefined
  readonly row: string
  readonly column: string
}): Editing | undefined =>
  options.editing?.row === options.row && options.editing.column === options.column ? options.editing : undefined

const notANumber = "Enter a number"

/**
 * Checks a draft against the column's Schema. A number column reads the
 * draft as a number first. The messages are the Schema's own, so a check
 * with a `message` annotation says what its author wrote.
 */
export const validate = <Row>(options: { readonly column: Column<Row>; readonly draft: string }): Result => {
  const { column, draft } = options
  const value = column.kind === "number" ? (draft.trim() === "" ? Number.NaN : Number(draft)) : draft
  if (typeof value === "number" && Number.isNaN(value)) return { _tag: "Invalid", errors: [notANumber] }
  return check({ column, value })
}

/**
 * Checks a value against the column's Schema: one a control hands over
 * whole, such as a picked option, a switch's yes or no, or a date.
 */
export const check = <Row>(options: { readonly column: Column<Row>; readonly value: unknown }): Result => {
  const { column, value } = options
  if (column.schema === undefined) return { _tag: "Valid", value }
  const exit = Schema.decodeUnknownExit(Schema.toType(column.schema) as Schema.Codec<unknown>)(value)
  if (Exit.isSuccess(exit)) return { _tag: "Valid", value }
  const error = Cause.squash(exit.cause)
  return { _tag: "Invalid", errors: [error instanceof Error ? error.message : String(error)] }
}
