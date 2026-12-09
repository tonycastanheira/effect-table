import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { Checkbox, CheckboxGroup, DateField, Menu, NumberField, SortableList, Toggle } from "effect/ui/kit"
import { buttonVariants } from "#ui/button"
import { CheckboxIndicator, CheckboxLabel, CheckboxRoot } from "#ui/checkbox"
import { cn } from "#lib/cn"
import { Input, inputVariants } from "#ui/input"
import { MenuCheckboxItem, MenuChevron, MenuItem, MenuPopup, MenuPositioner, MenuTrigger } from "#ui/menu"
import {
  Table as StyledTable,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  TableSortButton
} from "#ui/table"
import { DataTable } from "../../src/effect-ui/index.ts"
import { Column, Pagination, Table, TableState } from "../../src/index.ts"
import { Invoice, invoices } from "../data.ts"

// The whole table definition: one column per field of the Schema.
const columns = Column.fromStruct(Invoice, {
  // An invoice makes no sense without its number, so that column always shows.
  columns: {
    // Each header holds its name and three buttons, so no column goes narrower than they need.
    id: { header: "Invoice", hideable: false, size: 180, minSize: 170 },
    customer: { size: 220, minSize: 180 },
    status: { size: 170, minSize: 170 },
    amount: { size: 180, minSize: 180 },
    issuedAt: { header: "Issued", size: 170, minSize: 170 }
  }
})

// Remembers the filtered and sorted rows between draws.
const rowModel = Table.makeRowModel<Invoice>()

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
const date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" })

// How a cell's value is written, by the kind of its column.
const text = (column: Column.Column<Invoice>, row: Invoice): string => {
  const value = column.value(row)
  if (column.kind === "number" && typeof value === "number") return money.format(value)
  if (column.kind === "date" && value instanceof Date) return date.format(value)
  return String(value ?? "")
}

const statusClass = {
  Draft: "text-muted-foreground",
  Sent: "text-foreground",
  Paid: "text-success",
  Overdue: "text-destructive"
} as const

const ariaSort = { asc: "ascending", desc: "descending" } as const

const pageSizes = [10, 25, 50]

// A header cell while its column is moved: it follows the pointer, and the
// cell it would land beside shows a line on that side.
const headClass = "relative pr-6! data-[dragging]:z-10 data-[dragging]:bg-accent " +
  "data-[dragging]:[translate:var(--sortable-drag-x)_0] data-[moving]:bg-accent " +
  "data-[drop-position=before]:shadow-[inset_2px_0_0_var(--ring)] " +
  "data-[drop-position=after]:shadow-[inset_-2px_0_0_var(--ring)]"

// The handle on a header's right edge that resizes its column. It is 24 pixels
// wide to press, the smallest target WCAG 2.5.8 allows, and draws only a thin
// line at the edge. The header keeps that much room free with `pr-6!`, which has
// to win over the padding the styled table sets on every cell.
const resizeClass = "absolute inset-y-0 right-0 w-6 cursor-col-resize select-none outline-none " +
  "after:absolute after:inset-y-0 after:right-0 after:w-0.5 after:bg-border/0 " +
  "hover:after:bg-ring/60 focus-visible:after:bg-ring data-[resizing]:after:bg-ring"

// The checkbox column, which no one resizes.
const checkboxWidth = 44

// A pinned cell sticks to its edge, past the checkbox column on the left. It
// needs a background of its own, or the scrolling cells show through it.
const pinStyle = (pin: { readonly side: "left" | "right"; readonly offset: number } | undefined) =>
  pin === undefined
    ? {}
    : pin.side === "left"
    ? { position: "sticky", left: `${pin.offset + checkboxWidth}px` }
    : { position: "sticky", right: `${pin.offset}px` }

const pinClass = (pin: { readonly side: "left" | "right"; readonly edge: boolean } | undefined) =>
  pin === undefined
    ? undefined
    : cn(
      "z-[5] bg-card",
      pin.edge && (pin.side === "left"
        ? "shadow-[inset_-1px_0_0_var(--border)]"
        : "shadow-[inset_1px_0_0_var(--border)]")
    )

const pinButtonClass = "inline-flex h-7 w-6 shrink-0 items-center justify-center rounded-sm text-xs " +
  "text-muted-foreground hover:bg-accent hover:text-foreground aria-pressed:bg-brand-soft " +
  "aria-pressed:text-foreground"

const menuButtonClass = "h-7 w-6 min-w-0 shrink-0 gap-0 rounded-sm border-0 px-0 text-sm text-muted-foreground shadow-none"

const gripClass = "inline-flex h-7 w-6 shrink-0 cursor-grab items-center justify-center rounded-sm text-[10px] " +
  "tracking-tighter text-muted-foreground hover:bg-accent hover:text-foreground data-[moving]:bg-brand-soft " +
  "data-[moving]:text-foreground"

