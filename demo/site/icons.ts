// The site's icons, drawn as strokes on a 24 by 24 grid. Each is decoration:
// the button or link around it carries the name.
import type { Html } from "effect/ui/html"

const paths = {
  sun: [
    "M12 3v2", "M12 19v2", "M3 12h2", "M19 12h2", "M5.6 5.6l1.4 1.4", "M17 17l1.4 1.4", "M5.6 18.4L7 17", "M17 7l1.4-1.4",
    "M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8z"
  ],
  moon: ["M20 14.5A8 8 0 0 1 9.5 4a7 7 0 1 0 10.5 10.5z"],
  menu: ["M4 7h16", "M4 12h16", "M4 17h16"],
  close: ["M6 6l12 12", "M18 6L6 18"],
  copy: ["M9 9h10v10H9z", "M5 15V5h10"],
  check: ["M5 12.5l4.5 4.5L19 7.5"],
  arrowRight: ["M5 12h14", "M13 6l6 6l-6 6"],
  arrowDown: ["M12 5v14", "M6 13l6 6l6-6"],
  arrowUpRight: ["M7 17L17 7", "M9 7h8v8"],
  rocket: ["M5 15c-1 1-1.5 4-1.5 4s3-.5 4-1.5", "M9 15l-0-0a12 12 0 0 1 11-11a12 12 0 0 1-11 11z", "M9 15l-3-3l3-1", "M12 18l1-3"],
  book: ["M4 5a2 2 0 0 1 2-2h6v16H6a2 2 0 0 0-2 2z", "M12 3h6a2 2 0 0 1 2 2v16a2 2 0 0 0-2-2h-6"],
  sliders: ["M4 7h10", "M18 7h2", "M4 17h2", "M10 17h10", "M16 5v4", "M8 15v4"],
  play: ["M7 5l12 7l-12 7z"],
  layers: ["M12 3l9 5l-9 5l-9-5z", "M3 13l9 5l9-5"],
  shield: ["M12 3l8 3v6c0 4.5-3.2 7.6-8 9c-4.8-1.4-8-4.5-8-9V6z", "M9 12l2 2l4-4"],
  rows: ["M4 5h16v14H4z", "M4 10h16", "M4 15h16", "M10 5v14"],
  server: ["M4 5h16v6H4z", "M4 13h16v6H4z", "M7.5 8h.01", "M7.5 16h.01"],
  keyboard: ["M3 7h18v10H3z", "M7 11h.01", "M11 11h.01", "M15 11h.01", "M8 14h8"],
  pencil: ["M4 20l1-4L16 5l3 3L8 19z", "M14 7l3 3"]
} as const

export type IconName = keyof typeof paths

/** An icon, hidden from assistive technology. Size it with a class such as `size-4`. */
export const Icon = <Msg>(h: Html.H<Msg>, options: { readonly name: IconName; readonly class?: string }) =>
  h.svg
    .attrs({
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.75",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true"
    })
    .class(options.class ?? "size-4")
    .children(paths[options.name].map((d, index) => h.path.key(String(index)).attr("d", d)))

/** The project's mark: a small table with its header row filled. */
export const Mark = <Msg>(h: Html.H<Msg>, options: { readonly class?: string } = {}) =>
  h.svg
    .attrs({ viewBox: "0 0 24 24", fill: "none", "aria-hidden": "true" })
    .class(options.class ?? "size-6")
    .children(
      h.rect.attrs({ x: "3", y: "4", width: "18", height: "16", rx: "3", stroke: "currentColor", "stroke-width": "1.75" }),
      h.path.attrs({ d: "M3 7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v2.5H3z", fill: "currentColor" }),
      h.path.attrs({ d: "M3 14.5h18M10 9.5V20", stroke: "currentColor", "stroke-width": "1.75" })
    )
