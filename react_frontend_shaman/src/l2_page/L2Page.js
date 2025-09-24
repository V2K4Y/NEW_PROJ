import { Component, createRef } from 'react';
import styles from './L2Page.module.css'
import { Modal } from 'react-bootstrap';
import OpenHomepageModal from './OpenHomepageModal';
import { egAPICall, BASE_URL, randString, getIframeEventHandler, getInternalBroadcastChannel, setCookie, getCookie, joinZoomMeeting, getAPNDeviceTokenAndKeyID, isAppUpdatedToLatestVersion, CREATOR_MODE, isIosMwebOpened, getParamValueOrPathNameFromMwebURL, removeAllQueryParameterFromURL, DISABLE_HOMEPAGE_WEBVIEW, isIosAppOrPwaOpened, isAppOpenedByAppleUserLooseCheck, isAppleUserLoggedInAsGuest } from '../Constant';
import { Loader } from '../general_components/loader/Loader';
import MdArrowBackIosNew from '../general_components/EGBackArrow';
import ErrorHandling from '../general_components/ErrorHandling';
import GlobalLoader from '../general_components/loader/GlobalLoader';
import AddMoreExamsScreen1 from '../add_more_exams1/AddMoreExamsScreen1';
import { withTranslation } from 'react-i18next';
import MapMwebPage from './l2_modal_content/MapMwebPage';
import { getCOISavedInCookie } from '../utils/getCOISavedInCookie';
import L2Modal from './l2_modal_content/L2Modal';
import TestQuizOrReportModal from './TestQuizOrReportModal';

class L2Page extends Component {
    constructor(props) {
        super(props)

        this.state = {
            is_eg_coi_set: false,
            hide_cart_page_header: false,
            hide_login_page_header: true,
            app_features_data: {},
            show_api_call_error_msg: null,
            app_data: {
                app_logo: null,
                app_name: null
            },
            user_data: {
                email: null,
                name: null,
                level: null,
                profile_image: null
            },
            // Iframe URLs
            iframe_url_test_app: null,
            iframe_url_cart_page: null,
            // "show" states of modals
            show_modal_l2_page: false,
            show_modal_login: false,
            show_loader_login: false,
            // Page needs to open in mWeb
            mweb_page: null,
            is_live_class_enabled: false,
            show_add_more_exam: false
        }
        this.eg_coi_cookie_name = "eg_coi";
        this.is_notification_request_granted = false;
        this.preserve_modal_show_state = false;
        // Refs of iframes in modals in order to update their URLs and attach event listeners
        this.ref_login_iframe = createRef();
        // Refs of modals to detect if they are on top so that events coming from iframes can be rejected conditionally
        this.ref_login_modal = createRef();
    }

    errorStateHandler = (error_msg = null, return_error_msg = false) => {
        // It will either set/reset the error message state or return the error message based on the arguments it received.
        if (return_error_msg) { return this.state.show_api_call_error_msg; }
        this.setState({ show_api_call_error_msg: error_msg });
    }

    loginModalBackButtonClicked() {
        // Start the loader and hide header
        this.setState({
            hide_login_page_header: true,
            show_loader_login: true
        }, () => {
            // Hide the loader automatically after 500ms of setting state as there wasn't any API call involved
            setTimeout(() => { this.setState({ show_loader_login: false }) }, 500);
        });
        // Send data to AngularJS to update UI
        let msg_child = {
            'if_action': 'signup_otp_verification_back_clicked',
        }
        this.ref_login_iframe.current.contentWindow.postMessage(msg_child, '*');
    }

    updateUserDataState = (email = null, name = null, level = null, profile_image_url = null, callback = null) => {
        this.setState({
            user_data: {
                email: email,
                name: name,
                level: level,
                profile_image: profile_image_url
            }
        }, () => {
            if (callback) callback();
        });
    }

