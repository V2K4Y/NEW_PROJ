# E-Library Download Functionality Documentation

This document provides a detailed explanation of the e-book download functionality implemented in the `ELibraryCard` component. It includes conditions for displaying the download icon, the download workflow, and handling ongoing downloads.

---

## 1. Conditional Download Icon Display

The download icon is displayed based on the following conditions:

1. **App Version Requirement**
   - The app must be updated to version 5.0 or later.
   - Check: `isAppUpdatedToLatestVersion(5.0)`

2. **E-book Not Already Downloaded**
   - The e-book should not already exist in the downloaded e-book data.
   - Check: `Object.keys(downloaded_ebook_data).includes(data[0])`

3. **Platform-Specific Conditions**
   - The app must be opened in the native app.
     - Check: `!isIosMwebOpened()`
   - **mWeb:** Downloads must be allowed by the admin and the browser must not be Safari.
     - Check: `allow_e_books_download` and `!isSafariBrowser()`

4. **Download Completed Icon**
   - If the e-book is already downloaded or the download is complete, a "download completed" icon is displayed.

---

## 2. Download Workflow

The download workflow handles the e-book download process and differs slightly for iOS/android and mWeb platforms.

### 2.1 Triggering the Download

- When a user clicks the download icon, the `downloadEbook` method of the `ELibraryCard` is called. 
- Function is defined in custom hook `useELibraryCardData`.
- **Parameters passed to `downloadEbook`:**
  - `course_id`
  - `course_name`
  - `download_item_id`
  - `download_item_name`

### 2.2 Loader and Progress Bar Handling

- **mWeb:**
  - Calls `updateLoaderState` to set `api_call_data_loading` to `true`, displaying a loader.
  - The progress bar is not used; the loader remains until the download completes.
- **iOS / Android:**
  - Calls `updateProgressBarState` to set `show_progress_bar` to `true`, displaying a circular progress bar.

### 2.3 Retrieving the Download URL

- The `getEbookData` method retrieves the e-book's download URL from the server.
- **API Request Parameters:**
  - `action`: `get_ebook_course_selected_ebook_open_url`
  - `course_id`
  - `dropbox_ebook_file_id`
  - `request_for_download`: indicates that this is a download request.
- On success, the server response contains `ebook_data` including:
  - `dropbox_temp_link` (temporary file URL)
  - `l2_id` (e-book ID)

### 2.4 Handling the Download

- The callback function in `getEbookData` calls `downloadData` to handle the actual file download.
- **Parameters passed to `downloadData`:**
  - `l2_id`, `l2_name`, `course_id`, `course_name`, `download_item_id`, `download_item_name`
  - `download file url`
  - `download_type`: `'elib_ds'` (indicates e-book download)
- **Callback Functions:**
  1. `updateProgressBarState`: Toggles progress bar visibility.
  2. `errorStateHandler`: Handles download errors.
  3. Completion callback: Updates `ebook_download_completed` to `true` and triggers `updateDownloadedData`.
  4. Progress callback: Updates `download_percent` for the progress bar.
  5. `updateLoaderState` & `updateLoaderText`: Manages loader state and text.

### 2.5 mWeb Specifics

- Loader is displayed via `api_call_data_loading = true`.
- Progress bar is **not used**; the loader remains until download completion.
- The `downloadData` function handles the download in the browser context (no native bridge).
- **Safari Browser:** Download icon is hidden due to Safari limitations in downloading PDFs.

### 2.6 Component Mount Actions

- On mounting, `getDownloadedData` makes an API call to fetch the latest downloaded e-book data.
- Updates the `downloaded_ebook_data` state.
- Hides loader by setting `api_call_data_loading` to `false`.

---

## 3. Ongoing Download Handling

- When component mounts, if `window.ongoing_download_data` exists and matches the current course and e-book ID:
  - `downloadData` is called to update the ongoing download.
- Ensures ongoing downloads are tracked, updating:
  - `download_percent` state
  - Overriding `window` functions for progress and completion callbacks.