# jsonme

A lightweight, modular, zero-dependency interactive JSON editor and field extractor built with vanilla HTML, CSS, and ES Modules—designed to simplify everyday JSON inspection, formatting, and data extraction workflows.

## Features

- **Live JSON Validation**: Real-time syntax checking with error messages and line/column reporting.
- **Split-Pane Editor & Tree View**: Edit raw JSON on the left and inspect a collapsible, color-coded tree on the right.
- **Formatting & Transformation**:
  - **Format / Prettify** with configurable indentation (`2 spaces`, `4 spaces`, or `Tab`).
  - **Minify** to strip all unnecessary whitespace.
  - **Sort Keys** alphabetically (recursive across nested objects).
- **Tree Navigation & Search**:
  - Expand / Collapse individual nodes, **Expand All**, and **Collapse All**.
  - Live **Filter** input to search keys and values in the tree.
  - Click any node to inspect its **JSONPath** (e.g., `$.settings.theme`) in the status bar.
- **Extract Field Values**:
  - Switch to the **Extract Values** tab to list all values for any field name (e.g., `name`) or dot/bracket path (e.g., `users.email`, `$.items[0].id`).
  - Built-in key autocomplete suggestions from the active JSON document.
  - Filter options for **Unique only** and **Skip null**, plus one-click **Copy JSON** (array) and **Copy Lines**.
- **File & Clipboard Operations**:
  - **Import** `.json` files from disk.
  - **Export** current content as `data.json`.
  - **Copy** to clipboard and **Load Sample** data.
- **Editor Ergonomics**:
  - Synchronized line numbers and live `Ln / Col` cursor indicator.
  - `Tab` key indentation and `Ctrl+Shift+F` (or `Cmd+Shift+F`) format shortcut.
  - **Dark / Light Theme** toggle with `localStorage` persistence.
  - Auto-saves editor content in `localStorage`.
- **Live Statistics**: Byte size, key count, and maximum nesting depth in the status bar.

## Project Structure

```text
jsonme/
├── .github/
│   ├── ISSUE_TEMPLATE/     # Bug report and feature request templates
│   └── workflows/ci.yml    # GitHub Actions CI running unit tests
├── .gitignore              # Ignored files and directories
├── CODE_OF_CONDUCT.md      # Community code of conduct
├── CONTRIBUTING.md         # Contribution guidelines
├── DOCS.md                 # Architecture and module API documentation
├── LICENSE                 # MIT License
├── README.md               # Project overview, usage, and changelog
├── index.html              # Application shell and layout
├── package.json            # Scripts for running tests and local server
├── src/
│   ├── app.js              # UI state, event wiring, and persistence
│   ├── json-utils.js       # Pure JSON parsing, formatting, sorting, extraction, and stats
│   ├── styles.css          # Theme variables and responsive split-pane styles
│   └── tree-view.js        # Collapsible JSON tree renderer and search filter
└── tests/
    └── json-utils.test.js  # Unit tests using Node's built-in test runner
```

## Quick Start

Because the app uses ES Modules (`type="module"`), serve it over a local HTTP server:

```bash
# Using Python (included in package.json)
npm run serve

# Or using Node / npx
npx serve .
```

Then open `http://localhost:8080` in your browser.

## Running Tests

```bash
npm test
```

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Tab` | Insert indentation at cursor |
| `Ctrl+Shift+F` / `Cmd+Shift+F` | Format / Prettify JSON |

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) and our [Code of Conduct](CODE_OF_CONDUCT.md) before submitting a pull request.

## License

This project is open source and available under the [MIT License](LICENSE).

## Changelog

### v0.2.0
- Added **Extract Values** tab to list all values for a requested field name or dot/bracket path, with key autocomplete, **Unique only** / **Skip null** filters, and **Copy JSON** / **Copy Lines** actions.

### v0.1.0
- Initial release of the JSON Editor with raw editor, interactive tree view, validation, formatting, minifying, key sorting, search filter, JSONPath inspection, import/export, theme toggle, unit tests, and documentation.
