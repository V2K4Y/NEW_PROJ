# Project Documentation

## Project Overview

1. This project codebase is used across multiple platforms:
   - iOS App
   - Android App
   - Mobile Web (mWeb)
   - Progressive Web App (PWA)

2. It includes communication between different modules:

### React ↔ Angular
- Some screens are written in Angular and embedded inside React using **iframe**.
- Communication between React (parent) and Angular (child iframe) is handled via **postMessage**.
- A helper function `getIframeEventHandler` is used for message exchange.

### React ↔ Swift (iOS App)
- The iOS app is **WebView-based** with SwiftUI for native handling.
- Swift loads the webview url (`/static/react_frontend_shaman/index.html`) and open the react inside the app.
- Communication happens via **WebKit message handlers**:
  - **React → Swift**
    ```js
    let msg_wv = {
        'wv_action': '<action_message>',
        'wv_data': '<data>'
    }
    window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
    ```

  - **Swift → React**
    ```js
    window.<global_function_name> = (data) => {
        // Use data for further processing
    }
    ```

### React ↔ Android (Android App)
- Android webview based app is written on same architecture as of iOS that is written above.
- Android also receives the same event and handle it natively and call the callback function to communicate with React

## Identification of the platform
- We are saving `pextn` cookie with different values based on the platfrom
- Values of pextn baased on platform:
    - 1 : iOS app
    - 2 : mWeb or PWA
    - 3 : Android App
- Based on this pextn values, we have defined different functions in `Constants.js` to identify the platform and handle functionalites based on that.
- `isIosAppOpened`: function to know iOS app is opened i.e. pextn value is 1.
- `isAndroidAppOpened`: function to know android app is opened i.e. pextn value is 3.
- `isIosMwebOpened`: function to know mWeb is opened i.e. pextn value is 2.
- `isPWAApp`: function to know PWA app is opened. It didn't check the cookie value as it same as mWeb, but check some property which is present in PWA only.

---

## 📦 Component-Based Documentation

### `App.js`
- Acts as the **main entry point**:
  - Handles routing
  - Language configuration
  - Platform-specific initialization (mWeb, iOS app, PWA)

- **Utilities & Hooks:**
  - `handleEventsForMweb` – Handles events for mobile browsers
  - `useLanguageSetup`:
      - Custom hook to initialize i18n (react-i18next) for multi-lingual support
      - `updateAvailableLanguagesAndChangeLanguage` – Handles i18n updates.
      - Reads `client_meta` cookie or fetches via API to configure languages.
      - Sets `lang` cookie for chosen language.
      - Supports only **English**, **Arabic**, **Hindi** and **Spanish** (defaults to English).

  - `useIosAppUrlFetcher` – Fetches iOS app URL and checks if live
  - `usePWAConfig` – PWA-specific setup

- **Route Handling:**
  - `L2Page` – Main content page
  - `SliderLayout` – Branding slider (iOS/PWA)

---

### 🌐 Platform-Specific Initialization

**mWeb**
1. If `window.webkit.messageHandlers.eg_bridge` is missing and not the android app (i.e. pextn value not 3) → assume mWeb.
2. Override `window.open` to handle pop-ups.
3. Mock `webkit.messageHandlers.eg_bridge.postMessage` for simulation.
4. Set cookie `pextn=2`.

**PWA**
1. Adds viewport meta tag (prevents zoom).
2. Disables text selection & context menus.

---

### `L2Page.js`

#### Overview
- Serves as the **main container**.
- All screens/components open inside it via **React Bootstrap Modal**.

#### Initialization (`componentWillMount`)
- It calls the API to get the app feature status. This will give the data regarding the features enabled for the app/portal.
- We have notification feature for which we ask the permission from user. This feature is for the iOS and android app.
So if app is updated to v5.8, then we request for the permission using message handler.
- If notifications are granted, proceeds to `verifyLoginAndOpenNext` to check login status; otherwise, calls it directly if live classes are disabled or the app is outdated.
- If the API fails, `verifyLoginAndOpenNext` is called via the error callback to ensure the app continues functioning.
- Initializes an internal broadcast channel (**getInternalBroadcastChannel**) to listen for auto-logout scenarios.
- On receiving a `l2_page_handle_user_logged_out` message, calls `toggleLoginModal` to show the login modal.
- Sends a WebKit message (get_app_logo_and_name) to swift to retrieve branding data. Defines a global function 'appLogoAndName' to update the state with the app’s logo and name.
- If the API response indicates 'ft_active_creator_mode', sets the global `CREATOR_MODE.active` to true, which changes UI labels (e.g., “course” instead of “exam”).

---

### 🔑 Authentication & Navigation (`verifyLoginAndOpenNext`)

- **First-Time App Opening**
    - When this function called, it is assumed that user is not on the L2 page (L2 page here does not mean the L2Page.js component but it implies that user is not on any exam page. We have L0 -> L1 -> L2 exam structure.)
    - It checks whether app is being opened for the first time or not (Cookie `eg_fto`). This check is only for iOS/android app and PWA, not for mWeb.
    - If opened for the first time, it opens the login page.
    - If not, then it verifies whether user is logged in or not. If not, then open the login page.
    - If logged in then either open the L2 page or AddMoreExamsScreen based on the coi cookie data.
    - There is one function `isAppOpenedByAppleUserLooseCheck`. If this function returns true, then it indicates that app is opened by Apple Review Team and we directly open the course selection screen rather than Login page. This is because apple rejects our app if we don't allow app content access without login.
    - Sets the `eg_fto` cookie to mark the app as opened.
    - Sends a WebKit message (`react_page_loaded`) to signal that the React UI is ready, allowing iOS to remove the launch screen. We show the launch screen until this event is not received by Swift/android otherwise white screen will come for sometime till the time react is not loaded.

- **Login Verification**
    - Calls the API with `action=myaccount` to check if the user is logged in and updates user_data.
    - If notifications are granted, calls `getAPNDeviceTokenAndKeyID` and defines `window.joinLiveClassFromNotification` to allow joining Zoom meetings from notifications.

- **Redirect Logic**
    - Function **window.redirectToPassedURLOrOpenL2AsPerCOICookie** is the function which handles URL-based navigation i.e.deep linking for iOS app and support of mWeb from React.
    - This function maps the route and set the `mweb_page` state and based on this, corresponding screen will be opened.

- **Course Selection**
  - Checks `eg_coi` (**getCOISavedInCookie**) cookie for saved course.
  - If found → opens L2 modal.
  - If not → opens `AddMoreExamsScreen1`.

- **Opening L2 Modal (`toggleModal`)**
  - Fetches feature status.
  - Loads APIs for enabled features (Video Courses, E-Library, etc.).