# Live Class Hosting Feature

This document outlines the functionality and implementation details for the Live Class Hosting feature in the WL Admin Panel.

## Overview

The Live Class Hosting feature allows administrators to create and manage live classes using Zoom integration. The feature is accessible through the WL Admin Panel and utilizes the Zoom SDK for seamless meeting experiences.

## Navigation

To access the Live Class Hosting feature:

1. Log in to the **WL Admin Panel**.
2. Navigate to **Courses & Packages** > **Live Class Courses**.
3. Scroll down to the **Existing Live Class Courses** section.
   - If no courses exist, create a new course.
4. Click the **Details** button for the desired course.
5. In the **Scheduled Classes** section, locate the upcoming class.
   - If no upcoming class is available, schedule a new class.
6. Click the **Start Now** button for the desired class.

## Starting a Live Class

When the **Start Now** button is clicked:

1. The `openLiveClass()` function is triggered from `live_classes_home.js`.
2. This function calls the API endpoint `wl_admin/live_classes` with the action `get_live_class_url`.
3. The API creates a Zoom meeting and returns the necessary credentials to start the live class.

## Rendering the Live Class

- The `host_live_class.html` page is opened in a new tab.
- This page embeds the `live_session_iframe.html`, which initializes the Zoom SDK.
- Credentials are passed in the URL digest in an encoded format.
- The Zoom SDK is initialized after decoding the credentials.

## Ending a Live Class

- The `leave_url` is set to `zoom_close_iframe.html`.
- When the meeting ends, the `meeting_ended` event is triggered in `zoom_close_iframe.html`.

## Cross-File Communication

All cross-file communication is handled using the `postMessage` API for secure and efficient data exchange between iframes and parent windows.

## Key Files and Their Roles

- **host_live_class.js**:
  - Manages client-side recording mechanisms.
  - Receives events from `zoom_live_session_iframe.js` and `js_media_min.js` via `postMessage`.

- **zoom_live_session_iframe.js**:
  - Contains Zoom meeting configuration.
  - Sends regular pings to the server to maintain session integrity.

- **zoom-meeting-3.7.0.min.js**:
  - Locally saved Zoom SDK JavaScript file for faster accessibility.

- **js_media_min.js**:
  - Tracks specific events related to client-side recording.
  - Communicates events to `host_live_class.js` via `postMessage`.

## Security Notes

- Credentials are sent in an encoded format in the URL digest to ensure security.
- The Zoom SDK is initialized only after decoding the credentials, ensuring secure meeting access.

