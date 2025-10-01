# Live Class Recording Download Functionality Documentation

This document provides a detailed explanation of the live class recorded video download functionality implemented in the Live Class modules. It covers conditions for displaying the download icon, the download workflow, and handling ongoing downloads.

---

## 1. Conditional Download Icon Display

The download icon for live class recordings is displayed based on the following conditions:

1. **App Version Requirement**
   - The app must be updated to version 5.7 or later.
   - Check: `isAppUpdatedToLatestVersion(5.7)`

2. **Recording Not Already Downloaded**
   - The recorded video should not already exist in the downloaded videos data.
   - Check: `Object.keys(downloaded_videos_data).includes(live_class_data[0])`

3. **Recorded Video Availability**
   - The live class must have a recorded video available.
   - Check: `live_class_data[7] === true`

4. **Platform-Specific Condition**
   - The app must not be opened in iOS mWeb.
   - Check: `!isIosMwebOpened()`

5. **Download Completed Icon**
   - If the recorded video is already downloaded or the download is complete, a "download completed" icon is displayed.

---

## 2. Download Workflow

The download workflow handles live class recording downloads and provides progress feedback.

### 2.1 Triggering the Download

- When a user clicks the download icon, the `playOrDownloadRecordedVideo` method is called.
- **Parameters passed to `playOrDownloadRecordedVideo`:**
  - `live_class_schedule_id`
  - `live_class_name`
  - `duration_minutes` (duration in minutes, used for error messaging)
  - `is_download` (indicates a download request)
  - `override_function_definition` (boolean to handle ongoing downloads)

### 2.2 Download Process

1. If `is_download` is `true`:
   - Sets component state:
     - `show_progress_bar` to `true`
     - `download_live_class_schedule_id` to the schedule ID
   - Calls `downloadRecordedVideo` method from props (defined in `LiveClassCourseDetails.js`)

2. **API Call for Download URL**
   - Made within `downloadRecordedVideo`
   - **Parameters:**
     - `action`: `get_dropbox_recorded_video_play_url`
     - `request_for_download`: indicates a download request
     - `live_class_schedule_id`
   - **Response:**
     - `download_video_api_response` object includes:
       - `temp_link`: Default download URL
       - `multi_temp_links_ds`: Optional array of multi-quality download links
       - `container_format`: Video format (WebM or MP4)
       - `l2_name`: L2 name associated with the recording

3. **Selecting the Download Link**
   - If `multi_temp_links_ds` is available:
     - Select second-highest quality: `multi_temp_links_ds[multi_temp_links_ds.length - 2][1]`
     - If only one quality is available, use that: `multi_temp_links_ds[0][1]`
   - If not available and the video is WebM:
     - Abort download
     - Display an error via `errorStateHandler` with an estimated wait time

4. **Download Execution**
   - The selected URL is stored as `download_video_url`
   - `downloadData` utility function is called with parameters:
     - `l2_id`, `l2_name`, `course_id`, `course_name`, `live_class_schedule_id`, `live_class_schedule_name`, download file URL
     - `download_type`: `'live_class_recording_ds'` (indicates live class recording)
   - **Callback Functions:**
     1. `updateProgressBarState`: Toggles progress bar visibility
     2. `errorStateHandler`: Handles errors
     3. Completion callback:
        - Updates `live_class_download_completed` to `true`
        - Calls `updateDownloadedData` to refresh downloaded video data
     4. Progress callback:
        - Updates `download_percent` for the progress bar

### 2.3 Component Mount Actions

- On mounting, `getDownloadedData` makes an API call to retrieve the latest downloaded video data.
- Updates `downloaded_videos_data` state in `LiveClassCourseDetails.js`.

---

## 3. Ongoing Download Handling

- When component mounts, if `window.ongoing_download_data` exists and matches the current live class schedule ID:
  - `playOrDownloadRecordedVideo` is called with `override_function_definition` set to `true`
- This triggers `downloadRecordedVideo`, which calls `downloadData` to:
  - Update the download progress
  - Ensure ongoing downloads are tracked by:
    - Updating `download_percent` state
    - Overriding window functions for progress and completion callbacks