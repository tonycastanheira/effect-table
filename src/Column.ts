/**
 * Column definitions: what a table shows for each row, and what kind of value
 * each column holds.
 *
 * `fromStruct` reads the columns off a `Schema.Struct`, so a row type that is
 * already a Schema needs no second description. `make` defines one column by
 * hand, for a value worked out from the row.
 *
 * A column's `kind` picks its sort order and the filters that suit it. A
 * column can also bring its own order and its own filter test.
 */
import type { Aggregate } from "./Aggregation.ts"
import type { Schema } from "effect"
import { SchemaAST } from "effect"
import type { Filter } from "./TableState.ts"

/**
 * The kind of value a column holds.
 *
 * - `string`, `number`, `boolean`, `date`: the field's type, optional or
 *   nullable or not.
 * - `enum`: a fixed set of strings, listed in the column's `options`.
 * - `other`: anything else, such as an array or a nested struct.
 */
export type ColumnKind = "string" | "number" | "boolean" | "date" | "enum" | "other"

/**
 * What a column can be told beyond its id and its value. Every field is
 * optional: `make` and `fromStruct` fill in the rest.
 *
 * - `header`: the header's text. A readable form of the id when left out.
 * - `sortable`: whether the column can be sorted. On by default for every
 *   kind but `other`, and for any column with a `compare`.
 * - `filterable`: whether the column can be filtered. On by default for
 *   every kind but `other`, and for any column with a `test`.
 * - `hideable`: whether the column can be hidden. On by default. Turn it off
 *   for a column a row makes no sense without, such as its name.
 * - `aggregate`: how the column is summed up across rows, for a group's
 *   heading or a footer: one of `Aggregation`'s names, or a function of the
 *   rows. A number column is summed when left out, and others have none.
 * - `group`: the heading the column sits under in a second header row, such
 *   as `"Billing"`. Columns with the same `group` share one heading.
 * - `groupable`: whether rows can be grouped by the column. On by default
 *   for text, enum and boolean columns.
 * - `pinnable`: whether the column can be pinned to an edge. On by default.
 * - `resizable`: whether the column's width can be changed. On by default.
 * - `size`: the column's width in pixels until it is resized. 150 when left
 *   out. `minSize` and `maxSize` are the limits a resize stays within, 48
 *   and 800 when left out.
 * - `compare`: orders two rows by this column, ascending: negative when `a`
 *   comes first, positive when `b` does, 0 when they tie. It replaces the
 *   order the column's kind gives, including where rows with no value go.
 *   Sorting descending reverses it.
 * - `test`: whether a row passes a filter set on this column. It replaces
 *   the test the column's kind gives, and gets every filter set on the
 *   column, including one that asks for nothing.
 */
export interface ColumnOptions<Row> {
  readonly header?: string
  readonly sortable?: boolean
  readonly filterable?: boolean
  readonly hideable?: boolean
  /** Whether its cells can be edited. On by default for a column made from a Schema, unless its kind is `other`. */
  readonly editable?: boolean
  readonly aggregate?: Aggregate | ((rows: ReadonlyArray<Row>) => unknown)
  readonly group?: string
  readonly groupable?: boolean
  readonly pinnable?: boolean
  readonly resizable?: boolean
  readonly size?: number
  readonly minSize?: number
  readonly maxSize?: number
  readonly compare?: (a: Row, b: Row) => number
  readonly test?: (options: { readonly row: Row; readonly filter: Filter }) => boolean
}

/**
 * One column of a table whose rows are `Row`.
 */
export interface Column<Row> {
  /** Names the column in the table state. For `fromStruct`, the field's key. */
  readonly id: string
  /** The text of the column's header. */
  readonly header: string
  readonly kind: ColumnKind
  /** The values an `enum` column can hold, in the order the Schema lists them. Empty for other kinds. */
  readonly options: ReadonlyArray<string>
  /** Reads the column's value from a row. */
  readonly value: (row: Row) => unknown
  /** Whether the column can be sorted. A sort on a column that can't is skipped. */
  readonly sortable: boolean
  /** Whether the column can be filtered. A filter on a column that can't is skipped. */
  readonly filterable: boolean
  /** Whether the column can be hidden. One that can't is always shown. */
  readonly hideable: boolean
  readonly editable: boolean
  /** The Schema of the column's values, which an edit is checked against. */
  readonly schema?: Schema.Top
  /** How the column is summed up across rows, when it is. */
  readonly aggregate?: Aggregate | ((rows: ReadonlyArray<Row>) => unknown)
  /** The heading the column sits under in a second header row, when it has one. */
  readonly group?: string
  /** Whether rows can be grouped by the column. */
  readonly groupable: boolean
  /** Whether the column can be pinned to an edge. */
  readonly pinnable: boolean
  /** Whether the column's width can be changed. */
  readonly resizable: boolean
  /** The width in pixels until the column is resized, and the limits of a resize. */
  readonly size: number
  readonly minSize: number
  readonly maxSize: number
  /** The column's own order for two rows, ascending, in place of its kind's. */
  readonly compare?: (a: Row, b: Row) => number
  /** The column's own test for a filter, in place of its kind's. */
  readonly test?: (options: { readonly row: Row; readonly filter: Filter }) => boolean
}

