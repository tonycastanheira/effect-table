---
description: effect-table is a headless data table for Effect UI. It keeps the table's state and works out which rows to show. You write the markup.
---

# Welcome to effect-table

## Why effect-table?

### A table is mostly state

A data table looks like markup, but most of the work is deciding what to show: which rows match the filters, in what order, on which page, and which of them are selected. That work is the same in every table, and it is easy to get subtly wrong.

effect-table does that work and nothing else. It has no styles and adds no elements of its own, so the table looks the way your product looks.

### Built on what Effect already has

It aims to be for Effect what TanStack Table is for React, and it leans on Effect instead of bringing its own ideas:

- The columns come from a `Schema`, so a field is described once.
- The table's state is a `Schema`, so state read from a URL or from storage is checked before it is used.
- The controls are the ones in Effect UI's kit: `Input`, `Select`, `Menu`, `Switch` and the rest.

::Features

> **Status: early.** effect-table is on npm as version 0.1. Effect UI is itself marked experimental, so this API will change with it. It is a community project and is not affiliated with Effectful Technologies.

## Your learning path

::Path

## Keep going

Once the first table works, the guides each take one feature and show it running:

- [Sorting and filtering](sorting-and-filtering.html), with every column control in one table.
- [Editing](editing.html), with drafts checked against the row's Schema.
- [Virtual rows](virtual-rows.html) and [server-side rows](server-side-rows.html), for data too large to draw or to hold.

The [roadmap](roadmap.html) lists what is done and what is planned.
