# Contributing to CatalogBuddy

Thank you for your interest in contributing to **CatalogBuddy**!

---

## Getting Started

1. **Fork** the repository on GitHub and clone your fork locally:
   ```bash
   git clone https://github.com/<your-username>/CatalogBuddy.git
   cd CatalogBuddy
   ```
2. Create a new branch for your change:
   ```bash
   git checkout -b fix/my-improvement
   ```
3. Load the extension in Chrome:
   - Open `chrome://extensions`
   - Enable **Developer mode**
   - Click **Load unpacked** and select the project root directory

---

## Testing Changes

- **Offline Sandbox:** Open `test-page/meesho-mock-listing.html` in Chrome and click the CatalogBuddy toolbar icon to inject the sidebar. Verify that:
  - **Auto Capture All Fields** captures all 34 fields cleanly.
  - **One-Click Autofill Form** populates inputs and custom dropdowns accurately.
  - **Profile Manager** (`options/options.html`) creates, edits, exports, and imports profiles without console errors.
- **No Auto-Submit:** Never add code that clicks submit/publish buttons on seller portals. Manual seller review before submission is a strict project guarantee.
- **Privacy First:** Do not add analytics, telemetry, or external network requests.

---

## Pull Request Guidelines

1. Keep changes focused and well-scoped.
2. Do not commit personal data, screenshots with real seller credentials, or `node_modules/` / `dist/` artifacts.
3. Ensure `manifest.json` remains valid JSON and passes CI checks.
4. Open a Pull Request against `main` using the PR template and describe how you tested your changes.
