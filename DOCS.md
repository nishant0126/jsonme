# jsonme Documentation

This document describes the internal architecture, module responsibilities, and public functions of **jsonme** so new features can be added cleanly.

## Architecture Overview

The application follows a simple, zero-build ES Module architecture:

1. **Pure Data Layer (`src/json-utils.js`)**: Stateless functions for parsing, error position extraction, formatting, minifying, recursive key sorting, JSONPath formatting, and structural statistics. This layer has no DOM dependencies and is unit-tested in Node.js.
2. **View Layer (`src/tree-view.js`)**: Renders the parsed JSON object into an interactive DOM tree with expand/collapse state, type-specific styling, and recursive search filtering.
3. **Controller Layer (`src/app.js`)**: Manages application state (`parsedData`, `isValid`, `collapsedPaths`, `selectedPath`, `searchQuery`), binds DOM events from `index.html`, and persists content/theme in `localStorage`.

---

## Module Reference

### `src/json-utils.js`

- `parseJsonWithDetails(text: string)`
  - Returns `{ ok: true, data }` on valid JSON, or `{ ok: false, error, line, column }` on syntax error.
- `formatJson(text: string, indent?: number | string)`
  - Parses and re-serializes JSON with the specified indentation (default `2`).
- `minifyJson(text: string)`
  - Parses and serializes JSON without whitespace.
- `sortJsonKeys(value: any, descending?: boolean)`
  - Recursively sorts object keys alphabetically while preserving array element order.
- `formatJsonPath(path: (string | number)[])`
  - Converts a path array (e.g. `['users', 0, 'name']`) into a JSONPath string (`$.users[0].name`).
- `getJsonStats(data: any, rawText?: string)`
  - Computes `{ bytes, totalNodes, keyCount, maxDepth }`.
- `collectAllKeys(data: any)`
  - Returns a sorted `string[]` of all unique object key names in `data` (used for field autocomplete).
- `extractFieldValues(data: any, query: string, options?: { unique?: boolean, skipNull?: boolean })`
  - Extracts matching values and their JSONPaths by simple key name (recursive) or dot/bracket path (`users.name`, `$.users[0].name`, `items[].id`). Returns `{ items: Array<{ value, path }>, totalMatches }`.

### `src/tree-view.js`

- `renderJsonTree(container: HTMLElement, data: any, options)`
  - Renders the collapsible tree into `container`.
  - Supported `options`: `searchQuery`, `collapsedPaths`, `selectedPath`, `onSelect(pathStr)`, `onToggle()`.
- `collectCollapsiblePaths(data: any)`
  - Returns a `Set<string>` of all non-root object/array JSONPaths, used by **Collapse All**.

### `src/app.js`

- Persists editor text under `localStorage` key `json-editor-content`.
- Persists theme (`dark` | `light`) under `localStorage` key `json-editor-theme`.

---

## Adding New Features

When adding a new feature:
1. Place pure data/JSON logic in `src/json-utils.js` (or a new focused module in `src/`).
2. Add unit tests in `tests/`.
3. Wire UI controls in `index.html`, `src/styles.css`, and `src/app.js`.
4. Update `README.md` (Features & Changelog) and `DOCS.md` (Module Reference & Architecture).
