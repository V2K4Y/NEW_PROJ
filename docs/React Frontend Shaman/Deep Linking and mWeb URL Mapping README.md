# URL Mapping Documentation

## Overview

- This section explains how deep linking url and mweb url is getting handled in React.

- `redirectToPassedURLOrOpenL2AsPerCOICookie` function handles URL redirects and state updates in a React-based web application. It processes incoming URLs, updates the browser history, sets cookies, and manages application states to navigate users to appropriate pages or modals. The function supports special handling for iOS webviews, cookie-based persistence of user selections (e.g., COI - possibly "Course of Interest"), and dynamic routing based on URL patterns.

- It can force-open the homepage, preserve modal states, or redirect based on provided URLs while integrating with native bridges (e.g., for iOS via WebKit).

- Deep linking in app is also handled by this function only.

- **mWeb**: We call this function in React only.
- **app**: Swift/Android call this function when `react_page_loaded` event is sent.


## Parameters
- **url** (default: null): The URL to redirect to. If provided, it overrides the current URL and is used to extract parameters.
- **ignore_everything_and_open_homepage** (default: false): If true, forces the application to reset to the homepage, ignoring other logic.
- **preserve_l2_modal_state** (default: false): If true, preserves the state of L2 modal during navigation.


## Functionality
The function performs the following high-level tasks:
1. Handles forced homepage redirects with full state resets.
2. Updates URLs and sets cookies for specific course-related redirects.
3. Processes provided URLs, updates browser history, and communicates with native bridges (e.g., reset redirect URL in Swift for iOS).
4. Parses the current or provided URL to determine the navigation path.
5. Handles special routes like current affairs, daily news, profiles, carts, tests/quizzes, reports, exams, and static media.
6. Manages cookie-based logic for COI (Course of Interest) to decide between opening L2 pages or falling back to homepage/exam selection.
7. Integrates with iOS-specific checks and disabled features.


## Step-by-Step Explanation
Below is a detailed breakdown of the function's logic, following the code structure step by step.

### Step 1: Handle Forced Homepage Redirect
```javascript
if (ignore_everything_and_open_homepage) {
    /* 
        1. Set mweb page state to 'homepage'
        2. Reset all other states along with l2 page modal state as well so that no further flow will get affect due to previously set data
    */ 
    this.setState({ mweb_page: 'homepage' });
    this.resetStates(true);
    return;
}
```
- If `ignore_everything_and_open_homepage` is true, the function immediately sets the mobile web page state to 'homepage' and resets all states along with l2 page modal state as well using `this.resetStates(true)`.
- This ensures a clean slate, preventing any lingering data from affecting future navigation.
- The function returns early, skipping all other logic.


### Step 2: Define Helper Function for URL Updates and Cookie Setting
```javascript
const updateURLAndSetCookie = (l2_url, course_id, course_name, data_id = null, data_name = null) => {
    // Update the URL based on data and set the coi cookie
    const redirect_url = new URL(BASE_URL + l2_url + `?${course_name}=${course_id}` + (data_id !== null ? `&${data_name}=${data_id}` : ''));
    window.history.replaceState({}, '', redirect_url);
    setCookie(this.eg_coi_cookie_name, btoa(JSON.stringify([l2_url.match(/\/tests\/(\d+)\/[\S]+/)[1], ''])));
};
```
- This inner function constructs a new URL by appending course-related query parameters.
- It updates the browser's history without reloading using `window.history.replaceState`.
- Sets a cookie (`eg_coi_cookie_name`) with base64-encoded JSON data extracted from the L2 URL (e.g., a test ID and an empty string).
- Used later for specific course actions like joining live classes or opening e-books.
- Required when opened page from URL shared from WL Admin like live class course, elibrary course etc.


