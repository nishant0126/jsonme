# Contributing to jsonme

Thank you for considering contributing to **jsonme**!

## Development Setup

1. Fork and clone the repository.
2. Serve the project locally using Python or Node:
   ```bash
   npm run serve
   ```
3. Run the unit tests:
   ```bash
   npm test
   ```

## Guidelines

- Keep the project zero-dependency (vanilla HTML, CSS, and ES Modules).
- Put pure JSON/data logic in `src/json-utils.js` (or a new focused module in `src/`) without DOM dependencies so it can be unit-tested in Node.js.
- Add unit tests in `tests/` for any new utility functions or bug fixes.
- Update `README.md` and `DOCS.md` when adding or changing features.
- Ensure no personal data, secrets, API keys, or local machine paths are committed.

## Submitting Changes

1. Create a feature branch (`git checkout -b feat/my-feature`).
2. Make your changes and run `npm test`.
3. Commit with a clear message and open a Pull Request.
