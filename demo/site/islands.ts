// The views a docs page can place between its paragraphs, written
// `::Example{name="tree"}`. The Vite plugin checks each use against these
// when the site is built, and the docs layout draws them.
import { Schema } from "effect"

export const islandDefinitions = {
  Example: Schema.Struct({
    name: Schema.Literals(["full", "native", "grouped", "tree", "editable", "virtual", "wide", "server", "block"])
  }),
  Features: Schema.Struct({}),
  Path: Schema.Struct({})
}