/**
 * Defines one column by hand. `kind` defaults to `"other"`, and the rest as
 * `ColumnOptions` describes.
 */
export const make = <Row>(
  column: ColumnOptions<Row> & {
    readonly id: string
    readonly kind?: ColumnKind
    readonly options?: ReadonlyArray<string>
    readonly schema?: Schema.Top
    readonly value: (row: Row) => unknown
  }
): Column<Row> => {
  const kind = column.kind ?? "other"
  return {
    id: column.id,
    header: column.header ?? headerOf(column.id),
    kind,
    options: column.options ?? [],
    value: column.value,
    sortable: column.sortable ?? (kind !== "other" || column.compare !== undefined),
    filterable: column.filterable ?? (kind !== "other" || column.test !== undefined),
    hideable: column.hideable ?? true,
    editable: column.editable ??
      (column.schema !== undefined && kind !== "other"),
    ...(column.schema === undefined ? {} : { schema: column.schema }),
    groupable: column.groupable ?? (kind === "string" || kind === "enum" || kind === "boolean"),
    pinnable: column.pinnable ?? true,
    resizable: column.resizable ?? true,
    size: column.size ?? 150,
    minSize: column.minSize ?? 48,
    maxSize: column.maxSize ?? 800,
    ...(column.aggregate !== undefined
      ? { aggregate: column.aggregate }
      : kind === "number"
      ? { aggregate: "sum" as const }
      : {}),
    ...(column.group === undefined ? {} : { group: column.group }),
    ...(column.compare === undefined ? {} : { compare: column.compare }),
    ...(column.test === undefined ? {} : { test: column.test })
  }
}

/**
 * Reads one column per field of a `Schema.Struct`.
 *
 * - `only`: the fields to include, in the order to show them. All fields, in
 *   the Schema's order, when left out.
 * - `columns`: options by field, for the ones the defaults don't suit, such
 *   as `{ amount: { header: "Total" }, notes: { sortable: false } }`.
 */
export const fromStruct = <Fields extends Schema.Struct.Fields>(
  schema: Schema.Struct<Fields>,
  options?: {
    readonly only?: ReadonlyArray<keyof Fields & string>
    readonly columns?: { readonly [K in keyof Fields & string]?: ColumnOptions<Schema.Struct<Fields>["Type"]> }
  }
): ReadonlyArray<Column<Schema.Struct<Fields>["Type"]>> => {
  const keys = options?.only ?? Object.keys(schema.fields)
  return keys.map((key) =>
    make({
      ...options?.columns?.[key],
      ...kindOf(schema.fields[key]!.ast),
      schema: schema.fields[key] as Schema.Top,
      id: key,
      value: (row) => (row as Record<string, unknown>)[key]
    })
  )
}

// "createdAt" and "created_at" both read "Created at".
const headerOf = (id: string): string => {
  const words = id
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

const DATE = "effect/schema/Date"

const kindOf = (ast: SchemaAST.AST): { readonly kind: ColumnKind; readonly options: ReadonlyArray<string> } => {
  // An optional or nullable field is still a column of its underlying type.
  const types = SchemaAST.isUnion(ast)
    ? ast.types.filter((type) => !SchemaAST.isUndefined(type) && !SchemaAST.isNull(type))
    : [ast]
  const literals = types.flatMap((type) =>
    SchemaAST.isLiteral(type) && typeof type.literal === "string" ? [type.literal] : []
  )
  if (types.length > 0 && literals.length === types.length) return { kind: "enum", options: literals }
  const only = types.length === 1 ? types[0] : undefined
  if (only === undefined) return other
  if (SchemaAST.isString(only)) return { kind: "string", options: [] }
  if (SchemaAST.isNumber(only)) return { kind: "number", options: [] }
  if (SchemaAST.isBoolean(only)) return { kind: "boolean", options: [] }
  if (SchemaAST.isDeclaration(only) && representationOf(only) === DATE) return { kind: "date", options: [] }
  return other
}

const other = { kind: "other", options: [] } as const

// A declared Schema such as `Schema.Date` names itself in this annotation.
const representationOf = (ast: SchemaAST.Declaration): unknown => {
  const representation: unknown = ast.annotations?.["representation"]
  return typeof representation === "object" && representation !== null && "id" in representation
    ? representation.id
    : undefined
}
