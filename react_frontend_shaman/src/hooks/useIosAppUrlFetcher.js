import { useEffect, useState } from 'react';
import { egAPICall, isIosAppOpened, LIVE_APP } from '../Constant';

export default function useIosAppUrlFetcher() {
    const [app_url, setAppUrl] = useState(null);

    useEffect(() => {
        if (!isIosAppOpened()) return;

        window.getAppLiveStatus = status => {
            LIVE_APP.status = status;
        };
        // API call to get app url.
        // As this API is called before login so passed the argument of 'login_error_handling' as false.
        egAPICall('/api/v1/generic_handler?action=get_ios_app_url', (eg_this, resp) => {
            if (resp.status) setAppUrl(resp.result.data);
        }, this, {}, null, true, false);
    }, []);

    useEffect(() => {
        if (app_url && isIosAppOpened()) {
            // Send message to Swift to enable/disable screenshot based on the app url
            const msg = {
                wv_action: 'disable_enable_screenshot',
                wv_data: app_url
            };
            window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg));
        }
    }, [app_url]);
}