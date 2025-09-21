import { useEffect } from 'react';
import { getCookie, isIosAppOpened, isAppUpdatedToLatestVersion, DISABLE_SLIDER_LAYOUT, BASE_URL, HOSTED_URL, getAvailableLangauges, doASCheckOfIPAndUpdateInLocalStorage, isAppOpenedByAppleUserHardCheck, isIosOrAndroidOpened } from '../Constant';

export default function useSliderLogic({ setShowSliders, setShowLanguageSelector, navigate }) {
    /*
      1. Determines flow based on whether the app is opened by an Apple user and if it's the user's first time.
      2. Redirects to L2 page if not first-time or certain conditions are met.
      3. Shows language selector if multiple languages are available.
      4. Sends a 'react_page_loaded' event to Swift once the page is ready.
    */
    useEffect(() => {
        isAppOpenedByAppleUserHardCheck((is_app_opened_by_apple_user) => {
            const hide_sliders = getCookie('eg_fto') !== null || DISABLE_SLIDER_LAYOUT.includes(BASE_URL);

            if (hide_sliders) {
                /* 
                    1. Control here implies that the app is not being opened for the first time or slider layout is disabled for the client.
                    2. If iOS app of version is >= 6.7 and opened by apple user, then we will first check if app is updated and if yes, then we will do the 'AS' check of IP.
                    3. Else, we directly navigate to L2 Page.
                */
                if (isIosAppOpened() && isAppUpdatedToLatestVersion(6.7) && is_app_opened_by_apple_user) {
                    window.getAppVersionStatus = (is_new_version) => {
                        if (is_new_version) {
                            doASCheckOfIPAndUpdateInLocalStorage(() => {
                                navigate(`${HOSTED_URL}/l2_page`);
                            });
                        } else {
                            navigate(`${HOSTED_URL}/l2_page`);
                        }
                    };

                    let msg_wv = {
                        'wv_action': 'check_if_app_updated_and_set_version_in_ns_user_default'
                    };
                    window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                } else {
                    navigate(`${HOSTED_URL}/l2_page`);
                }
            } else {
                const available_langs = getAvailableLangauges();
                const multi_langs_available = available_langs && Object.entries(available_langs).length > 1;

                if (isIosOrAndroidOpened() && isAppUpdatedToLatestVersion(6.9) && multi_langs_available) {
                    setShowLanguageSelector(true);
                } else {
                    setShowSliders(true);
                }

                setTimeout(() => {
                    // When opened for the first time, then sending this event to Swift is necessary otherwise LaunchScreenView will not get hide. 
                    // "setTimeout" has been used to avoid the blank whitescreen which is coming, as slider json is taking some time to get render in UI.
                    let msg_wv = {
                        'wv_action': 'react_page_loaded'
                    }
                    window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                }, 800);
            }
        });
    }, [navigate, setShowLanguageSelector, setShowSliders]);
}