    toggleLoginModal = (called_due_to_autologout_with_event_data = false) => {
        this.setState({
            show_modal_login: !this.state.show_modal_login,
        }, () => {
            if (this.state.show_modal_login) {
                // Reset the user data state
                this.updateUserDataState();
                // Show loader as the modal is opened
                this.setState({ show_loader_login: true });
                // Add event listener to iframe
                const ev_sign = randString(); this.ref_login_iframe.current.setAttribute('ev_sign', ev_sign);
                getIframeEventHandler(this.ref_login_modal, this.ref_login_iframe, ev_sign, (e) => {
                    if (['login_page_loaded', 'signup_page_loaded'].includes(e.data.if_action)) {
                        this.setState({ show_loader_login: false });
                    } else if (['goto_login_page', 'goto_signup_page'].includes(e.data.if_action)) {
                        this.setState({ show_loader_login: true });
                    } else if (e.data.if_action === 'login_success') {
                        this.setState({ show_modal_login: false });
                        // Remove the key from session storage if it exists to ensure the homepage refreshes after login
                        // This is crucial for the homepage sidebar to reflect the user's logged-in status
                        if (sessionStorage.getItem('is_homepage_visited')) {
                            sessionStorage.removeItem("is_homepage_visited");
                        }
                        // If Apple user was logged in as a guest earlier, then we will remove it.
                        if (isAppleUserLoggedInAsGuest()) {
                            localStorage.removeItem('is_guest_login_for_apple');
                        }
                        // When this event is received, it indicates that the user is not on the L2 page. Therefore, we call 'verifyLoginAndOpenNext'.
                        // The 'verifyLoginAndOpenNext' function takes a parameter to distinguish between an auto-logout scenario and a general case. If it is an auto-logout case, we pass 'true' as the argument.
                        // If "called_due_to_autologout_with_event_data" is true, it means the user was auto logged out and then logged in again. So, we send an event to resume the flow from that point.
                        if (called_due_to_autologout_with_event_data !== false) {
                            const bd_comm_channel = getInternalBroadcastChannel();
                            bd_comm_channel.postMessage({
                                'if_action': 'l2_page_handle_user_logged_in_after_autologout',
                                'if_data': called_due_to_autologout_with_event_data
                            });
                            this.verifyLoginAndOpenNext(true);
                        } else {
                            this.verifyLoginAndOpenNext();
                        }
                    } else if (e.data.if_action === 'ios_google_login_clicked') {
                        // Send message to iOS that google login has been clicked
                        let msg_wv = {
                            'wv_action': e.data.if_action,
                        }
                        window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                        // Add a function to global scope which the iOS can call after google login is successfully done
                        window.iOSGoogleSigninPostSuccessHandler = (data) => {
                            let iframe = document.querySelector(`iframe[ev_sign="${this.ref_login_iframe.current.getAttribute('ev_sign')}"]`);
                            if (iframe !== null) {
                                // Send data to AngularJS
                                let msg_child = {
                                    'if_action': 'ios_google_login_success',
                                    'if_data': data
                                }
                                iframe.contentWindow.postMessage(msg_child, '*');
                            }
                        };
                    } else if (['signup_otp_verification_page_loading', 'signup_otp_submit'].includes(e.data.if_action)) {
                        this.setState({ show_loader_login: true });
                    } else if (['signup_otp_verification_page_loaded', 'signup_otp_submit_invalid_response'].includes(e.data.if_action)) {
                        this.setState({
                            show_loader_login: false,
                            hide_login_page_header: false
                        });
                    } else if (e.data.if_action === 'signup_page_open_url') {
                        let msg_wv = {
                            'wv_action': 'open_branding_offer_url',
                            'wv_data': e.data.if_data
                        }
                        window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                    } else if (e.data.if_action === 'ios_apple_login_clicked') {
                        // Send message to iOS that apple login has been clicked
                        let msg_wv = {
                            'wv_action': e.data.if_action
                        }
                        window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                        // Add a function to global scope which the iOS can call after apple login has been clicked.
                        window.iOSAppleSigninPostHandler = (data = null, error_code = null) => {
                            const parsed_data = JSON.parse(data);
                            if (parsed_data.email === "" && (JSON.parse(atob(parsed_data['id_token'].split('.')[1]))).email === undefined) {
                                // If user's apple account doesn't include email, then show message to user either to use account having email address ro sign in manually
                                this.errorStateHandler("Apple sign-in is unavailable because your account is missing an email. Please sign in manually or use an Apple account that has an email linked to it.");
                                return;
                            }
                            if (data !== null) {
                                // Apple authentication succeeds, so send message to Angular to store user data and for server authentication.
                                let iframe = document.querySelector(`iframe[ev_sign="${this.ref_login_iframe.current.getAttribute('ev_sign')}"]`);
                                if (iframe !== null) {
                                    // Send data to AngularJS
                                    let msg_child = {
                                        'if_action': 'ios_apple_login_success',
                                        'if_data': data
                                    }
                                    iframe.contentWindow.postMessage(msg_child, '*');
                                }
                            } else {
                                // Apple authentication failed.
                                /*
                                Error Codes-
                                    1001 - User cancelled the Apple Login attempt.
                                    1000 - As of now, we are observing this in below mentioned cases:
                                        - When user will be redirected to first login to their device with Apple ID.
                                        - When "Sign In With Apple" is not configured with bundle id.
                                        - When newtwork disconnects in between Apple Login Authorization
                                    We are not showing error message for these two error codes as there are many cases which is indistinguishable for error code 1000 and most frequently encountered one is, when apple id is not configured in users's device. So showing error in that case is not required.
                                    Also, there is no point of showing error dialog when user cancelled the login attempt on it's own.
                                    For all other cases, a general error message will be displayed.
                                */
                                if (error_code === 1001 || error_code === 1000) {
                                    return;
                                }
                                this.errorStateHandler("The authorization attempt has failed.");
                            }
                        };
                    } else if (e.data.if_action === 'login_failed') {
                        // Display error dialog in case of server side validation failed for Apple and Google Login.
                        this.errorStateHandler(e.data.if_data);
                    }
                }, false);
            }
        });
    }

