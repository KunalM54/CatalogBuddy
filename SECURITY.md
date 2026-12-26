# Security Policy

## Privacy & Data Architecture

CatalogBuddy is designed to operate **100% locally** inside the user's browser:
- All profiles and settings are stored exclusively in `chrome.storage.local`.
- No data is transmitted to external servers, analytics providers, or third-party APIs.
- Host permissions are restricted to `*://supplier.meesho.com/*` and `*://*.meesho.com/*`.
- The extension never auto-submits or publishes listings on behalf of the user.

## Reporting a Vulnerability

If you discover a security or privacy vulnerability in CatalogBuddy, please **do not** open a public issue with exploit details.

Instead, report it privately using GitHub's **Security → Advisories → Report a vulnerability** feature on this repository, and include:
- A clear description of the issue and potential impact
- Steps to reproduce or a minimal proof of concept
- Any suggested fix, if available

We will acknowledge your report and work on a fix as quickly as possible.
