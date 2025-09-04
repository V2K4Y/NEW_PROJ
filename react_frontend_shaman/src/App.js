import './App.css';
import L2Page from './l2_page/L2Page';
import SliderLayout from './slider_for_branding/SliderLayout';
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import { BASE_URL, HOSTED_URL, LIVE_APP, egAPICall, isAndroidAppOpened, getAvailableLangauges, getCookie, isAppUpdatedToLatestVersion, isIosOrAndroidOpened, isIosAppOrPwaOpened, isPWAApp, setAvailableLangauges, setCookie } from './Constant';
import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

function App() {
    // To open the react app in mobile browser.
    if ((!window.webkit || !window.webkit.messageHandlers.eg_bridge) && !isAndroidAppOpened()) {
        // Save the original window.open function so that we can still use it within your custom implementation
        const original_window_open = window.open;
        // Overwrite the window.open function
        window.open = function (url, target) {
            // Call the original window.open function to perform its standard operation
            const new_window = original_window_open(url, target);
            // Check if the pop-up is blocked
            if (!new_window) {
                window.alert('Pop-ups are blocked. Kindly enable it from device settings to open a pop-up window');
            }
            // Return the new window object
            return new_window;
        };

        window.webkit = {
            messageHandlers: { 
                eg_bridge: { 
                    postMessage: (msg = null) => {
                        if (msg !== null) {
                            const msg_wv = JSON.parse(msg);
                            if (msg_wv.wv_action === "open_branding_offer_url") {
                                // In case of contact, redirecting links in a new tab on Safari leads to a blank tab because the link launches the respective app and shows glitch in case of chrome browser on Android.
                                if (msg_wv.wv_data.startsWith("sms:") || msg_wv.wv_data.startsWith("mailto:") || msg_wv.wv_data.startsWith("tel://")) {
                                    window.open(msg_wv.wv_data, '_self');
                                } else {
                                    window.open(msg_wv.wv_data, '_blank');
                                }
                            } else if (msg_wv.wv_action === "open_ebook_pdf") {
                                window.open(`${BASE_URL}/static/media/open_ebook_mweb.html?digest=${btoa(JSON.stringify(msg_wv.wv_data))}`, '_blank');
                                // To close the loader
                                window.eBookViewClose(1);
                            } else if (msg_wv.wv_action === "get_app_logo_and_name") {
                                let url = '/api/v1/generic_handler?action=get_client_meta_and_feature_for_homepage';
                                egAPICall(url, (eg_this, resp) => {
                                    // Not handling the error case here because we manage it later in the L2Sidebar by hiding the logo and name if the value is null
                                    if (resp.status) {
                                        const brand_name = resp.result.data.name_brand;
                                        window.appLogoAndName(resp.result.data.logo_header, brand_name);
                                        // Update the document title
                                        document.title = brand_name;
                                        // Get link element responsible for favicon
                                        const icon_link = document.querySelector('link[rel*="icon"]');
                                        // On chrome, image included in link of apple-touch-icon appear so updated it also with brand logo favicon
                                        const apple_touch_icon_link = document.querySelector('link[rel*="apple-touch-icon"]');
                                        // Update favicon
                                        if (icon_link) {
                                            icon_link.href = BASE_URL+resp.result.data.logo_favicon;
                                        }
                                        if (apple_touch_icon_link) {
                                            apple_touch_icon_link.href = BASE_URL+resp.result.data.logo_favicon;
                                        }
                                    }
                                }, this, {}, null, true, false);
                            } else if (msg_wv.wv_action === "change_screen_orientation") {
                                // When screen orientation is being requested to be changed to "landscape" it happens when fullscreen is being needed by screen, and vice versa when "potrait" is requested.
                                // However, in case this assumption fails to remain valid for any flow, event name that is being sent for mWeb case, needs to be updated.
                                if (msg_wv.wv_data === "landscape") {
                                    const elem = document.documentElement;
                                    if (elem.requestFullscreen) {
                                        /* Chrome */
                                        elem.requestFullscreen();
                                    } else if (elem.webkitRequestFullscreen) { 
                                        /* Safari */
                                        elem.webkitRequestFullscreen();
                                    } else if (elem.msRequestFullscreen) {
                                        /* IE11 */
                                        elem.msRequestFullscreen();
                                    }
                                } else if (msg_wv.wv_data === "portrait") {
                                    if (document.exitFullscreen) {
                                        /* Chrome */
                                        if (document.fullscreenElement) {
                                            document.exitFullscreen();
                                        } else {
                                            console.log('Not in fullscreen mode');
                                        }
                                    } else if (document.webkitExitFullscreen) {
                                        /* Safari */
                                        document.webkitExitFullscreen();
                                    } else if (document.msExitFullscreen) {
                                        /* IE11 */
                                        document.msExitFullscreen();
                                    }
                                }
                            } else if (msg_wv.wv_action === "start_download_and_get_ns_user_default_key_data") {
                                // Create temporary anchor element
                                const anchor_node = document.createElement('a');
                                anchor_node.style.display = 'none';
                                const download_url = JSON.parse(msg_wv.wv_data).item_url;
                                anchor_node.href = download_url;
                                document.body.appendChild(anchor_node);
                                // Trigger download
                                anchor_node.click();
                                // Remove temporary created anchor element from DOM
                                window.URL.revokeObjectURL(download_url);
                                document.body.removeChild(anchor_node);
                                // As the download is offloaded to browser now we can call the special function dedicated to removng loader and executing success callback.
                                window.mWebCallbackAfterDownloadStart();
                            } else if (msg_wv.wv_action === "join_zoom_meeting") {
                                window.open(BASE_URL + msg_wv.wv_data, '_blank');
                            }
                        }
                    }
                }
            }
        }
        // Setting cookie 'pextn' of value 2 in case of mWeb.
        setCookie('pextn', 2, 0);
    }

    const [app_url, updateAppURL] = useState(null);
    const [is_language_set, setIsLanguageSet] = useState(false);
    const {i18n} = useTranslation();

    useEffect(() => {
        if (isIosOrAndroidOpened()) {
            window.getAppLiveStatus = (status) => {
                LIVE_APP.status = status;
            }
            // API call to get app url.
            // As this API is called before login so passed the argument of 'login_error_handling' as false.
            let get_app_url = '/api/v1/generic_handler?action=get_ios_app_url';
            egAPICall(get_app_url, (eg_this, resp) => {
                if (resp.status) {
                    updateAppURL(resp.result.data);
                }
            }, this, {}, null, true, false);
            // Send message to Swift to enable/disable screenshot based on the app url.
            let msg_wv = {
                'wv_action': 'disable_enable_screenshot',
                'wv_data': app_url
            }
            window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
        }
    }, [app_url]);

    useEffect(() => {
        const updateAvailableLanguagesAndChangeLanguage = (client_meta_data_cookie) =>  {
            const client_meta_data = JSON.parse(client_meta_data_cookie);
            const available_languages = (JSON.parse(client_meta_data.allowed_languages)).map(item => JSON.parse(item));
            // Mapping of display language names to their i18n language keys and symbols
            const languages = available_languages.reduce((acc, [id, name]) => {
                let language_map = {
                    English: { key: "en", symbol: "ENG" },
                    عربي: { key: "ar", symbol: "عربي" },
                };

                if (isAppUpdatedToLatestVersion(7.0)) {
                    language_map = {
                        ...language_map,
                        हिन्दी: { key: "hi", symbol: "हिन्दी" },
                        Español: { key: "es", symbol: "ESP" },
                    };
                }
                // Check if the given language `name` exists in the mapping
                if (language_map[name]) {
                    const { key, symbol } = language_map[name];
                    acc[key] = { id: String(id), name, symbol };
                }
                return acc;
            }, {});
            setAvailableLangauges(languages);
            if (isIosOrAndroidOpened()) setIsLanguageSet(true);

            const changeLanguage = (lang_id) => {
               // Mapping of language IDs to i18n language codes
                const lang_map = {
                    '1': 'en',
                    '15': 'ar',
                    '2': 'hi',
                    '14': 'es',
                };
                // Change language if the lang_id exists in the mapping
                if (lang_map[lang_id]) {
                    i18n.changeLanguage(lang_map[lang_id]);
                }
                setCookie('lang', lang_id, 0, false);
            }

            const saved_lang_id = getCookie("lang");
            if (saved_lang_id !== null) {
                // Set the language based on 'lang' cookie.
                changeLanguage(saved_lang_id);
            } else {
                const get_available_lang_obj = getAvailableLangauges()
                if (get_available_lang_obj !== null) {
                    // Set the language that is available
                    const get_available_languages_array = Object.entries(get_available_lang_obj);
                    if (isIosOrAndroidOpened()) {
                        window.setAppLanguage = (lang_code) => {
                            changeLanguage(get_available_lang_obj[lang_code]['id']);
                        }
                        let msg_wv = {
                            'wv_action': 'get_language_code'
                        }
                        window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                    }
                    if (get_available_languages_array.length === 1) {
                        changeLanguage(get_available_languages_array[0][1]['id']);
                    }
                }
            }
        }

        // Get 'client_meta_data' from local storage if 'client_meta' cookie is present
        if (getCookie('client_meta') !== null) {
            const client_meta_data_cookie = localStorage.getItem('client_meta_data');
            updateAvailableLanguagesAndChangeLanguage(client_meta_data_cookie);
        } else {
            // If 'client_meta_data' not present (happen in case when React page opens directly from any URL), then we will call the API to get client meta and save it in  local storage
            egAPICall("/api/v1/generic_handler?action=get_client_meta", (eg_this, resp) => {
                if (resp.status) {
                    const api_response_data = JSON.stringify(resp.result.data.local_storage_data);
                    localStorage.setItem('client_meta_data', api_response_data);
                    updateAvailableLanguagesAndChangeLanguage(api_response_data);
                } else {
                    if (isIosOrAndroidOpened()) setIsLanguageSet(true);
                }
            }, this, {}, () =>  {if (isIosOrAndroidOpened()) setIsLanguageSet(true)}, false, false);
        }

        // To set the direction of text i.e. ltr or rtl
        document.body.dir = i18n.dir();
    }, [i18n, i18n.language]);

    useEffect(() => {
        if (isPWAApp()) {
            const meta = document.createElement("meta");
            meta.name = "viewport";
            meta.content = "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no";
            document.getElementsByTagName("head")[0].appendChild(meta);
            document.getElementsByTagName("body")[0].addEventListener('selectstart', (e) => e.preventDefault());
            document.getElementsByTagName("body")[0].addEventListener('contextmenu', (e) => e.preventDefault());
        }
    }, []);

    return (
        <Router>
            <Routes>
                <Route path={HOSTED_URL} element={
                    isIosAppOrPwaOpened() 
                        ? (is_language_set 
                            ? <SliderLayout /> 
                            : isPWAApp() ? <SliderLayout /> : null
                        )
                        : <L2Page />
                    }
                />
                <Route path={`${HOSTED_URL}/l2_page`} element={<L2Page />} />
                {/* Wild card route defined to handle mWeb python routes */}
                <Route path='*' element={<L2Page />} />
            </Routes>
        </Router>
    );
}

export default App;