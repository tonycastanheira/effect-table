// The two things the site does outside its own view: switch the colour
// scheme, and put a code sample on the clipboard.
import { Effect, Schema } from "effect"
import { Command } from "effect/ui"

/** Whether the page is drawn dark now. The script in each page's head sets it before the first paint. */
export const isDark = (): boolean => document.documentElement.classList.contains("dark")

/** Draws the page dark or light and remembers the choice for the next visit. */
export const SetTheme = Command.make("SetTheme", { args: { dark: Schema.Boolean } }, ({ dark }) =>
  Effect.sync(() => {
    document.documentElement.classList.toggle("dark", dark)
    try {
      localStorage.setItem("theme", dark ? "dark" : "light")
    } catch {
      // Storage can be turned off. The choice then lasts for this page only.
    }
  }))

/** Copies text to the clipboard. A browser that refuses leaves the clipboard as it was. */
export const CopyText = Command.make("CopyText", { args: { text: Schema.String } }, ({ text }) =>
  Effect.promise(() => navigator.clipboard.writeText(text).catch(() => undefined)))