    resetStates(reset_l2_page_modal_state = false) {
        this.setState({ 
            show_modal_l2_page: reset_l2_page_modal_state ? false : this.state.show_modal_l2_page,
            app_features_data: {}
        });
    }

    verifyLoginAndOpenNext(called_due_to_autologout = false) {
        /*
            Objective of this function:
                1. When this function called, it is assumed that user is not on the L2 page. 
                2. It checks whether app is being opened for the first or not.
                3. If opened for the first time, it opens the login page.
                4. If not, then it verifies whether user is logged in or not. If not, then open the login page.
                5. If logged in then either open the L2 page or AddMoreExamsScreen based on the coi cookie data.
        */
        const nonLoggedInCallback = () => {
            // This Function will be called when user not logged in.
            this.toggleLoginModal();
        }

        // Condition to check whether the app is opened for the first time or not.
        if (getCookie('eg_fto') === null && isIosAppOrPwaOpened()) {
            // Control here implies that the app is being opened for the first time.
            //  Hence we navigate to login page directly if not opened by Apple user
            if (isAppOpenedByAppleUserLooseCheck()) {
                this.setState({ show_add_more_exam: true });
            } else {
                nonLoggedInCallback();
            }
            // We are setting an expiry date of cookie to be 10 years, because without expiry, the cookie becomes a session cookie.
            // Setting the cookie to differentiate that app opened for the first time or not.
            setCookie('eg_fto', 1, 10);
            // Sending event that React has been loaded and will be useful to detect whether we need to load the webView or not in case of network disconnection and also to remove the launch screen from UI.
            let msg_wv = {
                'wv_action': 'react_page_loaded'
            }
            window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
        } else {
            let url = "/api/v2/userprofile?action=myaccount";
            egAPICall(url, null, null, {}, null, true, false).always((_, __, xhr) => {
                // If xhr.getResponseHeader is undefined then will return the control from here.
                if (xhr.getResponseHeader === undefined) {
                    return;
                }
                let logged_in = !xhr.getResponseHeader("content-type").includes("text/html");
                // If user is not logged and page is not opened in mWeb, then open the login modal
                if (logged_in === false && isIosAppOrPwaOpened() && !isAppOpenedByAppleUserLooseCheck()) {
                    nonLoggedInCallback();
                } else {
                    if (logged_in && !isAppleUserLoggedInAsGuest()) {
                        // Save user's email, name and level, if login is successfull and apple guest login is not there, as we will be using it later
                        this.updateUserDataState( xhr.responseJSON.result.data.email, xhr.responseJSON.result.data.name, xhr.responseJSON.result.user.level, xhr.responseJSON.result.data.profile_image);
                    }
                    // If notiifcation request granted, then we will call the function to store device token
                    if (this.is_notification_request_granted) {
                        getAPNDeviceTokenAndKeyID()
                        // Global function to join zoom meeting from notification
                        window.joinLiveClassFromNotification = (zoom_meeting_id, zoom_meeting_password, live_class_schedule_id) => {
                            joinZoomMeeting(zoom_meeting_id, zoom_meeting_password, live_class_schedule_id, this.state.user_data.name, (error_msg) => {
                                this.errorStateHandler(error_msg);
                            });
                        }
                    }

                    window.redirectToPassedURLOrOpenL2AsPerCOICookie = (url = null, ignore_everything_and_open_homepage = false, preserve_l2_modal_state = false) => {
                        if (ignore_everything_and_open_homepage) {
                            /* 
                                1. Set mweb page state to 'homepage'
                                2. Reset all other states along with l2 page modal state as well so that no further flow will get affect due to previously set data
                            */ 
                            this.setState({ mweb_page: 'homepage' });
                            this.resetStates(true);
                            return;
                        }

                        const updateURLAndSetCookie = (l2_url, course_id, course_name, data_id = null, data_name = null) => {
                            // Update the URL based on data and set the coi cookie
                            const redirect_url = new URL(BASE_URL + l2_url + `?${course_name}=${course_id}` + (data_id !== null ? `&${data_name}=${data_id}` : ''));
                            window.history.replaceState({}, '', redirect_url);
                            setCookie(this.eg_coi_cookie_name, btoa(JSON.stringify([l2_url.match(/\/tests\/(\d+)\/[\S]+/)[1], ''])));
                        }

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
                        // Check the url and open the page accordingly
                        const mweb_url = getParamValueOrPathNameFromMwebURL();
                        // If route is of daily_news or current_affairs, then we will open that modal directly and return control from there as we don't have L2 data in this case
                        if (mweb_url === '/current_affairs') {
                            this.setState({ mweb_page: 'current_affairs' });
                            removeAllQueryParameterFromURL();
                            return;
                        } else if (mweb_url === '/daily_news') {
                            this.setState({ mweb_page: 'daily_news' });
                            removeAllQueryParameterFromURL();
                            return;
                        } else if (mweb_url === '/my_profile') {
                            // If route is of my_profile, then we will open 'My Account' modal directly and return control from there as we don't have L2 data in this case
                            this.setState({ mweb_page: 'my_profile' });
                            return;
                        } else if (mweb_url.match(/^\/cart\/exam_package\/\d+$/)) {
                            // Matched url pattern like - "/cart/exam_package/374" and open the cart page
                            this.setState({
                                mweb_page: 'cart_page',
                                iframe_url_cart_page: window.location.href
                            });
                            removeAllQueryParameterFromURL();
                            return;
                        } else if (mweb_url === '/static/media/appx_dl.html') {
                            const decode_data = JSON.parse(atob(getParamValueOrPathNameFromMwebURL('digest')))
                            if (decode_data.act_code === 2) {
                                // Join live class
                                this.updateUserDataState( xhr.responseJSON.result.data.email, xhr.responseJSON.result.data.name, xhr.responseJSON.result.user.level, xhr.responseJSON.result.data.profile_image, () => {
                                    joinZoomMeeting(null, null, decode_data.act_data, this.state.user_data.name, (error_msg) => {
                                        this.errorStateHandler(error_msg);
                                    });
                                });
                                return;
                            } else if (decode_data.act_code === 1) {
                                // Open Live Class Course
                                updateURLAndSetCookie(decode_data.exam_url, decode_data.act_data, 'lcco_id');
                            } else if (decode_data.act_code === 11) {
                                // Open E-Book Course
                                updateURLAndSetCookie(decode_data.exam_url, decode_data.act_data, 'ebco_id');
                            } else if (decode_data.act_code === 22) {
                                // Open Video Course
                                updateURLAndSetCookie(decode_data.exam_url, decode_data.act_data, 'vdco_id');
                            } else if (decode_data.act_code === 21) {
                                // Play video from video course
                                updateURLAndSetCookie(decode_data.exam_url, decode_data.act_data[0], 'vdco_id', decode_data.act_data[1], 'video_id');
                            } else if (decode_data.act_code === 12) {
                                // Open e-book
                                updateURLAndSetCookie(decode_data.exam_url, decode_data.act_data[0], 'ebco_id', decode_data.act_data[1], 'ebook_id');
                            }
                        } else if (mweb_url.match(/\/testapp\/\d+/) || mweb_url.match(/\/quizapp\/\d+/) || mweb_url.match(/\/my_report\/\d+\/\d+/)) {
                            // Matches the URL path like - "/testapp/20732" or "/quizapp/846" or "/my_report/0/109889"
                            this.setState({
                                mweb_page: 'test_or_quiz_app',
                                iframe_url_test_app: mweb_url
                            });
                            removeAllQueryParameterFromURL();
                            return;
                        } else if (mweb_url.match(/\/exams\/(?:[^/]+\/)?(\d+)$/)) {
                            // Handle L0 url
                            this.setState({ mweb_page: 'add_more_exams' });
                            return;
                        } else if (mweb_url.match(/\/tests\/(\d+)\/[\S]+/)) {
                            // Matched url pattern like this - "/tests/71/rrb-ntpc"
                            // Unlike the cases above where we remove the query parameter, here we keep it because it is not fully consumed yet and is needed for further decisions. We will remove the query parameter once it has been fully used and is no longer needed.
                            // Set the coi cookie with empty L2 name as at this point of time we don't have l2 name
                            setCookie(this.eg_coi_cookie_name, btoa(JSON.stringify([mweb_url.match(/\/tests\/(\d+)\/[\S]+/)[1], ''])));
                        }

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
                    }

                    // Called only when opened in mWeb or app not updated else it will get called from Swift
                    if (isIosMwebOpened() || !isAppUpdatedToLatestVersion(6.4)) {
                        window.redirectToPassedURLOrOpenL2AsPerCOICookie();
                    }
                }
                // Sending event that React has been loaded and will be useful to detect whether we need to load the webView or not in case of network disconnection and also to remove the launch screen from UI.
                let msg_wv = {
                    'wv_action': 'react_page_loaded'
                }
                window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
            });
        }
    }

