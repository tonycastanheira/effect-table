---
description: What the parts do for you, what stays yours, and what has and has not been checked.
---

# Accessibility

effect-table aims at WCAG 2.2 level AA. A headless library can't promise that for your table, since the markup is yours. It can make the right thing the easy thing.

## What the parts set

- `columnHeader` sets `scope="col"` and, while its column is sorted, `aria-sort`.
- `selectAll` shows the mixed state while only some of the page is selected.
- `groupButton` and `expandButton` set `aria-expanded`.
- `treeRow` sets a row's level and its place among its siblings, for a treegrid.
- `sortButton` and the page buttons are disabled, with the attribute, when they can do nothing.
- `editInput` sets `aria-invalid` while its draft is refused.

## Keyboard

Every control is a native element or a kit component, so Tab reaches it and Space and Enter work it.

- Columns move with the keyboard through the kit's `SortableList`, and resize through a slider.
- `columnMenu` gives each column "Move left", "Move right", "Narrower", "Wider" and "Reset width", so nothing needs a drag. This is WCAG 2.5.7.
- `GridNavigation` makes a table one Tab stop and moves between cells with the arrow keys. Pass the controls inside cells through its `control` part, so Tab doesn't stop at each of them and Enter reaches them.

## What stays yours

- **Names.** Give the table a caption, and give the search field, the checkboxes and the icon buttons a label.
- **Contrast and target size.** The library has no styles, so these come from yours.
- **Announcements.** Say in a status line how many rows match, as the examples do.

## What has been checked

Every example on this site was checked in light and dark for names, roles, contrast and target size, and worked through with the keyboard alone.

The test suite also runs [axe-core](https://github.com/dequelabs/axe-core) over each example's first render, so a control that loses its name or an ARIA attribute in the wrong place fails the build. That check has limits: it sees no colour contrast, no target sizes, and nothing that opens after the first render, such as a menu.

Not yet done: a pass with VoiceOver and NVDA, touch, and a right-to-left layout in a browser. The [roadmap](roadmap.html) lists the open items.
