import { Component, createRef } from 'react';
import { Modal } from 'react-bootstrap';
import { apn_data, BASE_URL, custom_modal_styles, getAvailableLangauges, getIframeEventHandler, handleShareApp, handleSidebarUrls, IS_HOMEPAGE_LOADED, isAppUpdatedToLatestVersion, isIosOrAndroidOpened, logoutUser, randString, sendMessageToOpenOfflineView } from '../Constant';
import HomepageShimmerLoader from '../general_components/loader/HomepageShimmerLoader';

export default class OpenHomepageModal extends Component {
    constructor(props) {
        super(props)

        this.state = {
            show_modal: true,
            show_shimmer_loader: true
        }
        this.ref_homepage_modal = createRef();
        this.ref_homepage_iframe = createRef();
        // Condition to check whether we need to show live class admin on homepage sidebar or not
        this.show_live_class_admin = isAppUpdatedToLatestVersion(4.2) && (this.props.user_data.level <= 7 || this.props.user_data.level === 10);
        // Get available languages if present, will give language chocie option on settings if more than 1 langauge is present
        this.languages_available = getAvailableLangauges() !== null && Object.entries(getAvailableLangauges()).length > 1;
        // To show settings on homepage sidebar
        this.show_settings = (apn_data.apn_device_token !== null && apn_data.apn_key_id !== null) || (isIosOrAndroidOpened() && isAppUpdatedToLatestVersion(6.9) && this.languages_available);
        // Prepare homepage url
        this.homepage_url = `${BASE_URL}?app_homepage=true&show_settings=${this.show_settings}&show_live_class_admin=${this.show_live_class_admin}&show_my_downloads=${isAppUpdatedToLatestVersion(5.0)}`
    }

    pageChangeAction = () => {
        // To get the URL of the next page, we use a timeout. The 'pagehide' event is triggered when the browser hides the current page in the process of presenting a different page. The timeout ensures that by the time we access the URL, it reflects the new page's URL rather than the one being hidden.
        setTimeout(() => {
            // Set modal state to false
            this.setState({ show_modal: false }, () => {
                // Reset the mweb page state else when navigating to L2 page URL, it causes the L2Page component to unmount from the DOM
                if (this.props.resetMwebPageState) {
                    this.props.resetMwebPageState();
                }
                // Called global function to open the page based on URL
                // We first check if `redirectToPassedURLOrOpenL2AsPerCOICookie` exists because it's set to `null` once the user logs out. However, if the user logs out from the homepage, the page reload triggers this function again, attempting to call `redirectToPassedURLOrOpenL2AsPerCOICookie`, which is now `null`. Without this check, it results in an error.
                if (window.redirectToPassedURLOrOpenL2AsPerCOICookie !== null) {
                    window.redirectToPassedURLOrOpenL2AsPerCOICookie(this.ref_homepage_iframe.current.contentWindow.location.href);
                }
            });
        }, 0);
    };

    attachPageChangeAction = () => {
        // Function to attach page change action on event 'pagehide'
        this.ref_homepage_iframe.current.contentWindow.onpagehide = this.pageChangeAction;
    };

    componentDidMount() {
        const ev_sign = randString(); this.ref_homepage_iframe.current.setAttribute('ev_sign', ev_sign);
        getIframeEventHandler(this.ref_homepage_modal, this.ref_homepage_iframe, ev_sign, (e) => {
            if (e.data.if_action === 'homepage_loaded') {
                this.setState({ show_shimmer_loader: false });
                // This tracks whether the homepage hasbeen laoded so that we can set the correct shimmer key value. Otherwise, if the user navigates from the homepage for the first time and the COI cookie is not set, the homepage shimmer appears instead of the L2 page shimmer.
                if (!IS_HOMEPAGE_LOADED.status) { 
                    IS_HOMEPAGE_LOADED.status = true;
                }
            } else if (e.data.if_action === 'open_url_outside_app') {
                // To handle URLs by opening it outside app which are of different domain as we are unable to acces the url of different domain inside iframe due to security errors
                let msg_wv = {
                    'wv_action': 'open_branding_offer_url',
                    'wv_data': e.data.if_data
                }
                window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
            } else if (e.data.if_action === 'share_app') {
                // Open url for sharing app
                handleShareApp(this.props.app_data.app_name, e.data.if_data)
            } else if (['rate_us', 'call_support_team', 'email_support_team'].includes(e.data.if_action)) {
                // Open urls for app rating, to call or mail support team
                handleSidebarUrls(e.data.if_data)
            } else if (e.data.if_action === 'logout_user') {
                const handleLogoutCallback = () => {
                    this.props.toggleLoginModal();
                    this.props.toggleL2Modal(null, null, true);
                }
                logoutUser(handleLogoutCallback);
            }  else if (e.data.if_action === "open_my_downloads") {
                // Open the offline webview to show the downloaded content.
                sendMessageToOpenOfflineView();
            } else if (e.data.if_action === 'get_app_logo_and_name') {
                if (isAppUpdatedToLatestVersion(4.3) && this.props.app_data.app_logo !== null && this.props.app_data.app_name !== null) {
                    let msg_child = {
                        'if_action': 'set_app_logo_and_name',
                        'if_data': JSON.stringify(this.props.app_data)
                    }
                    this.ref_homepage_iframe.current.contentWindow.postMessage(msg_child, '*');
                }
            }
        });
    }

    render() {
        console.log("openhoepagemodal renders");
        return (
            <Modal show={this.state.show_modal} fullscreen={true} ref={this.ref_homepage_modal}>
                {this.state.show_shimmer_loader ? <HomepageShimmerLoader /> : null}
                <Modal.Body style={custom_modal_styles.modal_body}>
                    <iframe ref={this.ref_homepage_iframe} src={this.homepage_url} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} onLoad={() => this.attachPageChangeAction()}/>
                </Modal.Body>
            </Modal>
        )
    }
}