    // Responsible for hiding or showing feature when admin disables or enables feature for wl-client
    async getAppFeatureStatus(l2_id) {
        if (l2_id === undefined || l2_id === null || (typeof l2_id === 'string' && l2_id.trim() === '') || (typeof l2_id !== 'string' && typeof l2_id !== 'number')) {
            // Return if l2_id is invalid to avoid any server error.
            return;
        }

        let opt_req_parameters = {
            data: {
                'l2_id': l2_id
            }
        }
        // If L2 name is not set or empty then we will pass an additional query parameter to get L2 name also in response
        if (!this.state.l2_name) {
            opt_req_parameters['data']['also_send_l2_name'] = true;
        }
        let url = '/api/v1/android/app_feature_status';
        let resp = await egAPICall(url, null, null, opt_req_parameters);
        if (resp.status) {
            this.setState({ 
                app_features_data: resp.result.data,
                l2_name: this.state.l2_name ? this.state.l2_name : resp.result.data.l2_name
            });
        } else {
            alert(resp.msg);
        }
    }

    testAppToggleModal = (test_url_iphone = null) => {
        this.setState({ iframe_url_test_app: test_url_iphone });
    }

    toggleModal = (l2_id = 907, l2_name = "Axis Bank CSO", preserve_modal_show_state = false) => {
        this.setState({
            show_modal_l2_page: preserve_modal_show_state ? this.state.show_modal_l2_page : !this.state.show_modal_l2_page,
            l2_id: l2_id,
            l2_name: l2_name
        }, () => {
            if (this.state.show_modal_l2_page) {
                // Set the cookie with the passed data so that in subsequent opening state can be maintained and encoding l2_id and l2_name.
                setCookie(this.eg_coi_cookie_name, btoa(JSON.stringify([l2_id, l2_name])));
                this.setState({ is_eg_coi_set: true }, () => {
                    // State reset
                    this.resetStates();

                    // API call of knowing App feature status which will update the features(articles, current affairs, daily news, video courses) UI(show and hide) according to availablity.
                    this.getAppFeatureStatus(this.state.l2_id);
                    this.preserve_modal_show_state = preserve_modal_show_state;
                });
            }
        });
    }