const headers = Object.fromEntries(columns.map((column) => [column.id, column.header]))

const announce = (
  announcement: { readonly _tag: string; readonly id: string; readonly position: number; readonly count: number } | undefined
): string => {
  if (announcement === undefined) return ""
  const where = `position ${announcement.position} of ${announcement.count}`
  const name = `${headers[announcement.id] ?? announcement.id} column`
  switch (announcement._tag) {
    case "PickedUp":
      return `${name} picked up, ${where}. Use the arrow keys to move it, Enter to drop it, Escape to cancel.`
    case "Moved":
      return `${name}, ${where}.`
    case "Dropped":
      return `${name} dropped, ${where}.`
    default:
      return `Move cancelled. ${name}, ${where}.`
  }
}

const Message = UiSchema.TaggedEnum({
  ChangedTable: { state: TableState.TableState },
  ToggledColumnsMenu: { open: Schema.Boolean },
  ToggledHeaderMenu: { column: Schema.String, open: Schema.Boolean }
})

export const Example = Html.component({
  name: "FullExample",
  // `headerMenu`: the column whose own menu is open.
  model: Schema.Struct({
    table: TableState.TableState,
    columnsOpen: Schema.Boolean,
    headerMenu: Schema.NullOr(Schema.String)
  }),
  message: Message
}).make({
  init: () => ({ table: TableState.initial, columnsOpen: false, headerMenu: null }),
  update: {
    ChangedTable: ($, { state }) => $.evolve({ table: state }),
    ToggledColumnsMenu: ($, { open }) => $.evolve({ columnsOpen: open }),
    ToggledHeaderMenu: ($, { column, open }) =>
      open ? $.evolve({ headerMenu: column }) : $.model.headerMenu === column ? $.evolve({ headerMenu: null }) : $.model
  },
  view: (h, model) => {
    // Typed as any of the page's messages, so the table's parts fit beside the page's own.
    const changed = (state: TableState.TableState): typeof Message.Type => Message.ChangedTable({ state })
    const label = (name: string) => h.span.class("text-xs font-medium text-muted-foreground").children(name)
    const field = h.label.class("grid gap-1.5")

    return DataTable({
      rows: invoices,
      columns,
      state: model.table,
      rowId: (row: Invoice) => row.id,
      rowModel,
      onChange: changed,
      view: (table) =>
              h.div.class("rounded-lg border bg-card p-4").children(
                h.div.class("flex flex-wrap items-end gap-3").children(
                  field.class("min-w-56 flex-1").children(
                    label("Search"),
                    Input(h, table.search()).attrs({ type: "search", placeholder: "Customer or status" })
                  ),
                  // Which columns show, on the kit's Menu. The table gives the items
                  // and what a pick sends; whether the menu is open is the page's.
                  Menu(h, {
                    key: "columns",
                    props: { open: model.columnsOpen, items: table.columnVisibility().menu.items },
                    onEmit: {
                      Picked: table.columnVisibility().menu.Picked,
                      RequestedOpen: () => Message.ToggledColumnsMenu({ open: true }),
                      RequestedClose: () => Message.ToggledColumnsMenu({ open: false }),
                      Highlighted: () => undefined,
                      RequestedQuery: () => undefined,
                      Settled: () => undefined
                    },
                    view: (menu) =>
                      h.div(
                        MenuTrigger(h, menu).children("Columns", MenuChevron(h)),
                        MenuPositioner(h, menu).children(
                          MenuPopup(h, menu).children(
                            table.allColumns.map((column) =>
                              MenuCheckboxItem(h, menu, { value: column.id }).children(column.header)
                            )
                          )
                        )
                      )
                  }),
                  field.children(
                    label("Rows per page"),
                    h.select
                      .class(inputVariants({ class: "w-20" }))
                      .value(String(model.table.pagination.pageSize))
                      .on("change", ({ value }) =>
                        changed({
                          ...model.table,
                          pagination: Pagination.setPageSize({
                            pagination: model.table.pagination,
                            rowCount: table.page.rowCount,
                            pageSize: Number(value)
                          })
                        }))
                      .children(
                        pageSizes.map((size) =>
                          h.option.key(String(size)).attr("value", String(size)).children(String(size))
                        )
                      )
                  )
                ),
                // Each filter is a kit control. The table gives it the filter's value
                // and what a change sends, and the page gives it a label and a look.
                h.div.class("mt-3 flex flex-wrap items-end gap-3").attrs({ role: "group", "aria-label": "Filters" })
                  .children(
                    field.class("w-40").children(
                      label("Customer"),
                      Input(h, table.textFilter("customer")).attr("placeholder", "Contains")
                    ),
                    (["min", "max"] as const).map((bound) =>
                      field.key(bound).class("w-28").children(
                        label(bound === "min" ? "Amount from" : "Amount to"),
                        NumberField(h, {
                          key: bound,
                          ...table.numberFilter({ column: "amount", bound }),
                          view: (numberField) =>
                            // The facet's range as a hint: the smallest and largest amount
                            // among the rows the other filters leave.
                            numberField.root(h.div).children(
                              numberField.input(
                                h.input.class(inputVariants()).attr(
                                  "placeholder",
                                  String(Math[bound === "min" ? "floor" : "ceil"](table.facet("amount").range?.[bound] ?? 0))
                                )
                              )
                            )
                        })
                      )
                    ),
                    (["from", "to"] as const).map((bound) =>
                      field.key(bound).class("w-32").children(
                        label(bound === "from" ? "Issued from" : "Issued to"),
                        DateField(h, {
                          key: bound,
                          ...table.dateFilter({ column: "issuedAt", bound }),
                          view: (dateField) =>
                            dateField.input(h.input.class(inputVariants())).attr("placeholder", dateField.pattern)
                        })
                      )
                    ),
                    h.div.class("grid gap-1.5").children(
                      h.span.attr("id", "status-label").class("text-xs font-medium text-muted-foreground")
                        .children("Status"),
                      CheckboxGroup(h, {
                        key: "status",
                        ...table.optionsFilter("status"),
                        view: (group) =>
                          group.root(h.div.class("flex min-h-8.5 flex-wrap items-center gap-x-4 gap-y-2").attr("aria-labelledby", "status-label"))
                            .children(
                              // Each status with how many rows it would show, counted by the
                              // table over the rows the other filters and the search leave.
                              table.facet("status").counts.map(({ count, value: option }) =>
                                CheckboxLabel(h).key(option).children(
                                  Checkbox(h, {
                                    key: option,
                                    props: { value: option },
                                    view: (checkbox) =>
                                      CheckboxRoot(h, checkbox).children(CheckboxIndicator(h, checkbox))
                                  }),
                                  option,
                                  // The space keeps the name a screen reader hears as "Draft 143".
                                  h.span.class("text-xs text-muted-foreground tabular-nums").children(" " + count)
                                )
                              )
                            )
                      })
                    )
                  ),
                // Selection is the kit's CheckboxGroup: the table gives it the page's
                // ids and the selected ones, and the kit draws and runs the checkboxes.
                CheckboxGroup(h, {
                  key: "rows",
                  ...table.checkboxGroup(),
                  view: (group) =>
                    group.root(TableContainer(h, { class: "mt-4 rounded-md border" }).attr("aria-label", "Invoices on this page"))
                      .children(
                        // The header row is the kit's SortableList: each header cell is an
                        // item, with a handle to drag it or to move it with the keyboard.
                        SortableList(h, {
                          key: "order",
                          props: { ...table.columnOrder().props, orientation: "horizontal" },
                          onEmit: table.columnOrder().onEmit,
                          view: (sortable) => h.div(
                        // A fixed layout, so each column is exactly as wide as the table says.
                        StyledTable(h, { class: "w-auto table-fixed" })
                          .style({ width: `${table.totalSize + checkboxWidth}px` })
                          .children(
                          h.caption.class("sr-only").children(
                            "Invoices. Column headers with buttons sort the table, move the columns and resize them."
                          ),
                          TableHeader(h).children(
                            sortable.list(TableRow(h)).children(
                              TableHead(h, { class: "sticky left-0 z-[6] bg-card" })
                                .style({ width: `${checkboxWidth}px` }).children(
                                Checkbox(h, {
                                  key: "all",
                                  props: { parent: true },
                                  view: (checkbox) =>
                                    CheckboxRoot(h, checkbox).attr("aria-label", "Select all invoices on this page")
                                      .children(CheckboxIndicator(h, checkbox))
                                })
                              ),
                              table.columns.map((column) => {
                                const direction = table.sortOf(column.id)
                                return sortable.item({
                                  element: table.columnHeader({
                                    element: TableHead(h, { class: cn(headClass, pinClass(table.pinOf(column.id))) })
                                      .style({ width: `${table.sizeOf(column.id)}px`, ...pinStyle(table.pinOf(column.id)) }),
                                    column: column.id
                                  }),
                                  id: column.id
                                }).children(
                                  h.span.class(
                                    column.kind === "number"
                                      ? "flex items-center justify-end gap-1"
                                      : "flex items-center gap-1"
                                  ).children(
                                    table.sortButton({
                                      element: TableSortButton(h, {
                                        direction: direction === undefined ? "none" : ariaSort[direction]
                                      }),
                                      column: column.id
                                    }).children(column.header),
                                    sortable.handle({ element: h.button.class(gripClass), id: column.id })
                                      .attr("aria-label", "Move the " + column.header + " column")
                                      .children(h.span.attr("aria-hidden", "true").children("⋮⋮")),
                                    // The kit's Toggle: pressed while the column is pinned left.
                                    Toggle(h, {
                                      element: h.button.class(pinButtonClass)
                                        .attr("aria-label", "Pin the " + column.header + " column to the left"),
                                      ...table.pinToggle({ column: column.id })
                                    }).children(h.span.attr("aria-hidden", "true").children("⇤")),
                                    // Moving and resizing without a drag: the same actions as the
                                    // grip and the resize handle, as items of the kit's Menu.
                                    Menu(h, {
                                      key: "menu-" + column.id,
                                      props: { open: model.headerMenu === column.id, items: table.columnMenu(column.id).items },
                                      onEmit: {
                                        Picked: table.columnMenu(column.id).Picked,
                                        RequestedOpen: () => Message.ToggledHeaderMenu({ column: column.id, open: true }),
                                        RequestedClose: () => Message.ToggledHeaderMenu({ column: column.id, open: false }),
                                        Highlighted: () => undefined,
                                        RequestedQuery: () => undefined,
                                        Settled: () => undefined
                                      },
                                      view: (menu) =>
                                        h.span.class("inline-flex").children(
                                          MenuTrigger(h, menu, { variant: "ghost", class: menuButtonClass })
                                            .attr("aria-label", "Move or resize the " + column.header + " column")
                                            .children(h.span.attr("aria-hidden", "true").children("⋯")),
                                          MenuPositioner(h, menu).children(
                                            MenuPopup(h, menu).children(
                                              table.columnMenu(column.id).items.map((item) =>
                                                // Width items keep the menu open, to press them more than once.
                                                MenuItem(h, menu, {
                                                  value: item.value,
                                                  closeOnClick: item.value === "left" || item.value === "right"
                                                }).children(item.label)
                                              )
                                            )
                                          )
                                        )
                                    })
                                  ),
                                  table.resizeHandle({
                                    element: h.span.class(resizeClass)
                                      .attr("aria-label", "Resize the " + column.header + " column"),
                                    column: column.id
                                  })
                                )
                              })
                            )
                          ),
                          TableBody(h).children(
                            table.visible.map((row) =>
                              table.row({ element: TableRow(h), row }).children(
                                TableCell(h, { class: "sticky left-0 z-[5] bg-card" }).children(
                                  Checkbox(h, {
                                    key: row.id,
                                    props: { value: row.id },
                                    view: (checkbox) =>
                                      CheckboxRoot(h, checkbox).attr("aria-label", "Select " + row.id)
                                        .children(CheckboxIndicator(h, checkbox))
                                  })
                                ),
                                table.columns.map((column) =>
                                  TableCell(h, {
                                    // Cut off with an ellipsis when the column is narrower than its text.
                                    class: cn(
                                      "truncate",
                                      pinClass(table.pinOf(column.id)),
                                      column.kind === "number" && "text-right tabular-nums",
                                      column.id === "status" && statusClass[row.status],
                                      column.id === "id" && "font-medium"
                                    )
                                  }).key(column.id).style(pinStyle(table.pinOf(column.id))).children(text(column, row))
                                )
                              )
                            ),
                            table.visible.length === 0 &&
                              TableRow(h).children(
                                TableCell(h, { class: "h-24 text-center text-muted-foreground" })
                                  .attr("colspan", String(table.columns.length + 1))
                                  .children("No invoices match.")
                              )
                          )
                        ),
                        // What a screen reader hears while a column is moved.
                        sortable.status(h.div.class("sr-only")).children(announce(sortable.announcement))
                          )
                        })
                      )
                }),
                h.div.class("mt-3 flex flex-wrap items-center gap-3").children(
                  // A live region: a screen reader hears the count after each change.
                  h.p.attr("role", "status").class("text-[13px] text-muted-foreground").children(
                    table.page.rowCount === 0
                      ? `0 of ${table.total} invoices`
                      : `${table.page.from} to ${table.page.to} of ${table.page.rowCount} invoices`,
                    table.page.rowCount !== table.total && table.page.rowCount !== 0 && ` (${table.total} in all)`,
                    model.table.selection.length > 0 && `, ${model.table.selection.length} selected`
                  ),
                  h.div.class("ml-auto flex items-center gap-2").children(
                    table.previousPage({ element: h.button.class(buttonVariants({ variant: "outline", size: "sm" })) })
                      .children("Previous"),
                    h.span.class("text-[13px] tabular-nums text-muted-foreground").children(
                      `Page ${table.page.pageIndex + 1} of ${table.page.pageCount}`
                    ),
                    table.nextPage({ element: h.button.class(buttonVariants({ variant: "outline", size: "sm" })) })
                      .children("Next")
                  )
                )
              )
    })
  }
})
