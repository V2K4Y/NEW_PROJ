# Video Download Functionality Documentation

This document provides a detailed explanation of the video download functionality implemented in the `VideoListCard` component for both app and mobile web (mWeb) platforms. It includes conditions for displaying the download icon, the download workflow, and handling ongoing downloads.

---

## 1. Conditional Download Icon Display

The download icon is displayed based on the following conditions:

1. **App Version Requirement**
   - The app must be updated to version 5.5 or later.
   - Check: `isAppUpdatedToLatestVersion(5.5)`

2. **Video Not Already Downloaded**
   - The video should not already exist in the downloaded videos data.
   - Check: `Object.keys(downloaded_videos_data).includes(data[0])`

3. **Access Permission**
   - The video must be free (`data[4]`) or the course is purchased (`video_course_api_response.video_course_details[7]`).

4. **Platform-Specific Condition**
   - The app must not be opened in iOS mWeb.
   - Check: `!isIosMwebOpened()`

5. **Download Completed Icon**
   - If the video is already downloaded or the download is complete, a "download completed" icon is displayed.

---

## 2. Download Workflow

The download workflow handles the video download process and ensures smooth user experience.

### 2.1 Triggering the Download

- When a user clicks the download icon, the `downloadVideo` method of the `VideoListCard` is called.
- Function is defined in custom hook `useVideoListCard`.
- **Parameters passed to `downloadVideo`:**
  - `course_id`
  - `course_name`
  - `download_item_id`
  - `download_item_name`
  - `video_duration`

### 2.2 Progress Bar Handling

- Calls `updateProgressBarState` to set `show_progress_bar` to `true`, displaying a circular progress bar.

### 2.3 Retrieving the Download URL

- `downloadVideo` constructs an API request to retrieve the video's download URL.
- **API Request Parameters:**
  - `action`: `get_video_course_selected_video_play_url`
  - `course_id`
  - `dropbox_ebook_file_id`
  - `request_for_download` (indicates a download request)

- **API Response:**
  - `download_video_api_response` object includes:
    - `temp_link`: Default download URL
    - `multi_temp_links_ds`: Optional array of multi-quality download links
    - `container_format`: Video format (e.g., WebM or MP4)
    - `l2_name`: L2 name associated with the video

### 2.4 Selecting the Download Link

- If `multi_temp_links_ds` is available:
  - Select the second-highest quality: `multi_temp_links_ds[multi_temp_links_ds.length - 2][1]`
  - If only one quality is available, use that: `multi_temp_links_ds[0][1]`
- If `multi_temp_links_ds` is not available and the video is in WebM format:
  - Abort the download
  - Display an error modal via `showVideoPlayerErrorDialogMsg` informing the user to wait for MP4 conversion
  - Estimated wait time is based on `video_duration`

- The selected URL is stored as `download_video_url` for the download process.

### 2.5 Handling the Download

- Calls `downloadData` utility function to handle the actual file download.
- **Parameters passed to `downloadData`:**
  - `l2_id`, `l2_name`, `course_id`, `course_name`, `download_item_id`, `download_item_name`
  - `download file url`
  - `download_type`: `'video_ds'` (indicates video download)

- **Callback Functions:**
  1. `updateProgressBarState`: Toggles progress bar visibility
  2. `errorStateHandler`: Handles errors
  3. Completion callback:
     - Updates `video_download_completed` state to `true`
     - Calls `updateDownloadedData` to refresh downloaded video data
  4. Progress callback:
     - Updates `download_percent` for the progress bar

### 2.6 Component Mount Actions

- On mounting, `getDownloadedData` makes an API call to fetch the latest downloaded video data.
- Updates `downloaded_videos_data` state.
- Sets `api_call_data_loading` to `false` to hide the loader (unless a video is being played from a URL).

---

## 3. Ongoing Download Handling

- When component mounts, if `window.ongoing_download_data` exists and matches the current course and video ID:
  - `downloadData` is called to update the ongoing download
- Ensures ongoing downloads are tracked:
  - Updates `download_percent` state
  - Overrides `window` functions for progress and completion callbacks