// Compiles the code samples in the docs and the README.
//
// Each ```ts block becomes a file in `.samples/`, importing the names it
// assumes from `test/samples/context.ts`, and the type checker reads them
// all. A sample that no longer matches the library fails here, named by its
// page and its place on it: `.samples/editing.2.ts` is the second sample of
// the Editing guide.
import { spawnSync } from "node:child_process"
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"

const output = ".samples"
const pages = [
  ...readdirSync("demo/site/content").filter((name) => name.endsWith(".md")).map((name) => `demo/site/content/${name}`),
  "README.md"
]

// Pages whose samples are one program told in steps, so they compile as one file.
const together = new Set(["first-table"])

const contextNames = [...new Set([...readFileSync("test/samples/context.ts", "utf8")
  .matchAll(/^export (?:declare )?(?:const|class|type) (\w+)|^export (?:type )?\{([^}]+)\}/gm)]
  .flatMap((match) => match[1] ?? match[2].split(",").map((name) => name.trim().split(" as ").at(-1))))]

const samplesOf = (path) =>
  [...readFileSync(path, "utf8").matchAll(/```(?:ts|typescript)[^\n]*\n([\s\S]*?)```/g)].map((match) => match[1])

const isImport = (line) => /^import\s/.test(line)

/** The names a sample brings itself: what it imports, and in a whole file what it declares. */
const ownNames = (code, whole) => [
  ...[...code.matchAll(/^import\s+(?:type\s+)?\{([^}]+)\}/gm)]
    .flatMap((match) => match[1].split(",").map((name) => name.trim().replace(/^type\s+/, "").split(" as ").at(-1))),
  ...(whole ? [...code.matchAll(/^(?:export |declare )*(?:const|class|type|function) (\w+)/gm)].map((match) => match[1]) : [])
]

const fileFor = ({ code, source, whole }) => {
  const lines = code.split("\n")
  // The styled block is called with `h` first; the headless table is not.
  const block = /\bDataTable\(h,/.test(code)
  const own = new Set(ownNames(code, whole))
  const fromContext = contextNames
    .filter((name) => !own.has(name) && name !== (block ? "DataTable" : "BlockDataTable"))
    .map((name) => (name === "BlockDataTable" ? "BlockDataTable as DataTable" : name))
  const body = lines.filter((line) => !isImport(line)).join("\n")
  return [
    `// ${source}`,
    `import { ${fromContext.join(", ")} } from "../test/samples/context.ts"`,
    ...lines.filter(isImport),
    "",
    // A few lines of a guide go in a function, where they can name a
    // constant the context already has. A whole file stays as it is.
    whole ? body : `export const sample = () => {\n${body}\n}`,
    ""
  ].join("\n")
}

rmSync(output, { recursive: true, force: true })
mkdirSync(output)

const files = pages.flatMap((path) => {
  const page = path.split("/").at(-1).replace(/\.md$/, "")
  const samples = samplesOf(path)
  return together.has(page)
    ? [{ name: `${page}.ts`, code: samples.join("\n"), source: `${path}, every sample`, whole: true }]
    : samples.map((code, index) => ({
      name: `${page}.${index + 1}.ts`,
      code,
      source: `${path}, sample ${index + 1}`,
      whole: /^export /m.test(code)
    }))
})

files.forEach((file) => writeFileSync(`${output}/${file.name}`, fileFor(file)))
writeFileSync(
  `${output}/tsconfig.json`,
  JSON.stringify({ extends: "../tsconfig.json", include: ["*.ts", "../test/samples/context.ts"] }, null, 2) + "\n"
)

const result = spawnSync("tsc", ["--noEmit", "-p", `${output}/tsconfig.json`], { stdio: "inherit" })
if (result.status !== 0) {
  console.error(`\nA code sample in the docs doesn't compile. Each file in ${output}/ names its page on its first line.`)
  process.exit(1)
}
console.log(`${files.length} files of docs samples compile`)
