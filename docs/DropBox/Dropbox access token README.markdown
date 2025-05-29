# Dropbox Access Token Management Guide

This document outlines how Dropbox access tokens are managed across different environments (STG, Live, and Local) and how automated scripts handle token refreshes.

## Dropbox Tokens Overview

Dropbox APIs require a valid access token for authentication. Since Dropbox issues short-lived access tokens (valid for 4 hours), certain environments require automated refresh mechanisms to ensure uninterrupted functionality.

We use the following access tokens in our system:

1. `dropbox_move_data_from_temp_to_live_video_folder_access_token`
2. `dropbox_live_class_video_upload_access_token`
3. `dropbox_temp_data_upload_access_token`

## Environment-wise Token Strategy

#### Staging (STG)

- **Token Refresh**: Not required

- **Token Type**: Permanent (manually generated long-lived tokens)

- **Usage**: These environments use static access tokens which do not expire, eliminating the need for periodic refreshes.
#### Production (Live) Server

- **Token Refresh**: Required

- **Tokens Managed**:
   - `dropbox_move_data_from_temp_to_live_video_folder_access_token`

- **Refresh Script**:

    A dedicated script, `shaman-mirror/util/auto_update/refreshDropboxAccessToken.py`, is used to automatically update this token periodically using the refresh token flow.

- **Automation**: This script is scheduled (e.g., via a cron job) to run before token expiry to ensure continuity in data movement operations.
#### Local Development Server

- **Token Refresh**: Required for all tokens

- **Tokens Managed**:
   - dropbox_move_data_from_temp_to_live_video_folder_access_token
   - dropbox_live_class_video_upload_access_token
   - dropbox_temp_data_upload_access_token

- **Refresh Script**:

   A dedicated script `shaman-mirror/util/general/refreshDropboxTokenForLocalServer.py` is provided to refresh all three tokens at once.

- **Developer Responsibility**: It is mandatory to run this script every 4 hours or before token expiration during active development sessions.