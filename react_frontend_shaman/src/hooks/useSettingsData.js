import { useEffect, useRef, useState } from "react";
import { deleteAPNDeviceToken, getAPNDeviceTokenAndKeyID } from "../Constant";

const useSettingsData = ({ state, handlers }) => {
    const { l2_id, l2_name, mweb_page, apn_notification_status } = state;
    const { hideSidebarMenu, toggleL2Modal, resetSettingsModalState, updateApnNotificationStatus } = handlers;

    const [show_language_selector, setShowLanguageSelector] = useState(false);
    const is_language_changed = useRef(false);

    const notificationToggled = () => {
        // Open the app notification settings if permission is not granted.
        if (!apn_notification_status[0]) {
            let msg_wv = {
                'wv_action': 'open_app_notification_settings'
            }
            window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
        } else {
            updateApnNotificationStatus();
        }
    }

    const hideSettingsModal = () => {
        // If opened from homepage, then directly open the homepage again when user goes back
        if (mweb_page === 'my_profile') {
            window.redirectToPassedURLOrOpenL2AsPerCOICookie(null, true);
        }
        if (is_language_changed.current) {
            // If language is changed from settings, then refresh the L2 page so that it will get update accordingly.
            hideSidebarMenu();
            toggleL2Modal(l2_id, l2_name, true);
            // Reset the language changed value
            is_language_changed.current = false;
        }
        resetSettingsModalState();
        // Reset the function to null else once initialized, it will get called everytime when app came to foreground and open the settings modal
        window.appNotificationSettingsSwiftCallback = null;

    }

    const updateLanguage = (lang_code, prev_lang_code) => {
        if (prev_lang_code !== lang_code) {
            is_language_changed.current = true;
        }
        setShowLanguageSelector(false);
    }

    useEffect(() => {
        // Update "Swift" regarding user's preference of notification
        let msg_wv = {
            'wv_action': 'update_apn_notification_preference',
            'wv_data': apn_notification_status[1] ? 'true' : 'false'
        }
        window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));

        // If notifications enabled, then called the function to get the Device token and store in DB, else delete the token.
        if (apn_notification_status[0] && apn_notification_status[1]) {
            getAPNDeviceTokenAndKeyID();
        } else {
            deleteAPNDeviceToken();
        }
    }, [apn_notification_status]);

    return {
        show_language_selector,
        apn_notification_status,
        setShowLanguageSelector,
        hideSettingsModal,
        notificationToggled,
        updateLanguage
    }
}

export default useSettingsData;