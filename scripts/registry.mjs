// Writes the registry item for the DataTable block: the file the shadcn CLI
// reads to add `registry/ui/data-table.ts` to someone's project. It lands in
// the demo's public folder, so the built site serves it at `r/data-table.json`.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"

const source = "registry/ui/data-table.ts"
const output = "demo/public/r/data-table.json"

const item = {
  $schema: "https://ui.shadcn.com/schema/registry-item.json",
  name: "data-table",
  type: "registry:ui",
  title: "Data Table",
  description:
    "A table with search, sorting, pages and row selection: effectcn's Table, Checkbox, Input and Pagination on effect-table.",
  dependencies: ["effect-table"],
  registryDependencies: ["@effectcn/table", "@effectcn/checkbox", "@effectcn/input", "@effectcn/pagination"],
  files: [{ path: "ui/data-table.ts", type: "registry:ui", content: readFileSync(source, "utf8") }]
}

mkdirSync("demo/public/r", { recursive: true })
writeFileSync(output, JSON.stringify(item, null, 2) + "\n")
console.log(`wrote ${output}`)
