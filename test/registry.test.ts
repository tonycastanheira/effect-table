import { Effect, Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { describe, expect, test } from "vitest"
import { DataTable } from "../registry/ui/data-table.ts"
import published from "../demo/public/r/data-table.json?raw"
import source from "../registry/ui/data-table.ts?raw"
import { Column, TableState } from "../src/index.ts"

const Invoice = Schema.Struct({ id: Schema.String, customer: Schema.String, amount: Schema.Number })
type Invoice = typeof Invoice.Type
const customers = ["Grace", "Ada", "Linus", "Margaret", "Alan"]
const rows: ReadonlyArray<Invoice> = [30, 10, 50, 20, 40].map((amount, index) => ({
  id: `INV-${index + 1}`,
  customer: customers[index]!,
  amount
}))
const columns = Column.fromStruct(Invoice, { only: ["customer", "amount"] })

const Message = UiSchema.TaggedEnum({ ChangedTable: { state: TableState.TableState } })
const Page = Html.component({
  name: "Page",
  model: Schema.Struct({ table: TableState.TableState }),
  message: Message
}).make({
  init: () => ({ table: { ...TableState.initial, pagination: { pageIndex: 0, pageSize: 3 } } }),
  update: { ChangedTable: ($, { state }) => $.evolve({ table: state }) },
  view: (h, model) =>
    DataTable(h, {
      rows,
      columns,
      state: model.table,
      onChange: (state) => Message.ChangedTable({ state }),
      rowId: (row) => row.id,
      selectable: true,
      caption: "Invoices",
      labels: { selectRow: (row) => "Select " + row.customer }
    })
})

const mount = HtmlPlay.make(Page, {})
const play = (steps: (p: Effect.Success<typeof mount>) => Effect.Effect<void, unknown>) =>
  Effect.runPromise(mount.pipe(Effect.flatMap(steps), Effect.scoped, Effect.provide(TestHost.layer())) as Effect.Effect<void>)
const body = Locator.tag("tbody")
const status = HtmlLocator.role("status")
const button = (name: string) => HtmlLocator.role("button", { name })
const checkbox = (name: string) => HtmlLocator.role("checkbox", { name })

describe("the DataTable block", () => {
  test("draws a page of rows, sorts from a header and turns the page", () =>
    play((p) =>
      Effect.gen(function*() {
        yield* p.expect(body).toHaveText("Grace30Ada10Linus50")
        yield* p.expect(status).toHaveText("1 to 3 of 5")
        yield* p.click(button("Amount"))
        yield* p.expect(body).toHaveText("Ada10Margaret20Grace30")
        yield* p.click(button("Next"))
        yield* p.expect(body).toHaveText("Alan40Linus50")
        yield* p.expect(status).toHaveText("4 to 5 of 5")
      })
    ))

  test("searches, and says so when nothing matches", () =>
    play((p) =>
      Effect.gen(function*() {
        yield* p.type(HtmlLocator.label("Search"), "lin")
        yield* p.expect(body).toHaveText("Linus50")
        yield* p.type(HtmlLocator.label("Search"), "zzz")
        yield* p.expect(body).toHaveText("No rows match.")
      })
    ))

  test("selects rows with the kit's checkboxes", () =>
    play((p) =>
      Effect.gen(function*() {
        yield* p.click(checkbox("Select Grace"))
        yield* p.expect(status).toHaveText("1 to 3 of 5, 1 selected")
        yield* p.click(checkbox("Select all rows on this page"))
        yield* p.expect(status).toHaveText("1 to 3 of 5, 3 selected")
      })
    ))
})

describe("the registry item", () => {
  const item: {
    readonly dependencies: ReadonlyArray<string>
    readonly registryDependencies: ReadonlyArray<string>
    readonly files: ReadonlyArray<{ readonly path: string; readonly content: string }>
  } = JSON.parse(published)

  test("is up to date with the block's source: run `bun run registry:build` after changing it", () => {
    expect(item.files.map((file) => file.path)).toEqual(["ui/data-table.ts"])
    expect(item.files[0]!.content).toBe(source)
  })

  test("names what the block needs", () => {
    expect(item.dependencies).toEqual(["effect-table"])
    const imports = [...source.matchAll(/from "#ui\/([a-z-]+)"/g)].map((match) => "@effectcn/" + match[1])
    expect([...item.registryDependencies].sort()).toEqual(imports.sort())
  })
})
