# effect-table

A headless data table for Effect: table state as a Schema, pure row logic, and
adapters for UI frameworks. `ROADMAP.md` lists what is done and planned.

## Rules

1. **Check Effect UI first.** Before building any part, behaviour or helper,
   read the installed source in `node_modules/effect/src/ui` (the kit is in
   `ui/kit`) and the current `main` of `Effect-TS/effect`. Reuse a kit
   component where one fits, follow its conventions where none does, and say
   in the step's summary what was checked and what was reused or why not.
2. **The core depends only on `effect`.** Nothing under `src/` outside
   `src/effect-ui/` may import `effect/ui`, so other adapters can use it.
3. **Small steps.** One piece at a time, each with tests, each explained.
4. **Work is not done until `bun run validate` passes.**

## Layout

- `src/` — the core: `Column`, `TableState`, `Sorting`, `Filtering`,
  `Pagination`, `Selection`, `Visibility`, `Ordering`, `Sizing`, `Pinning`, `Faceting`, `Expanding`, `Grouping`, `Aggregation`, `Headers`, `Tree`, `Editing`, `Table`, `TableQuery`
- `src/effect-ui/` — the Effect UI adapter: `DataTable`, and `GridNavigation`, a headless component for arrow-key cell movement
- `registry/ui/data-table.ts` — the styled block for effectcn projects. After changing it run `bun run registry:build`: a test fails while `demo/public/r/data-table.json` is out of date
- `test/` — mirrors `src/`
- `demo/` — the website, `bun run demo` on port 5199: a homepage and the docs. Styled with
  Tailwind and effectcn. `demo/ui/`, `demo/lib/` and `demo/styles/` are effectcn's files, added
  with `bunx --bun shadcn@4.23.1 add @effectcn/<name> --yes`: don't edit them by hand. The CLI also writes a `src/styles`
  folder: delete it, the copies in `demo/styles/` are the ones in use. `demo/styles/site.css` is
  the site's own layer over them (palette, fonts) and is what the pages import
  - `demo/site/` — `home.ts` and `docs.ts` are the two page components, `chrome.ts` the header
    and footer they share, `nav.ts` the docs' sidebar, `code.ts` the highlighted code blocks
  - `demo/site/content/*.md` — one docs page each, compiled by Effect UI's Markdown plugin
    (`effect/ui/html/MarkdownVite`). The first line is the title, `description` in the
    frontmatter is the lead. `::Example{name="tree"}` places a live example; `islands.ts`
    lists what a page may place. The roadmap page is `ROADMAP.md` itself
  - `demo/examples/*.ts` — the live tables, each an exported `Example` component, shown on
    the homepage and in the guides
  - Adding a docs page: write the `.md`, add its name to `nav.ts`, run `bun run pages`
    (it writes `demo/docs/<name>.html`). `test/site.test.ts` fails until all three agree

## Commands

```bash
bun run validate   # typecheck, the docs' samples, then tests
bun run samples    # compile the code samples in the docs and the README
bun run test:watch
bun run demo
bun run site:build   # the static site, into dist-site/
bun run build        # what npm publishes, into dist/
bun run test:coverage   # the tests, with how much of src they run
```

## Publishing

`package.json`'s `exports` point at `dist`, which `bun run build` writes from
`src` with `tsconfig.build.json`. Tests and the demo never need a build: the
name `effect-table` points at `src` through `paths` in `tsconfig.json` and the
alias in `vitest.config.ts`, which the demo's Vite config shares. Only `dist`,
the README and the licence are published. Never publish without being asked.

A release is made by `.github/workflows/release.yml`, when a tag is pushed:

1. Set the version in `package.json` and write its section in `CHANGELOG.md`.
2. Commit and push `main`, and wait for CI.
3. Push the tag `v<version>` on that commit.

The workflow checks the tag against `package.json`, publishes to npm and
creates the GitHub release from the changelog section. npm trusts the workflow
by its file name (trusted publishing, set on npmjs.com), so no token is stored.
Ask before each push and before the tag.

## Project tools

All free for open source, each with a badge in the README:

- **Dependabot** (`.github/dependabot.yml`): weekly update pull requests. It leaves new minors of `effect` alone; those are made by hand with the peer range.
- **CodeQL** (`.github/workflows/codeql.yml`): GitHub's code scanner, on each push and weekly.
- **OpenSSF Scorecard** (`.github/workflows/scorecard.yml`): a public score for the repo's security practices. Its workflow must keep to Scorecard's rules: no write permissions at the top, and only its approved actions in the job.
- **Codecov**: CI runs `bun run test:coverage` and uploads `coverage/lcov.info`, signed in through GitHub's OIDC, so there is no token to store.

## The accessibility test

`test/accessibility.test.ts` renders every example in `demo/examples` on the
server and runs axe-core over the HTML in jsdom. A new example goes in its
`examples` list. It reads the first render only and has no layout, so contrast,
target size and anything that opens later are still checked by hand in a browser.

## The docs' code samples

`bun run samples` (part of `validate`) compiles every `ts` block in
`demo/site/content/*.md` and the README. `scripts/samples.mjs` writes each one
to `.samples/`, importing the names it assumes (`table`, `h`, `Invoice`, …)
from `test/samples/context.ts`. So a sample must be a whole statement or
expression, not a piece of an object, and a name it uses must be in the
context or declared by the sample. A page whose samples build on each other is
listed in `together` in the script and compiles as one file.
