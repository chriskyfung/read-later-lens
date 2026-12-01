# Contributing to Read Later Lens

Thank you for your interest in contributing! This guide covers everything you need to set up a local development environment, follow the project's conventions, and submit changes.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Setup](#setup)
- [Development Scripts](#development-scripts)
- [Code Style](#code-style)
- [Testing](#testing)
- [Git Hooks](#git-hooks)
- [Commit Messages](#commit-messages)
- [Pull Request Workflow](#pull-request-workflow)
- [Project Structure](#project-structure)
- [Architecture Guidelines](#architecture-guidelines)

## Prerequisites

| Tool                           | Version            | Notes                                                         |
| ------------------------------ | ------------------ | ------------------------------------------------------------- |
| [Node.js](https://nodejs.org/) | >= 24.0.0          | Enforced via `engines` in `package.json`                      |
| [pnpm](https://pnpm.io/)       | >= 12.0.0          | Enforced via `engines` and `packageManager` in `package.json` |
| Git                            | any recent version | For branching, hooks, and PRs                                 |

> **Tip:** Enable [Corepack](https://nodejs.org/api/corepack.html) (`corepack enable pnpm`) so the exact `pnpm` version pinned in `packageManager` is used automatically.

## Setup

```bash
# 1. Fork and clone your fork
git clone https://github.com/<your-username>/read-later-lens.git
cd read-later-lens

# 2. Add the upstream repository
git remote add upstream https://github.com/chriskyfung/read-later-lens.git

# 3. Install dependencies
#    This runs the `prepare` script, which installs the Husky Git hooks.
pnpm install

# 4. Start the dev server
pnpm dev
```

Then open the URL the dev server prints (usually `http://localhost:5173`).

## Development Scripts

| Command            | Description                                                               |
| ------------------ | ------------------------------------------------------------------------- |
| `pnpm dev`         | Start the Vite dev server with hot module replacement                     |
| `pnpm build`       | Build the production bundle to `dist/`                                    |
| `pnpm preview`     | Serve the production build locally for verification                       |
| `pnpm lint`        | Run ESLint on `src/` and `tests/` (check only, **zero warnings allowed**) |
| `pnpm lint:fix`    | Run ESLint with auto-fix                                                  |
| `pnpm format`      | Check formatting with Prettier (read-only)                                |
| `pnpm format:fix`  | Auto-format the whole repository with Prettier                            |
| `pnpm test`        | Run the Vitest suite once (`--passWithNoTests`)                           |
| `pnpm test:quiet`  | Same as `pnpm test`, but suppress the console output of passing tests     |
| `pnpm test:watch`  | Run Vitest in watch mode                                                  |
| `pnpm lint-staged` | Run lint-staged manually (normally invoked by the pre-commit hook)        |
| `pnpm prepare`     | Install/update the Husky Git hooks                                        |

## Code Style

- **Prettier** formats all JavaScript, JSON, CSS, and Markdown. The configuration lives in [`.prettierrc`](.prettierrc):
  - `semi: true`, `singleQuote: true`, `trailingComma: all`, `printWidth: 100`, `tabWidth: 2`, `endOfLine: lf`
- **ESLint** lints `src/` and `tests/` with the flat config in [`eslint.config.mjs`](eslint.config.mjs).
  - `eslint-config-prettier` is applied last to disable all formatting rules that would conflict with Prettier.
- **Import paths** — Use a path alias for imports that cross directory boundaries, e.g.
  `import { x } from 'src/core/state'` or `import { x } from '@/core/state'` instead of a deep
  `../../core/state` relative path. Both `src/` and `@/` map to `src/` and are declared in
  [`vite.config.js`](vite.config.js) (`resolve.alias`), [`jsconfig.json`](jsconfig.json)
  (VS Code IntelliSense), and resolved by ESLint via [`eslint.config.mjs`](eslint.config.mjs)
  (`import/resolver.vite`, which reads `vite.config.js` — single source of truth).
  `import/no-unresolved` is set to `error`, so broken imports fail lint — keep the alias
  declarations in sync if `src/` ever moves.
- **Line endings** — `.gitattributes` enforces LF (`* text=lf`). Do not commit CRLF files.
- **Editor setup** — `.vscode/settings.json` enables `formatOnSave` with Prettier as the default formatter and `prettier.requireConfig: true`. If you use another editor, configure it to respect `.prettierrc`.

Before committing, you can run a full check:

```bash
pnpm lint:fix && pnpm format:fix && pnpm test
```

## Testing

- The test suite uses [Vitest](https://vitest.dev/) with [jsdom](https://github.com/jsdom/jsdom) and [fake-indexeddb](https://github.com/dumbmatter/fakeIndexedDB).
- Tests live in the [`tests/`](tests/) directory and follow the naming convention `<area>.test.js` or `<area>-<detail>.test.js`.
- Run tests once with `pnpm test` or in watch mode with `pnpm test:watch`.
- `pnpm test` uses `--passWithNoTests`, so it succeeds even when no test files match (useful in CI for branches without test changes).
- Please add or update tests for any behavior change.

## Git Hooks

This project uses [Husky](https://typicode.github.io/husky/) to manage Git hooks and [lint-staged](https://github.com/lint-staged/lint-staged) to run checks only on staged files.

### Pre-commit

When you run `git commit`, the `pre-commit` hook runs `pnpm lint-staged`, which:

- On `*.{js,mjs,cjs}` files: runs `eslint --fix --max-warnings 0`, then `prettier --write`
- On `*.{json,css,md}` files: runs `prettier --write`

Hooks are installed automatically when you run `pnpm install` (via the `prepare` script). The `.husky/_/` helper directory is auto-generated and git-ignored; only the hook scripts themselves (e.g., `.husky/pre-commit`) are tracked.

### Bypassing hooks

If you need to skip the pre-commit hook for an urgent commit:

```bash
git commit --no-verify -m "your message"
```

Use this sparingly — CI will still run linting and tests.

## Commit Messages

This repository follows [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <summary>
```

- **type** — one of `feat`, `fix`, `refactor`, `chore`, `docs`, `test`, `style`, `perf`, `ci`, `build`, `revert`
- **scope** (optional) — the affected area, e.g. `ui`, `viz`, `search`, `io`, `db`, `deps`, `config`
- **summary** — imperative mood, lower case, no trailing period

Examples:

```
feat(io): add multi-file CSV import with conflict resolution
fix(ui): restore focus to trigger after modal close
chore(deps): upgrade vite to 8.3.0
docs(readme): document IndexedDB cache caveat
```

## Pull Request Workflow

1. Create a topic branch from `main`:
   ```bash
   git checkout main
   git pull upstream main
   git checkout -b feat/my-feature
   ```
2. Make your changes and add/update tests.
3. Ensure all checks pass locally:
   ```bash
   pnpm lint:fix && pnpm format:fix && pnpm test && pnpm build
   ```
4. Commit using Conventional Commits (the pre-commit hook will run automatically).
5. Push your branch and open a PR against `main`.
6. Keep the working tree clean and respond to review feedback.

Dependabot opens weekly PRs for dependency updates (grouped by type) — review and merge them promptly to avoid drift.

## Project Structure

```
├── index.html              # Single HTML shell (Vite entry; no runtime CDN libraries)
├── src/
│   ├── main.js             # Thin bootstrap that composes extracted modules
│   ├── components/         # Markup helpers (pure DOM element builders)
│   ├── behavior/           # View behavior (listener wiring, orchestrators, state)
│   ├── features/
│   │   ├── bookmarks/      # Bookmarks feature (presentation + behavior)
│   │   ├── domains/        # Domains feature
│   │   ├── header/         # Header feature
│   │   ├── linkage/        # Linkage/graph feature
│   │   ├── reader/         # Reader/annotation feature
│   │   ├── sidebar/        # Sidebar navigation
│   │   ├── similarityModal/  # Similarity-drawer modal
│   │   ├── trash/          # Trash / deleted bookmarks
│   │   ├── wordcloud/      # Wordcloud analytics
│   │   └── workspace/      # Bulk-action workspace
│   ├── core/               # State, filters, search parser, store
│   ├── analytics/          # NLP, tokenization, language detection, similarity
│   ├── io/                 # Import/export (CSV, JSON, SQLite)
│   ├── providers/          # Source integrations (Instapaper, etc.)
│   ├── services/           # SQL engine, storage, persistence
│   └── styles/             # CSS / Tailwind config
├── tests/                  # Vitest test suite
├── .husky/                 # Git hooks (Husky)
├── eslint.config.mjs       # ESLint flat config
├── .prettierrc             # Prettier config
└── .prettierignore         # Prettier ignore rules
```

## Architecture Guidelines

- Keep `src/main.js` as the **thin bootstrap** that composes extracted modules — do not grow it into a monolith.
- Preserve the **component-markup vs. view-behavior separation**:
  - Markup helpers live in `src/components/` (pure functions that return DOM elements).
  - Listener wiring and view behavior live in `src/features/<area>/behavior/` and `src/app/`.
- **Escape anything that came from imported data before it becomes markup.** File names, titles, previews, tags, URLs and domains are untrusted — a downloaded file's name or a CSV/JSON cell is attacker-influenceable. Pass them through `escapeHtml()` (`src/utils/dom/`) inside markup builders, or write them with `textContent` instead of `innerHTML`; never sanitize them on import (that would corrupt the data and break export round-trips). ESLint's `no-restricted-syntax` rule fails any `innerHTML` / `insertAdjacentHTML` assignment built from an interpolated template — an already-escaped template opts out locally with an `eslint-disable-next-line` comment that states why (see `src/features/similarityModal/behavior/`), and the audit in `tests/dom-xss-sinks.test.js` covers every registered data-fed builder.
- **Harden exported CSV cells against formula injection.** A cell starting with `=`, `+`, `-`, `@`, TAB or CR is evaluated as a formula (and historically a DDE command) when the user opens the export in a spreadsheet, so the same untrusted data that is escaped for markup is also dangerous on the way out. Route the rows through `hardenRecordsForCsv()` (`src/utils/csv.js`) immediately before `Papa.unparse` in `src/io/export/` — both the per-source save and the unified CSV export. Harden a **copy**: the in-memory records, and therefore the JSON and SQLite exports, must stay byte-faithful. Judge arrays (`tags`) on the joined cell text, not per element, so a list like `news,=1+1` round-trips unchanged instead of picking up a spurious quote. JSON and SQLite exports deliberately stay untouched — spreadsheets are not a threat model for them.
- **Reproduce a source's CSV dialect through the unparse config, never by editing the emitted string.** `Papa.parse` reports the delimiter and line terminator it detected on `results.meta`; capture both at import (`captureCsvDialect` in `src/utils/csv.js`) and pass them to `Papa.unparse` via `csvUnparseConfig(file.csvDialect)`. Post-processing the output is the tempting shortcut and it is wrong: Papa quotes a cell only when it contains the _configured_ delimiter, so swapping `,` for `;` afterwards writes bare semicolons into cells that were never quoted. Validate what you capture — Papa gates the delimiter on the parse side and re-checks the same four characters on the unparse side, but validates neither the delimiter's length, nor a control character, nor the newline at all, so a value read from a file and handed back must be whitelisted first (keeping the half of the dialect that is usable), and re-apply that whitelist where the value is consumed rather than only where it is captured: being the sole validating caller is a property of today's call graph, not of the field, and a cache written by a later version must not be able to emit an unreadable file. State the RFC 4180 defaults explicitly instead of omitting the config, so an unknown dialect is a decision rather than a dependency on the library's own default.
- **End-user-facing copy** is currently **Traditional Chinese (zh-TW)**; preserve that unless intentionally changing the localization approach.
- The app is **fully client-side** — do not introduce server-side calls or transmit user data anywhere.

## Test colocation

This project uses a **hybrid** test arrangement pattern:

- **1:1 source↔test modules** — tests that map to a single source module get colocated beside that module.  
  Example: `src/core/guard.test.js` alongside `src/core/guard.js`; `src/features/bookmarks/components/card.test.js` alongside `src/features/bookmarks/components/card.js`; `src/utils/id.test.js` alongside `src/utils/id.js`.

- **Cross-module integration suites** — tests that exercise multiple modules, a whole view, or app startup remain in the flat `tests/` directory.  
  Example: `tests/views-linkage.test.js`, `tests/io-importer.test.js`, `tests/views.test.js`, `tests/main-startup.test.js`, `tests/paths-alias.test.js`.

### Migration pattern (one slice at a time)

Each migration is a revertible commit slice:

1. `cp tests/X.test.js src/.../X.test.js`
2. Rewrite relative imports from `../src/...` → `./...` (leveraging the already-configured `@/` and `src/` Vite/ESLint aliases)
3. `npx vitest run src/.../X.test.js` → verify passing
4. `npx eslint src/.../X.test.js` → verify clean
5. `git add src/.../X.test.js && git rm tests/X.test.js && git commit -m "✅ test: colocate X test beside source"`

The vitest config in `vite.config.js` includes both `src/**/*.test.js` and `tests/**/*.test.js`; test files are excluded from coverage percentages so colocation doesn't distort source coverage thresholds.

### Why hybrid?

- **Problem**: 65 flat test files with no mechanical `source ↔ test` mapping; finding a test for a given source file requires grep. Problem worsens as the tree grows.
- **Choice**: Hybrid colocation — 1:1 source↔test modules get colocated beside source; cross-module integration suites stay in flat `tests/`. This matches the project's just-completed feature-based source layout and the incremental, revertible commit pattern already in the git history.
- **Why not full colocation**: Some suites (views, io, main-startup, linkage) exercise multiple modules with no single source owner — they rightfully remain in `tests/`.
- **Why not move everything**: Would create excessive path depth in `src/`, duplicate the integration surface, and risk moving tests that genuinely span module boundaries.

### Verification already performed

- All 9 migrated suites: `vitest run` passes (121 tests total)
- ESLint clean on every staged file (lint-staged ran automatically per pre-commit hook)
- `git diff --check`: no whitespace errors
- Full suite + build deferred to CI per AGENTS.md (config change only affects test discovery, not build logic)

## License

By contributing, you agree that your contributions will be licensed under the [GNU AGPL-3.0](LICENSE).