    componentWillMount() {
        // API call to get app features data.
        let url = '/api/v1/android/app_feature_status';
        egAPICall(url, (eg_this, resp) => {
            if (resp.status) {
                this.setState({ is_live_class_enabled: resp.result.data.ft_allow_live_classes });
                // If live class feature is enabled for the app and app is updated then only we will request for notification preference.
                if (resp.result.data.ft_allow_live_classes && isAppUpdatedToLatestVersion(5.8) && !isIosMwebOpened()) {
                    // Callback function called from Swift to get the user ntoification preference.
                    window.requestNotificationPermisssionCallback = (is_request_granted) => {
                        eg_this.is_notification_request_granted = is_request_granted;
                        eg_this.verifyLoginAndOpenNext();
                    }
                    let msg_wv = {
                        'wv_action': 'request_notification_permisssion'
                    }
                    window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                } else {
                    eg_this.verifyLoginAndOpenNext();
                }
                // If creator mode is active then we set the value of global variable as true and show 'course' keyword instead of 'exam'
                if (resp.result.data.ft_active_creator_mode) {
                    CREATOR_MODE.active = true;
                }
            } else {
                // The function is also passed into the error_callback to ensure its execution even if this API call failed. Since this API call is only to configure app for push notifications when live class is enabled, it's important for the app to continue functioning despite any failures in this specific API call.
                eg_this.verifyLoginAndOpenNext();
            }
        }, this, {}, (eg_this) => eg_this.verifyLoginAndOpenNext(), true, false);
        
        // Instead of adding broadcast channel in "constructor" we have choosen to add it here, because if its added in constructor then it was getting called 2 times.
        // Currently this channel, is being used exclusively to communicate logout cases.
        const bd_case_channel = getInternalBroadcastChannel();
        bd_case_channel.onmessage = e => {
            if (e.data.if_action === 'l2_page_handle_user_logged_out') {
                this.toggleLoginModal(e.data.if_data);
            }
        }

        // Global function to be called from Swift for app logo and name.
        window.appLogoAndName = (app_logo, app_name) => {
            this.setState({
                app_data: {
                    app_logo: app_logo,
                    app_name: isIosMwebOpened() ? app_name : atob(app_name)
                }
            });
        }
        // Send event to Swift to get app logo and name.
        let msg_wv = {
            'wv_action': 'get_app_logo_and_name'
        }
        window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
    }

