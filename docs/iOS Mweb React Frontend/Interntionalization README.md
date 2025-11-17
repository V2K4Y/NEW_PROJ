# Internationalization (Multilanguage) Support Documentation

## Overview

- This project supports multiple languages through the use of the `i18n` internationalization library. The configuration and language resources are managed in the `i18n.js` file, which contains the necessary JSON for each supported language.

- The `useLanguageSetup` hook is a custom React hook. It is responsible for:
    - Initializing the list of available languages based on client metadata.
    - Setting the application's current language during the initial load.
    - Updating the document direction (LTR or RTL) whenever the active language changes.
    - The hook returns a boolean state, `is_language_set`, which indicates whether the language setup process has completed. This state can be used to conditionally render components or display loading states until the language is properly initialized.


## Step-by-Step Explanation

Below is a detailed breakdown of the code's execution flow.

### 1. State Initialization
- `const [is_language_set, setIsLanguageSet] = useState(false);`
  - Initializes a state variable `is_language_set` to `false`. This tracks whether the language setup is complete.
- `const { i18n } = useTranslation();`
  - Retrieves the `i18n` instance from `react-i18next` for language changing and direction detection.


### 2. useEffect Hook Setup
- The effect runs automatically on component mount.
- It defines an inner function `updateAvailableLanguagesAndChangeLanguage(client_meta_data)` to handle language parsing and switching.
- It fetches or retrieves client metadata to determine available languages.
- Finally, it sets the document's text direction based on the current language.


### 3. Parsing Available Languages (Inside `updateAvailableLanguagesAndChangeLanguage`)
- `const parsed_client_meta_data = JSON.parse(client_meta_data);`
  - Parses the client metadata string into a JSON object.
- `const available_languages = (JSON.parse(parsed_client_meta_data.allowed_languages)).map(item => JSON.parse(item));`
  - Extracts and parses the `allowed_languages` array from metadata. Each item is assumed to be a stringified array like `[id, name]`.
- Reduces the languages into a mapped object:
  - Base mapping: English (`en`, "ENG"), Arabic (`ar`, "عربي").
  - If app version >= 7.0 (via `isAppUpdatedToLatestVersion(7.0)`), adds Hindi (`hi`, "हिन्दी") and Spanish (`es`, "ESP").
  - Only includes languages that match the predefined mapping.
  - Result: An object like `{ en: { id: '1', name: 'English', symbol: 'ENG' }, ... }`.
- `setAvailableLangauges(languages);`
  - Stores the mapped languages using the utility function.
- If running in iOS/Android (`isIosOrAndroidOpened()`), sets `is_language_set` to `true` early.


### 4. Language Change Function (Inside `updateAvailableLanguagesAndChangeLanguage`)
- Defines `changeLanguage(lang_id)`:
  - Maps language IDs to i18n codes: `'1' -> 'en'`, `'15' -> 'ar'`, `'2' -> 'hi'`, `'14' -> 'es'`.
  - If the ID is valid, calls `i18n.changeLanguage(lang_map[lang_id])` to switch the language.
  - Sets a cookie: `setCookie('lang', lang_id, 0, false);` (persistent cookie, non-secure).


### 5. Determining and Setting the Language
- Checks for saved language: `const saved_lang_id = getCookie("lang");`
  - If exists, calls `changeLanguage(saved_lang_id)` to apply it.
- If no saved language:
  - Retrieves available languages: `const get_available_lang_obj = getAvailableLangauges();`
  - If available:
    - Converts to array of entries.
    - If in iOS/Android:
      - Defines a window function `setAppLanguage(lang_code)` to change language based on code.
      - Posts a message to the native bridge: `window.webkit.messageHandlers.eg_bridge.postMessage(...)` to request the device's language code (action: `'get_language_code'`).
    - If only one language is available, auto-sets it: `changeLanguage(get_available_languages_array[0][1]['id']);`.


### 6. Fetching Client Metadata
- Attempts to get metadata from cookie and local storage: `getCookie('client_meta')` and `localStorage.getItem('client_meta_data')`.
- If both exist, calls `updateAvailableLanguagesAndChangeLanguage(client_meta_data)`.
- If not (e.g., direct URL access):
  - Calls API: `egAPICall("/api/v1/generic_handler?action=get_client_meta", ...)`
    - On success (`resp.status` true): Stringifies and stores `resp.result.data.local_storage_data` in local storage as `'client_meta_data'`.
    - Then calls `updateAvailableLanguagesAndChangeLanguage` with the new data.
    - On failure or error: If in iOS/Android, sets `is_language_set` to `true`.
- Error callback: If in iOS/Android, sets `is_language_set` to `true`.


### 7. Setting Document Direction
- `document.body.dir = i18n.dir();`
  - Updates the body's `dir` attribute to `'ltr'` or `'rtl'` based on the current language (e.g., Arabic is RTL).


### 8. Return Value
- Returns `is_language_set`: `true` once setup is complete (or on failure in mobile contexts), allowing the app to proceed.


## NOTE
1. In app, user can switch the language from menu sidebar i.e. from `Settings` option.
2. In mWeb, user can switch the language from header.