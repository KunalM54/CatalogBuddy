# Changelog

All notable changes to **CatalogBuddy** will be documented in this file.

## [1.2.0] - 2026-12-26

### Changed
- Rebranded from OrderBuddy to **CatalogBuddy** for clarity on catalog autofill.
- Hardened `manifest.json` by removing development-only `localhost`, `127.0.0.1`, and `file:///*` host permissions and restricting `web_accessible_resources` to `icons/*` on Meesho domains.
- Removed unused legacy files (`floating-widget.js`, `training-mode.js`, unused font assets).

### Added
- Open-source documentation and governance: `LICENSE` (MIT), `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `CHANGELOG.md`.
- GitHub issue templates, pull request template, and CI validation/packaging workflow.