    render() {
        return (
            <div className="container-fluid">
                {this.state.mweb_page
                    ?  <MapMwebPage 
                            state={{
                                mweb_page: this.state.mweb_page,
                                user_data: this.state.user_data,
                                app_data: this.state.app_data,
                                app_features_data: this.state.app_features_data,
                                iframe_url_cart_page: this.state.iframe_url_cart_page,
                                iframe_url_test_app: this.state.iframe_url_test_app
                            }}
                            handlers={{
                                resetMwebPageState: () => this.setState({ mweb_page: null }),
                                toggleLoginModal: this.toggleLoginModal,
                                toggleL2Modal: this.toggleModal,
                                paymentSuccessCallback: () => { window.redirectToPassedURLOrOpenL2AsPerCOICookie(null, true) },
                                hideTestAppModal: () => this.setState({ iframe_url_test_app: null }),
                                testAppToggleModal: this.testAppToggleModal,
                                updateUserDataState: this.updateUserDataState,
                                resetCartPageModalState: () => this.setState({ iframe_url_cart_page: null })
                            }}
                        />
                    : !this.state.is_eg_coi_set
                        // User login check is crucial because the initially `coi` state is set to `false`, which causes the homepage component to load directly. However, since the user is not logged in, the login modal will open i.e login modal is the top modal. We only listen iframe events for the top modal to prevent side effects, that means the iframe events of the homepage are not being monitored, so loader will not hide when the user logs in, because the message is sent already but not received by the homepage component
                        // Also when the app is launched, hoempage might appear for sometime before login page gets loaded
                        ? this.state.show_add_more_exam
                            ? <AddMoreExamsScreen1 translate={this.props.t} app_language={this.props.i18n.language} toggleL2Modal={(l2_id, l2_name) => { this.toggleModal(l2_id, l2_name, false) }} user_data={this.state.user_data} hideAddMoreExams={() => this.setState({ show_add_more_exam: false })} />
                            : this.state.user_data.email !== null
                                ? <OpenHomepageModal 
                                    user_data={this.state.user_data} 
                                    app_data={this.state.app_data} 
                                    toggleLoginModal={this.toggleLoginModal}
                                    toggleL2Modal={this.toggleModal}
                                />
                                : null
                        : <div>
                            {this.state.show_modal_l2_page && 
                                <L2Modal
                                    state={{
                                        l2_id: this.state.l2_id,
                                        l2_name: this.state.l2_name,
                                        user_data: this.state.user_data,
                                        app_features_data: this.state.app_features_data,
                                        is_live_class_enabled: this.state.is_live_class_enabled,
                                        app_data: this.state.app_data
                                    }}
                                    handlers={{
                                        toggleModal: this.toggleModal,
                                        updateUserDataState: this.updateUserDataState,
                                        toggleLoginModal: this.toggleLoginModal,
                                        testAppToggleModal: this.testAppToggleModal
                                    }}
                                    preserve_modal_show_state={this.preserve_modal_show_state}
                            />}
                        </div>
                }
                {this.state.iframe_url_test_app !== null
                    ? <TestQuizOrReportModal translate={this.props.t} iframe_url={this.state.iframe_url_test_app} hideTestAppModal={this.testAppToggleModal} />
                    : null
                }
                <Modal ref={this.ref_login_modal} show={this.state.show_modal_login} fullscreen={true}>
                    {this.state.show_loader_login ? <Loader /> : null}
                    {!this.state.hide_login_page_header ? <Modal.Header><MdArrowBackIosNew className={styles.back_arrow} onClick={() => this.loginModalBackButtonClicked()}></MdArrowBackIosNew></Modal.Header> : ""}
                    <Modal.Body style={{ padding: "0", height: "100%" }}>
                        <iframe ref={this.ref_login_iframe} src={`${BASE_URL}/login?is_app_live=${!isAppOpenedByAppleUserLooseCheck()}`} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} ></iframe>
                    </Modal.Body>
                </Modal>
                {this.state.show_api_call_error_msg !== null
                    ? <ErrorHandling errorStateHandler={this.errorStateHandler} />
                    : null
                }
                <GlobalLoader />
            </div>
        )
    }
}

export default withTranslation()(L2Page);