### Step 3: Process Provided URL (If Any)
```javascript
if (url !== null) {
    // If url is not null, then we will overwrite the url with the received one, so that we can extract required parameter directly from URL
    const redirect_url = new URL(url);
    const new_ios_app_url = redirect_url.pathname + redirect_url.search;
    window.history.replaceState({}, '', new_ios_app_url);
    /*
        1. Send a message to Swift to reset the redirect URL after it's consumed in React
        2. We make this reset dependent on React instead of doing it directly in Swift because there are cases where Swift calls the function before it is defined (e.g., when the user is logged out and logs in after being redirected from a URL)
        3. If we reset the URL directly in Swift right after the function call, the user will not be redirected to the intended screen after log in
    */
    let msg_wv = {
        'wv_action': 'reset_redirect_url'
    }
    window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
}
```
- If a `url` is provided, it creates a new URL object and updates the browser history with its pathname and search params.
- Sends a message to the native iOS bridge (via WebKit) to reset the redirect URL after consumption in React.
- This prevents issues with asynchronous calls, such as when users log in after redirection.


### Step 4: Parse and Handle Special URL Routes
- Retrieves the effective mobile web URL using `getParamValueOrPathNameFromMwebURL()`.
- Handles specific paths and set `mweb_page` state.
- After setting the state, we remove the query parameter using `removeAllQueryParameterFromURL` function.
    - This function updates the URL by removing the search parameter in case of mWeb.
    - For the iOS app, it modifies the URL to reset it to the original app route i.e. `/l2_page`. This reset is crucial because, after processing the URL, we need to revert it to the original state to avoid issues in subsequent actions. For instance, if a user logs out and then logs back in, the presence of the modified URL could cause the app to incorrectly redirect based on the previous user's data. By restoring the original URL, we prevent such issues from affecting the app's flow.


### Step 5: Handle Static Media and Decoded Actions
- For '/static/media/appx_dl.html', decodes a 'digest' parameter (base64 JSON).
- Based on `act_code`, performs actions like joining Zoom meetings or updating URLs/cookies for courses (live, e-book, video).
- Uses `updateUserDataState` and `joinZoomMeeting` for live classes, with error handling.
- This is the case when course url copied from WL Admin


### Step 7: Handle Exam URLs (L0 and L2 Patterns)
```javascript
else if (mweb_url.match(/\/exams\/(?:[^/]+\/)?(\d+)$/)) {
    // Handle L0 url
    this.setState({ mweb_page: 'add_more_exams' });
    return;
} else if (mweb_url.match(/\/tests\/(\d+)\/[\S]+/)) {
    // Matched url pattern like this - "/tests/71/rrb-ntpc"
    // Unlike the cases above where we remove the query parameter, here we keep it because it is not fully consumed yet and is needed for further decisions. We will remove the query parameter once it has been fully used and is no longer needed.
    // Set the coi cookie with empty L2 name as at this point of time we don't have l2 name
    setCookie(this.eg_coi_cookie_name, btoa(JSON.stringify([mweb_url.match(/\/tests\/(\d+)\/[\S]+/)[1], ''])));
}
```
- For L0 exam URLs (e.g., '/exams/something/123'), sets state to 'add_more_exams'.
- For L2 test URLs (e.g., '/tests/71/rrb-ntpc'), sets COI cookie with test ID and empty name. Query params are preserved for later use.


### Step 8: COI Cookie Check and Fallback Logic
```javascript
// Idea is that if cookie is not set, then we cannot open L2 page, hence we open Homepage as alternative. Not to be confused by the function name.
if (!called_due_to_autologout) {
    // Check if data of previous active L2 exists. Otherwise send the user to exam selection page
    let eg_coi_selection_data = getCOISavedInCookie();
    if (eg_coi_selection_data !== null) {
        // Update state
        this.setState({ is_eg_coi_set: true });
        // Show the modal
        this.toggleModal(eg_coi_selection_data[0], eg_coi_selection_data[1], preserve_l2_modal_state);
    } else {
        // Setting this false will automatically send user to Homepage
        this.setState({ is_eg_coi_set: false }, () => {
            // Open AddMoreExamsPageif opened in mweb or homepage webview is disabled
            if (isIosMwebOpened() || DISABLE_HOMEPAGE_WEBVIEW.includes(BASE_URL) || isAppOpenedByAppleUserLooseCheck()) {
                this.setState({ show_add_more_exam: true });
            }
        });
    }
}
```
- Skips if called due to auto-logout.
- Retrieves COI data from cookie.
- If present, sets `is_eg_coi_set` to true and toggles a modal with preserved state.
- If absent, sets `is_eg_coi_set` to false (leading to homepage).
- Additionally, shows exam selection page under specific conditions (iOS mweb, disabled homepage webview, or Apple user checks).