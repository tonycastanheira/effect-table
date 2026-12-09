// Prints one version's section of CHANGELOG.md, for its GitHub release.
// `bun scripts/release-notes.mjs 0.2.0`. Fails when the version has no section.
import { readFileSync } from "node:fs"

const version = process.argv[2]
const sections = readFileSync(new URL("../CHANGELOG.md", import.meta.url), "utf8").split(/^## /m).slice(1)
const section = sections.find((text) => text.split("\n", 1)[0].trim() === version)
if (section === undefined) {
  console.error(`CHANGELOG.md has no section for ${version}`)
  process.exit(1)
}
console.log(section.slice(section.indexOf("\n")).trim())
