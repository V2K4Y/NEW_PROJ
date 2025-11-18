# Progressive Web App (PWA) - Manifest Generation and Installation Handling

---

## Overview

This documentation covers the **automatic generation and management of PWA (Progressive Web App) manifests** and how installation is handled for Instant Android Apps.

Relevant files:
- `pwa_app.js`
- `generate_manifest_for_pwa_android_app.py`

---

## Key Changes and Automation

**Earlier:**
- The manifest generation script (`generate_manifest_for_pwa_android_app.py`) had to be executed manually.

**Now:**
- **Manual execution is no longer required.**
- `generateManifestForClient` is called automatically from `wl_admin.py` whenever the **Android App Logo** is updated via:
  > **WL Admin Panel > Settings > Update Site Info > Company Details section**
- This ensures that every logo update results in the correct and latest manifest file without any manual intervention.

**Manifest Removal:**
- If the user **saves the Android App URL** inside the same page under:
  > **Footer URL Section > App > Android App URL**,
  the previously generated manifest gets **removed automatically**.

Currently, this flow is **used only for Instant Android App**.

---

## Script Details

### 1. `generate_manifest_for_pwa_android_app.py`
- Generates a fresh `manifest.json` dynamically.
- Fetches client details, logos, and feature access.
- Auto-converts and resizes logos if needed.
- Adds appropriate screenshots based on client features like:
  - Live classes
  - Video courses
  - E-library
  - Tests

The manifest is saved inside the client's specific media path.


### 2. `pwa_app.js`
- Handles PWA installation events on the frontend.
- Shows **Install Banner** when `beforeinstallprompt` event is triggered.
- Deletes specific cookies (`eg_fto`) during install prompt to ensure user experience.
- Dynamically shows or hides install buttons based on:
  - Browser support
  - Whether the Android App URL is configured
  - User cookie settings.
- Redirects users opening the app's homepage in standalone PWA mode.
- Loads and validates the PWA manifest automatically.


---

## How the Flow Works

| Action | Result |
|:-------|:-------|
| Admin updates Android App Logo | `generateManifestForClient` is triggered to auto-generate a fresh `manifest.json`. |
| Admin updates Android App URL | Existing PWA `manifest.json` is **deleted**. |
| User installs app via web browser | `pwa_app.js` triggers install prompt, cleans old cookies, manages UI. |
| User opens app in standalone PWA mode | Cookies and UI settings adapt to PWA environment. |


---

## Important Notes

- **Manifest Auto-generation** works only if the **Instant Android App** mode is active.
- Ensure the `.env` file is configured properly with PostgreSQL DB credentials for the backend script.
- Generated manifest dynamically adapts based on client features (live classes, tests, etc.).
- Image processing uses Pillow (PIL) for resizing and format corrections.


---

## Setup Requirements

  - Browser must support `beforeinstallprompt` event for PWA install.


---

