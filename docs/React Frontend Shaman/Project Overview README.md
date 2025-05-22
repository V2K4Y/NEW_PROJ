# PROJECT OVERVIEW
This project codebase is getting used for different platforms i.e. iOS app and mWeb. Also supports Progressive Web App (PWA).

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