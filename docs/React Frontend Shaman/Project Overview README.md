# PROJECT OVERVIEW

1. This project codebase is getting used for different platforms i.e. iOS app and mWeb. Also supports Progressive Web App (PWA). 
2. This project includes the communication bewtween different modules i.e.
    **between React and Angular**
    - some screens are written in angular and we embed here in react using iframe
    - To send or get message from iframe, we have defined one function i.e. `getIframeEventHandler`. This function is responsible for receiving messages from angualar to react or vice versa using parent child post messaging. Parent will be react and child will be angular.

    **between React and Swift**
    - for iOS app, to give native experience and to handle native functionalities, we use swift UI. iOS app is a web view based app
    - we use webkit message handlers to send message to swift and call global window's function from swift to send message back to react.
    - Syntax:
        To send message to Swift:
            let msg_wv = {
                'wv_action': '<action_message>',
                'wv_data': '<data>'
            }
            window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
    
        To get message or data from swift, we define global function in React and call this method from Swift.
            window.<global_funciton_name> = (data) => { // Use data for further processing }


# COMPONENT BASED DOCUMENTATION

## App.js
    1. Serves as the main entry point for the project. It handles routing, language configuration, platform-specific behaviors, and initialization of the application for both mobile web (mWeb), iOS app, and Progressive Web App (PWA) environments.
    2. Initialize language settings and internationalization (i18n) using react-i18next.
    3. Based on the route, it either triggers 'SliderLayout' or 'L2Page'.
        (i) L2Page: Main content page component.
        (ii) SliderLayout: Branding slider component for iOS app/PWA.

    PLATFORM SPECIFIC INITIALIZATION:
        1. If the WebKit bridge is not available (!window.webkit || !window.webkit.messageHandlers.eg_bridge), the app assumes it's running in a mobile browser (mWeb).
        2. Overrides window.open to handle pop-up blocking and alert users if pop-ups are disabled.
        3. Simulates WebKit bridge communication by defining a mock window.webkit.messageHandlers.eg_bridge.postMessage function to handle different actions.
        4. Sets the 'pextn' cookie to 2 to indicate mWeb environment.

    PWA:
        1. Adds a viewport meta tag to prevent scaling and zooming.
        2. Disables text selection and context menus to enhance the app-like experience.

    iOS APP:
        1. It fetches app url and send it to swift via WebKit bridge to enable or disable screenshot. If app url is present then we disable the screenshot as it implies the case that app is live. We disable the screenshot when app is in review so that Apple review team can attach the screenshots if they find any issue.
        2. updateAvailableLanguagesAndChangeLanguage: Function responsible to update available langauges and change the langauge. We are using i18next and react-18next for internationalization support.
        3. If 'client_meta' cookie is present, then we fetch the 'client_meta_data' from cookie and send it to 'updateAvailableLanguagesAndChangeLanguage'. If not, then we call the API and get the 'client_meta_data', set it in local storage and call the 'updateAvailableLanguagesAndChangeLanguage'.
        4. We set the 'lang' cookie for the language selected.
        5. Currently, we have given support to only two languages i.e. English and Arabic. So, from the languages present in client_meta_data, we filter only for english and arabic. By default we set 'English' langauge.


## L2Page.js

1. This is the main container or base for the whole project. Every other component is opened inside or above this using React's bootstrap Modal.

2.  Initialization in **componentWillMount**:

    - It calls the API to get the app feature status. This will give the data regarding the features enabled for the app/portal.
    - We have notification feature for which we ask the permission from user. This feature is for the iOS app.
    So if app is updated to v5.8, then we request for the permission using message handler.
    - If notifications are granted, proceeds to `verifyLoginAndOpenNext` to check login status; otherwise, calls it directly if live classes are disabled or the app is outdated.
    - If the API fails, `verifyLoginAndOpenNext` is called via the error callback to ensure the app continues functioning.
    - Initializes an internal broadcast channel (**getInternalBroadcastChannel**) to listen for auto-logout scenarios.
    - On receiving a `l2_page_handle_user_logged_out` message, calls `toggleLoginModal` to show the login modal.
    - Sends a WebKit message (get_app_logo_and_name) to swift to retrieve branding data. Defines a global function 'appLogoAndName' to update the state with the app’s logo and name.
    - If the API response indicates 'ft_active_creator_mode', sets the global CREATOR_MODE.active to true, which changes UI labels (e.g., “course” instead of “exam”).

3.  User Authentication and Navigation (**verifyLoginAndOpenNext**):

    After fetching feature status, `verifyLoginAndOpenNext` determines the next step based on the user’s login status and app state:
    

    - **First-Time App Opening**
    
    - When this function called, it is assumed that user is not on the L2 page (L2 page here does not mean the L2Page.js component but it implies that user is not on any exam page. We have L0 -> L1 -> L2 exam structure.)
    - It checks whether app is being opened for the first or not (Cookie 'eg_fto'). This check is only for iOS app and PWA, not for mWeb.
    - If opened for the first time, it opens the login page.
    - If not, then it verifies whether user is logged in or not. If not, then open the login page.
    - If logged in then either open the L2 page or AddMoreExamsScreen based on the coi cookie data.
    - There is one function `isAppOpenedByAppleUserLooseCheck`. If this function returns true, then it indicates that app is opened by Apple Review Team and we directly open the course selection screen rather than Login page. This is because apple rejects our app if we don't allow app content access without login.
    - Sets the `eg_fto` cookie to mark the app as opened.
    - Sends a WebKit message (react_page_loaded) to signal that the React UI is ready, allowing iOS to remove the launch screen. We show the launch screen until this event is not received by Swift otherwise white screen will come for sometime till the time react is not loaded.

    
    - **Login Verification**

    - Calls the API with `action=myaccount` to check if the user is logged in and updates user_data.
    - If notifications are granted, calls `getAPNDeviceTokenAndKeyID` and defines `window.joinLiveClassFromNotification` to allow joining Zoom meetings from notifications.
    

    - **Redirect Logic**

    - Function **window.redirectToPassedURLOrOpenL2AsPerCOICookie** is the function which handles URL-based navigation i.e.deep linking for iOS app and support of mWeb from React.
    - This function maps the route and set the `mweb_page` state and based on this, corresponding screen will be opened.


    - **Course Selection:**

    - Checks the `eg_coi` cookie (**getCOISavedInCookie**) for a previously selected course. This cookie stores the array of [l2_id, l2_name] in an encoded form. If this is set, calls `toggleModal` with the L2 id and name to open the L2 page modal.
    - If no course is set, opens `AddMoreExamsScreen1` (for mWeb or disabled homepage webview) or sets `is_eg_coi_set` to false to show the homepage.


    - **Opening the L2 Page Modal (toggleModal)**

    - When a course is selected (via cookie, URL, or AddMoreExamsScreen1), `toggleModal` opens the L2 page modal.
    - Calls `getAppFeatureStatus` to check which features are enabled for the course. This gets the data of enabled features of that particular L2 exam. Calls multiple APIs based on the features availability, fetches feature data, triggering `updateVideoCourseDataInState`, `updateElibraryCourses`, etc.
    - Checks URL query parameters (e.g., test_id, ebco_id, vdco_id, lcco_id) to open the corresponding tab (Tests, E-Library, Video Courses, Live Classes) via `tabSwitch`.


    - **Tab Switching (tabSwitch)**
     
    - The `tabSwitch` method handles navigation between tabs (Home, Tests, E-Library, Video Courses, Live Classes) via `BottomNavigation.js`.
    

    - **Platform-Specific Considerations**

    - iOS: 
        - Uses WebKit bridge for notifications, branding, and login (Google/Apple).
        - Supports Zoom meeting integration for live classes (joinZoomMeeting).
        - Handles first-time opening and guest login for Apple users.
    
    - Mobile Web (mWeb):
        - Processes dynamic URLs (e.g., /tests/:id, /cart/exam_package/:id) to open specific screens.