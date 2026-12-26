# CatalogBuddy — Fast Catalog Autofill for Meesho

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Manifest V3](https://img.shields.io/badge/Chrome%20Extension-Manifest%20V3-green.svg)](manifest.json)

> An open-source, privacy-first Chrome Extension (Manifest V3) built for Meesho sellers to eliminate repetitive form filling, manage multi-category listing profiles, and speed up catalog creation on `supplier.meesho.com`.

> [!WARNING]
> **Security & Use at Your Own Risk:** Due to rising cyberattacks, malware, and tampered browser extensions, always make sure you download **CatalogBuddy** only from the official GitHub repository (`https://github.com/KunalM54/CatalogBuddy`) and review the source code before loading it in Developer Mode. This software is provided **"as-is"** under the MIT License without warranty—use this tool at your own risk.

---

## Key Features

- **Docked On-Page Sidebar:** Full-height assistant on `supplier.meesho.com` catalog pages, toggled from the Chrome toolbar icon.
- **100% Dynamic Auto Capture:** Scans and captures standard inputs, textareas, selects, and custom React / Ant Design dropdowns across any product category.
- **One-Click Autofill:** Populates captured fields using React-compatible value setters and synthetic events with green highlight verification.
- **Multi-Category Profiles & Local Backup:** Create, switch, duplicate, export, and import profiles as local JSON files.
- **100% Manual Control & Offline Privacy:** Never auto-submits or clicks "Submit Catalog to QC". Uses only `chrome.storage.local` with zero external network calls or tracking.

---

## Installation (Developer Mode)

1. Clone or download this repository:
   ```bash
   git clone https://github.com/KunalM54/CatalogBuddy.git
   ```
2. Open Google Chrome and go to `chrome://extensions`.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the cloned project folder.

---

## Usage

### On Live Meesho Supplier Panel
1. Open [supplier.meesho.com](https://supplier.meesho.com) and go to **Catalog Uploads → Add Single Catalog**.
2. Click the **CatalogBuddy** extension icon to open the sidebar.
3. Enter a profile name (e.g., `Baby Godadi`) and click **Auto Capture All Fields**.
4. On future listings of the same category, select the profile and click **One-Click Autofill Form**.
5. Review all fields, upload images, and click **Submit Catalog** manually.

### Offline Testing
1. Open `test-page/meesho-mock-listing.html` in Chrome.
2. Click the **CatalogBuddy** toolbar icon to inject the sidebar and test **Auto Capture** and **One-Click Autofill** across all 34 simulated fields.

---

## Contributing & Security

- Contributions are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
- To report a security issue, see [SECURITY.md](SECURITY.md).

## License

Licensed under the [MIT License](LICENSE).
