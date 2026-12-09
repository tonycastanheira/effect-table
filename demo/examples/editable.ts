// Cells that can be edited. The rows live in this page's model: the table
// checks a draft against the row's Schema and hands over the value, and the
// page puts it in the row.
import { Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { DateField, Field, fieldValidationProps, NumberField, Select } from "effect/ui/kit"
import { Input, inputVariants } from "#ui/input"
import { SelectIcon, SelectItem, SelectItemIndicator, SelectItemText, SelectPopup, SelectPositioner, SelectTrigger, SelectValue } from "#ui/select"
import { Switch } from "#ui/switch"
import { Table as StyledTable, TableBody, TableCell, TableContainer, TableHead, TableHeader, TableRow, TableSortButton } from "#ui/table"
import { DataTable, GridNavigation } from "../../src/effect-ui/index.ts"
import { Column, TableState } from "../../src/index.ts"
import { invoices } from "../data.ts"

// The checks are the rules: a customer needs a name, an amount is above zero.
const Line = Schema.Struct({
  id: Schema.String,
  customer: Schema.String.check(Schema.isMinLength(1, { message: "Enter a name" })),
  status: Schema.Literals(["Draft", "Sent", "Paid", "Overdue"]),
  amount: Schema.Number.check(Schema.isGreaterThan(0, { message: "Enter an amount above 0" })),
  issuedAt: Schema.Date,
  urgent: Schema.Boolean
})
type Line = typeof Line.Type

const columns = Column.fromStruct(Line, {
  only: ["customer", "status", "amount", "issuedAt", "urgent"],
  columns: { issuedAt: { header: "Issued" } }
})

// The cells edited as text, which open an editor: focus follows it in and out.
const typed = ["customer", "amount"]

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
const ariaSort = { asc: "ascending", desc: "descending" } as const

const Message = UiSchema.TaggedEnum({
  ChangedTable: { state: TableState.TableState },
  EditedCell: { rowId: Schema.String, column: Schema.String, value: Schema.Unknown, state: TableState.TableState }
})

// Focus follows the editor: into the input when it opens, back to the
// cell's button when it closes.
const EditInput = Html.ref("EditInput", "input")
const EditButton = Html.ref("EditButton", "button")
const cellKey = (cell: { readonly row: string; readonly column: string }) => `${cell.row}:${cell.column}`
const focus = (ref: Parameters<typeof HtmlCommand.Focus.make>[0]["ref"]) =>
  HtmlCommand.Focus.make({ ref }).pipe(Command.asNoop)

const editClass = "ml-auto inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground " +
  "hover:bg-accent hover:text-foreground"

export const Example = Html.component({
  name: "EditableApp",
  model: Schema.Struct({ table: TableState.TableState, rows: Schema.Array(Line) }),
  message: Message
}).make({
  init: () => ({
    table: { ...TableState.initial, pagination: { pageIndex: 0, pageSize: 8 } },
    rows: invoices.slice(0, 24).map(({ amount, customer, id, issuedAt, status }, index) => ({
      id,
      customer,
      status,
      amount,
      issuedAt,
      urgent: index % 5 === 0
    }))
  }),
  update: {
    ChangedTable: ($, { state }) => {
      const before = $.model.table.editing
      const next = { ...$.model, table: state }
      if (state.editing !== undefined) {
        return !typed.includes(state.editing.column) || (before !== undefined && cellKey(before) === cellKey(state.editing))
          ? next
          : $.set(next).run(focus(EditInput))
      }
      return before === undefined || !typed.includes(before.column)
        ? next
        : $.set(next).run(focus(EditButton.at(cellKey(before))))
    },
    EditedCell: ($, { column, rowId, state, value }) => {
      const next = {
        table: state,
        rows: $.model.rows.map((row) => row.id === rowId ? Schema.decodeUnknownSync(Line)({ ...row, [column]: value }) : row)
      }
      // A select, a switch and a date field keep focus themselves.
      return typed.includes(column) ? $.set(next).run(focus(EditButton.at(cellKey({ row: rowId, column })))) : next
    }
  },
  view: (h, model) =>
    DataTable({
      rows: model.rows,
      columns,
      state: model.table,
      rowId: (row: Line) => row.id,
      onChange: (state): typeof Message.Type => Message.ChangedTable({ state }),
      onEdit: (edit) => Message.EditedCell(edit),
      view: (table) =>
        h.div.children(
          TableContainer(h, { class: "rounded-md border" }).children(
            // Arrow keys move between cells, and Enter or F2 on a cell opens its editor.
            // Row 0 is the header row, so a body row is one further down than its place in the page.
            GridNavigation(h, {
              key: "cells",
              props: { rows: table.visible.length + 1, columns: table.columns.length },
              onEmit: {
                Activated: ({ column, row }) => {
                  const line = table.visible[row - 1]
                  const field = table.columns[column]
                  return line === undefined || field === undefined ? undefined : table.startEdit({ row: line, column: field.id })
                }
              },
              view: (cells) =>
            cells.grid(StyledTable(h, {
              class: "min-w-[760px] table-fixed " +
                "[&_td]:outline-none [&_th]:outline-none [&_td:focus-visible]:outline-2 [&_td:focus-visible]:-outline-offset-2 [&_td:focus-visible]:outline-ring [&_th:focus-visible]:outline-2 [&_th:focus-visible]:-outline-offset-2 [&_th:focus-visible]:outline-ring"
            })).children(
              h.caption.class("sr-only").children("Invoices. Every cell can be edited."),
              TableHeader(h).children(
                TableRow(h).children(
                  table.columns.map((column, index) => {
                    const direction = table.sortOf(column.id)
                    return cells.cell({
                      element: table.columnHeader({ element: TableHead(h).key(column.id), column: column.id }),
                      row: 0,
                      column: index
                    }).children(
                      // Enter on the header cell moves to its button.
                      cells.control({
                        element: table.sortButton({
                          element: TableSortButton(h, { direction: direction === undefined ? "none" : ariaSort[direction] }),
                          column: column.id
                        }),
                        row: 0,
                        column: index
                      }).children(column.header)
                    )
                  })
                )
              ),
              TableBody(h).children(
                table.visible.map((row, rowIndex) =>
                  table.row({ element: TableRow(h).key(row.id), row }).children(
                    table.columns.map((column, columnIndex) => {
                      const cell = { row, column: column.id }
                      const editor = table.editor(cell)
                      const key = cellKey({ row: row.id, column: column.id })
                      const text = column.kind === "number" ? money.format(row.amount) : String(column.value(row))
                      const name = `${column.header} of ${row.id}`
                      const box = cells.cell({
                        element: TableCell(h, { class: "group/cell h-13 align-top" }).key(column.id),
                        row: rowIndex + 1,
                        column: columnIndex
                      })
                      if (column.kind === "enum") {
                        const binding = table.editSelect(cell)
                        return box.children(
                          Select(h, {
                            key: "select-" + key,
                            ...binding,
                            view: (select) =>
                              h.div(
                                cells.control({
                                  element: SelectTrigger(h, select, { size: "sm", class: "w-full min-w-0" }).attr("aria-label", name),
                                  row: rowIndex + 1,
                                  column: columnIndex
                                }).children(
                                  SelectValue(h, select),
                                  SelectIcon(h, select)
                                ),
                                SelectPositioner(h, select).children(
                                  SelectPopup(h, select).children(
                                    binding.props.items.map((item) =>
                                      SelectItem(h, select, { value: item.value }).children(
                                        SelectItemText(h, select).children(item.label),
                                        SelectItemIndicator(h, select, { value: item.value })
                                      )
                                    )
                                  )
                                )
                              )
                          })
                        )
                      }
                      if (column.kind === "boolean") {
                        return box.children(
                          h.span.class("flex h-7 items-center").children(
                            // Enter on the cell moves to the switch.
                            cells.control({
                              element: Switch(h, { size: "sm", ...table.editToggle(cell) }).attr("aria-label", name),
                              row: rowIndex + 1,
                              column: columnIndex
                            })
                          )
                        )
                      }
                      if (column.kind === "date") {
                        return box.children(
                          DateField(h, {
                            key: "date-" + key,
                            ...table.editDate(cell),
                            view: (dateField) =>
                              cells.control({
                                element: dateField.input(h.input.class(inputVariants({ size: "sm" }))).attr("aria-label", name),
                                row: rowIndex + 1,
                                column: columnIndex
                              })
                          })
                        )
                      }
                      return box.children(
                        editor.editing
                          ? Field(h, {
                            key: "field",
                            props: fieldValidationProps(editor.field),
                            view: (field) =>
                              field.root(h.div).children(
                                // A number is edited in the kit's NumberField, which reads it for
                                // the locale and steps it with the arrow keys. Text uses the Input.
                                column.kind === "number"
                                  ? NumberField(h, {
                                    key: "number",
                                    ...table.editNumber(cell),
                                    view: (numberField) =>
                                      numberField.root(h.div).children(
                                        numberField.input(
                                          field.control(
                                            table.editInput({
                                              element: h.input.class(inputVariants({ size: "sm" })).ref(EditInput)
                                                .attr("aria-label", name),
                                              ...cell
                                            })
                                          )
                                        )
                                      )
                                  })
                                  : Input(h, {
                                    ...table.edit(cell),
                                    size: "sm",
                                    element: field.control(
                                      table.editInput({ element: h.input.ref(EditInput).attr("aria-label", name), ...cell })
                                    )
                                  }),
                                field.error(h.div.class("mt-1 text-xs text-destructive"))?.children(editor.error)
                              )
                          })
                          : h.span.class("flex h-7 items-center gap-2").children(
                            h.span.class("truncate").children(text),
                            editor.canEdit
                              ? table.editButton({
                                // For the mouse. With the keyboard, Enter on the cell starts the edit.
                                element: h.button.class(editClass).ref(EditButton.at(key)).attr("aria-label", "Edit " + name)
                                  .attr("tabindex", "-1"),
                                ...cell
                              }).children(h.span.attr("aria-hidden", "true").children("✎"))
                              : undefined
                          )
                      )
                    })
                  )
                )
              )
            )
            })
          ),
          h.p.attr("role", "status").class("mt-3 text-[13px] text-muted-foreground").children(
            `Invoices ${table.page.from} to ${table.page.to} of ${table.page.rowCount}`
          )
        )
    })
})
