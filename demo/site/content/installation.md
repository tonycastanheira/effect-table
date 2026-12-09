---
description: Add effect-table to a project that uses Effect 4.2, or run the examples from a copy of the repository.
---

# Installation

## Requirements

effect-table needs `effect` 4.2. That version includes Effect UI, which the `effect-table/effect-ui` adapter is written for. Effect UI is experimental and can change in any minor release, so effect-table follows one minor of `effect` at a time.

## Add it to a project

```bash
npm install effect-table effect
```

## Run the examples from the repository

```bash
bun install
bun run demo
```

`bun run demo` serves this site, with every example, at `http://localhost:5199`.

## The two imports

| Import | What it is |
| :-- | :-- |
| `effect-table` | The core: columns, table state and row models. Pure functions that depend only on `effect`, so they also run on a server or in a test. |
| `effect-table/effect-ui` | `DataTable`, the adapter for Effect UI, and `GridNavigation`. |

```ts
import { Column, Table, TableState } from "effect-table"
import { DataTable } from "effect-table/effect-ui"
```

## Working on effect-table itself

```bash
bun run validate
```

This runs the type checker, then the tests. `bun run build` writes what npm publishes to `dist`.
