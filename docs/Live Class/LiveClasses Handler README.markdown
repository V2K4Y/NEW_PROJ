# LiveClasses Handler

## Overview
The `LiveClasses` handler is a Tornado-based request handler for managing live class functionalities integrated with Zoom and Dropbox. 
It supports scheduling live classes, managing recordings, handling study materials, and performing course administration tasks. 
Built on `BaseHandler`, it ensures secure access control, efficient database operations, and robust error handling.

## Features
- Schedule and manage live classes with Zoom integration.
- Handle recordings and study material uploads via Dropbox.
- Support course creation, editing, and deletion.
- Provide calendar views, attendee data, and network diagnostics.
- Enforce role-based access and feature validation.
- Include rate limiting for critical operations (`get_live_class_url`, `schedule_new_meeting`).
- Log actions and errors for debugging and monitoring.

## Prerequisites
- **Database**: PostgreSQL with tables:
  - `eg_whitelabel_client_features`
  - `eg_zoom_scheduled_live_classes`
  - `eg_zoom_accounts_pool`
  - `eg_live_class_courses`
  - `eg_scheduled_live_class_network_data`
  - `eg_zoom_scheduled_class_attendee_data`
  - `eg_general_configurations_data`
  - `eg_usermeta`
- **External Services**:
  - Zoom API (OAuth credentials, SDK key/secret).
  - Dropbox API (access token for video uploads).
- **Environment Variables**:
  - `ZOOM_HOST_PING_DURATION_SECONDS`: Host ping update interval.
  - `LIVE_CLASS_COURSE_BASE_PRICE`: Base price for courses.

## Usage
The handler is accessible via HTTP endpoints `/live_classes` for GET and POST requests.

### GET Request
- **Endpoint**: `/live_classes`
- **Purpose**: Renders the live classes homepage.
- **Access**: Requires role-based authentication (`@userAccessByRole`).
- **Behavior**:
  - Checks if live class feature is enabled.
  - Supports WebView rendering (hides header/footer for mobile apps).
  - Renders `wl_admin/live_classes_home.html`.
- **Example**:
  ```bash
  curl -H "Cookie: eg_user=<user-token>" <Base URL>/live_classes
  ```

### POST Request
- **Endpoint**: `/live_classes`
- **Purpose**: Handles live class actions based on the `action` parameter.
- **Access**: Requires role-based authentication; some actions (e.g., `delete_recorded_class`) require access level 10.
- **Body**: JSON with `action` and action-specific parameters.
- **Supported Actions**:
  Below is a summary of key actions. See [Detailed Actions](#detailed-actions) for full specifications.

  | Action | Description | Key Inputs |
  |--------|-------------|------------|
  | `get_live_class_url` | Get Zoom meeting URL | `live_class_schedule_id`, `course_id`, `lecture_name` |
  | `schedule_new_meeting` | Schedule new classes | `course_id`, `scheduled_live_classes_form_data` |
  | `get_scheduled_classes_data` | List scheduled classes | `course_id`, `page_id` |
  | `get_dropbox_recorded_video_data` | Get recorded video link | `live_class_schedule_id` |
  | `add_new_live_class_course` | Create a new course | `course_name`, `start_date`, `end_date` |
  | `delete_live_class_course` | Delete a course or class | `course_id`, `sub_action` |
  | `update_host_last_ping` | Update host ping | `live_class_schedule_id`, `updated_connection_speed_in_megabits` |

- **Example**:
  ```bash
  curl -X POST -H "Content-Type: application/json" -H "Cookie: eg_user=<user-token>" \
  -d '{"action":"schedule_new_meeting","course_id":123,"scheduled_live_classes_form_data":[{"lecture_name":"Math","schedule_date":"2025-05-01T10:00:00+05:30","duration_minutes":60}]}' \
  http://<server>/live_classes
  ```
  **Response**:
  ```json
  {"status": true, "data": 1, "error": null}
  ```

## Detailed Actions
### `get_live_class_url`
- **Purpose**: Retrieve Zoom meeting URL for hosting a class.
- **Inputs**: `live_class_schedule_id` (optional), `course_id`, `lecture_name`, `recording_enabled`.
- **Logic**: Assigns Zoom account, generates JWT signature, encodes meeting details.
- **Rate Limit**: 10 requests per 60 seconds.

### `schedule_new_meeting`
- **Purpose**: Schedule single or recurring classes.
- **Inputs**: `course_id`, `scheduled_live_classes_form_data` (array of lecture details).
- **Logic**: Validates subjects, supports weekly recurrence, sends notifications.
- **Rate Limit**: 5 requests per 300 seconds.

### `get_scheduled_classes_data`
- **Purpose**: Fetch paginated class schedules.
- **Inputs**: `course_id`, `page_id`.
- **Logic**: Returns 20 classes per page with recording and status details.

### `get_dropbox_recorded_video_data`
- **Purpose**: Get temporary share link for recorded video.
- **Inputs**: `live_class_schedule_id`.
- **Logic**: Generates Dropbox link, logs analytics, supports multi-quality videos.

### `add_new_live_class_course`
- **Purpose**: Create a new course.
- **Inputs**: `course_name`, `original_price`, `current_price`, `start_date`, `end_date`, `about_course`.
- **Logic**: Generates subject IDs, saves images, inserts course data.

### `delete_live_class_course`
- **Purpose**: Delete a course or specific class.
- **Inputs**: `course_id`, `sub_action`, `scheduled_live_class_id` (optional).
- **Logic**: Checks usage, deletes database entries and Dropbox files.

### `update_host_last_ping`
- **Purpose**: Update host's last ping and network speed.
- **Inputs**: `live_class_schedule_id`, `updated_connection_speed_in_megabits`.
- **Logic**: Updates schedule and logs network data.

## Security
- **Authentication**: Role-based access via `@userAccessByRole`.
- **Validation**: Checks `ft_allow_live_classes` feature and course ownership.
- **Rate Limiting**: Applied to critical actions to prevent abuse.
- **File Safety**: Server-side file moves in Dropbox to secure tokens.
- **Database**: Uses transactions for data consistency.

## Error Handling
- Returns JSON responses with `status`, `data`, and `error` fields.
- Handles HTTP errors (e.g., 403 for unauthorized access).
- Logs errors and sends email alerts for Zoom API issues or low account availability.

## Integrations
- **Zoom API**: Manages meetings and authentication.
- **Dropbox API**: Handles video uploads and share links.
- **Notifications**: Sends emails and push notifications for schedules and errors.