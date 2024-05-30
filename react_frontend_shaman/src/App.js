import './App.css';
import L2Page from './l2_page/L2Page';
import SliderLayout from './slider_for_branding/SliderLayout';
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import { HOSTED_URL, egAPICall } from './Constant';
import { useState, useEffect } from 'react';

function App() {
    const [app_url, updateAppURL] = useState(null);
 
    useEffect(() => {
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
    }, [app_url]);

    return (
        <Router>
            <Routes>
                <Route path={HOSTED_URL} element={<SliderLayout />} />
                <Route path={`${HOSTED_URL}/l2_page`} element={<L2Page />} />
            </Routes>
        </Router>
    );
}

export default App;