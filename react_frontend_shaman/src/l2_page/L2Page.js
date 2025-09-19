import { Component, createRef } from 'react';
import styles from './L2Page.module.css'
import Header from './HeaderL2';
import { Modal } from 'react-bootstrap';
import OfferBanner from './offer_banner/OfferBanner';
import DailyNewsAndCurrentAffairs from './DailyNewsAndCurrentAffairs';
import ProgressList from './progress_list/ProgressList';
import Quizzes from './latest_quizzes/Quizzes';
import CurrentAffairs from './current_affairs/CurrentAffairs';
import Articles from './articles/Articles';
import BottomNavigation from './bottom_navigation/BottomNavigation';
import OpenHomepageModal from './OpenHomepageModal';
import { egAPICall, BASE_URL, randString, getIframeEventHandler, getInternalBroadcastChannel, custom_modal_styles, setCookie, getCookie, removeCookie, joinZoomMeeting, getAPNDeviceTokenAndKeyID, isAppUpdatedToLatestVersion, CREATOR_MODE, isIosMwebOpened, getParamValueOrPathNameFromMwebURL, removeAllQueryParameterFromURL, DISABLE_HOMEPAGE_WEBVIEW, isIosAppOrPwaOpened, isAppOpenedByAppleUserLooseCheck, isAppleUserLoggedInAsGuest } from '../Constant';
import $ from 'jquery';
import { Loader } from '../general_components/loader/Loader';
import MdArrowBackIosNew from '../general_components/EGBackArrow';
import CartPage from './cart_page/cart_page';
import VideoCoursesScreen from './video_course_feature/video_course_section/VideoCoursesScreen';
import VideosListScreenBase from './video_course_feature/video_list_section/VideoListScreenBase';
import LiveClassCoursesScreen from './live_class_feature/live_class_courses/LiveClassCoursesScreen';
import ELibraryCoursesScreen from './elibrary_feature/elibrary_course_section/ELibraryCoursesScreen';
import ELibraryListScreenBase from './elibrary_feature/elibrary_list_section/ELibraryListScreenBase';
import ErrorHandling from '../general_components/ErrorHandling';
import ParentFolderScreen from '../general_components/parent_folder_screen/ParentFolderScreen';
import GlobalLoader from '../general_components/loader/GlobalLoader';
import DailyNews from './daily_news/DailyNews';
import L2Sidebar from './l2_sidebar/L2Sidebar';
import Stats from './Stats';
import VideoCourseCards from './dashboard_feature_cards/VideoCourseCards';
import ELibraryCourseCards from './dashboard_feature_cards/ELibraryCourseCards';
import LiveClassCourseCardsDashboard from './dashboard_feature_cards/LiveClassCourseCardsDashboard';
import TestQuizOrReportModal from './TestQuizOrReportModal';
import TestShimmerLoader from '../general_components/loader/CourseListShimmerLoader';
import AddMoreExamsScreen1 from '../add_more_exams1/AddMoreExamsScreen1';
import { withTranslation } from 'react-i18next';
import UpcomingLiveClassCard from './dashboard_feature_cards/UpcomingLiveClassCard';

class L2Page extends Component {
    constructor(props) {
        super(props)

        this.state = {
            is_eg_coi_set: false,
            l3_insight: [],
            quiz_insight: {
                quizzes: []
            },
            language_json: {},
            hide_cart_page_header: false,
            hide_login_page_header: true,
            offer_banner_data: [],
            article_url: null,
            ca_list_data: [],
            dn_data: [],
            app_features_data: {},
            lang_data: {},
            video_course_api_response: null,
            video_courses_data: null,
            live_class_course_cards_data: null,
            upcoming_live_class_card_data: null,
            currency: '₹',
            elibrary_courses_data: [],
            elibrary_course_api_response: null,
            show_api_call_error_msg: null,
            article_exam_page_data: [],
            classroom_assistance_schedule_test_count: 0,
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
            iframe_url_test_tab: null,
            iframe_url_test_app: null,
            iframe_url_cart_page: null,
            // "show" states of modals
            show_modal_l2_page: false,
            show_modal_login: false,
            // Loader visibility state of each modal
            show_shimmer_test_page_modal: false,
            show_loader_login: false,
            // Page needs to open in mWeb
            mweb_page: null,
            l2_details_ds: null,
            is_live_class_enabled: false,
            show_add_more_exams: false
        }
        this.l3_insight_l2_id = null;
        this.last_active_tab = 0;
        this.eg_coi_cookie_name = "eg_coi";
        this.is_notification_request_granted = false;
        // Ref to bottom navigation HTML DOMs
        this.ref_bottom_navigation_tabs = [
            createRef(),
            createRef(),
            createRef(),
            createRef(),
            createRef()
        ];
        // Refs of the other imported components whose internal functions we need to call in this component
        this.ref_bottom_navigation = createRef();
        this.ref_cart_page = createRef();
        this.ref_video_courses_screen = createRef();
        this.ref_live_class_courses_screen = createRef();
        this.ref_elibrary_courses_screen = createRef();
        this.ref_add_more_exam_page1 = createRef();
        // Refs of iframes in modals in order to update their URLs and attach event listeners
        this.ref_test_page_iframe = createRef();
        this.ref_login_iframe = createRef();
        // Refs of modals to detect if they are on top so that events coming from iframes can be rejected conditionally
        this.ref_l2_modal = createRef();
        this.ref_login_modal = createRef();
    }

    updateTestTabIframeUrl(l3_id = null, tabSwitchPostReady) {
        let url = `${BASE_URL}/tests/${this.state.l2_id}/id`;
        let q_args = { 'pextn': 1 };
        if (l3_id !== null) {
            q_args['l3_id'] = l3_id;
        };
        url += `?${$.param(q_args)}&old_mweb_page=1`;
        /*
        We skip updating the URL in 2 cases to avoid un-necessary reloading:
            1. If URL is same as the one currently opened
            2. When "l3_id" is null and "iframe_url_test_tab" is already set. This case implies that we are going to tests tab from bottom navigation
               and hence the previous state can be opened directly
        */
        if (url === this.state.iframe_url_test_tab) { 
            tabSwitchPostReady();
            return;
        }
        if (l3_id === null && this.state.iframe_url_test_tab !== null) {
            tabSwitchPostReady();
            return;
        }
        // Control here implies that above 2 condtions are not true
        this.setState({
            iframe_url_test_tab: url
        });
    }

    updateVideoCourseDataInState = (ignore_cache = true, video_course_id = null, callback = null) => {
        // The default value of "ignore_cache" is kept as "true" because in all cases except tab swithcing, the idea would be to get the updated data.
        if (!ignore_cache) {
            if (this.state.app_features_data.video_course_ids && this.state.video_course_api_response && this.state.video_course_api_response.video_course_details && this.state.app_features_data.video_course_ids[0] === this.state.video_course_api_response.video_course_details[0]) {
                return;
            }
        }
        let url = `/api/v3/cart/exam_package/0?vdco_id=${video_course_id !== null ? video_course_id : this.state.app_features_data.video_course_ids[0]}`;
        egAPICall(url, (eg_this, resp) => {
            if (resp.status) {
                eg_this.setState({
                    video_course_api_response: resp.result.data,
                    // Below state is set for 'VideoCourseCards' component in case if only single course is available.
                    // If video course id is null, then it imples the case of single course i.e. called from L2 page only and we need to set the video_courses_data, else it is the case of multiple course and called from other component to get the video list, so no need to update the state of video_courses_data
                    video_courses_data: video_course_id !== null ? this.state.video_courses_data : [[...resp.result.data.video_course_details]]
                }, () => {
                    if (callback) { callback(); }
                    // This function is called by the 'getAppFeatureStatus' function along with other functions
                    // If we don't check for the parameter name in the URL, it could unintentionally remove any existing parameter. 
                    // As only one query parameter will be present at a time among different courses (video, e-library, live class), we ensure that the specific parameter exists before removing it.
                    // Remove query parameter if url only contains course id,  as video id is needed on the list screen to play video
                    if (getParamValueOrPathNameFromMwebURL('vdco_id') && getParamValueOrPathNameFromMwebURL('video_id') === null) {
                        // Removing query parameter from url once consumed so that further flow will not get affect due to the presence of it
                        removeAllQueryParameterFromURL();
                    }
                });
            } else {
                eg_this.errorStateHandler(resp.msg);
            }
        }, this, null, null, true, true, 1);
    }

    updateElibraryCourses() {
        // To avoid api call if state is already updated
        if (this.state.elibrary_courses_data.length > 0) {
            return;
        }
        let opt_req_parameters = {
            data: {
                'action': 'get_ebook_courses_with_l2_id',
                'l2_id': this.state.l2_id
            },
            method: 'POST'
        }
        // APi call for elibrary courses data
        let url = '/api/v2/android/generic_handler';
        egAPICall(url, (eg_this, resp) => {
            if (resp.status) {
                eg_this.setState({
                    elibrary_courses_data: resp.result.data
                }, () => {
                    if (eg_this.state.elibrary_courses_data.length === 1) {
                        // If only one course is available then will open the List Screen directly
                        eg_this.updateELibraryCourseDataInState(this.state.elibrary_courses_data[0][0]);
                    }
                });
            } else {
                eg_this.errorStateHandler(resp.msg);
            }
        }, this, opt_req_parameters);
    }

    updateELibraryCourseDataInState = (elib_course_id, callback = null) => {
        // API call for e-library course details
        let url = `/api/v2/cart/exam_package/0?ebco_id=${elib_course_id}`;
        egAPICall(url, (eg_this, resp) => {
            if (resp.status) {
                eg_this.setState({
                    elibrary_course_api_response: resp.result.data
                }, () => {
                    if (callback) { callback(); }
                    // This function is called by the 'getAppFeatureStatus' function along with other functions
                    // If we don't check for the parameter name in the URL, it could unintentionally remove any existing parameter. 
                    // As only one query parameter will be present at a time among different courses (video, e-library, live class), we ensure that the specific parameter exists before removing it.
                    // Remove query parameter if url only contains course id,  as ebook id is needed on the list screen to open pdf
                    if (getParamValueOrPathNameFromMwebURL('ebco_id') && getParamValueOrPathNameFromMwebURL('ebook_id') === null) {
                        // Removing query parameter from url once consumed so that further flow will not get affect due to the presence of it
                        removeAllQueryParameterFromURL();
                    }
                });
            } else {
                eg_this.errorStateHandler(resp.msg);
            }
        }, this, null, null, true, true, 1);
    }

    updateLiveClassCourseDataInState = () => {
        // Get data of live class courses and update state
        let opt_req_parameters = {
            data: {
                'action': 'get_live_class_courses_with_l2_id',
                'l2_id':  this.state.l2_id
            },
            method: 'POST'
        };
        let url = '/api/v2/android/generic_handler';
        egAPICall(url, (eg_this, resp) => {
            if (resp.status) {
                eg_this.setState({ 
                    live_class_course_cards_data: resp.result.data.live_class_course_details,
                    upcoming_live_class_card_data: resp.result.data.upcoming_events 
                });
            }
        }, this, opt_req_parameters)
    }

    errorStateHandler = (error_msg = null, return_error_msg = false) => {
        // It will either set/reset the error message state or return the error message based on the arguments it received.
        if (return_error_msg) { return this.state.show_api_call_error_msg; }
        this.setState({ show_api_call_error_msg: error_msg });
    }

    async updateLanguagesJSONData(callback = null) {
        // API call for language JSON
        // This API returns a JSON response that does not include a status key. So, our response status check during API calls always returns false. This will lead users to the login page on mWeb also if they are not logged in. To fix this, we will set the 'login_error_handling' to false for mWeb.
        let language_json = await egAPICall('/static/json/languages_map.json', null, null, {}, null, true, !isIosMwebOpened() && !isAppOpenedByAppleUserLooseCheck());
        this.setState({ language_json: language_json }, () => {
            if (callback) { callback(); }
        });
    }

    updateTestPageLangauge(lang_id) {
        // Send message to test page to update language when changed from React.
        let msg_child = {
            'if_action': 'update_language',
            'if_data': lang_id
        }
        this.ref_test_page_iframe.current.contentWindow.postMessage(msg_child, '*');
    }

    async tabSwitch(idx_tab, l3_id = null) {
        // Define a common callback function that should be called after tab switching is over.
        const tabSwitchPostReady = () => {
            this.setState({ show_shimmer_test_page_modal: false });
        };
        if (idx_tab === 0 || idx_tab === 1) {
            // Start the loader
            this.setState({ show_shimmer_test_page_modal: true });
        }
        // Hide last active tab in L2 Page
        this.ref_bottom_navigation_tabs[this.last_active_tab].current.style.display = "none";
        // Show the current passed tab index in L2 Page
        this.ref_bottom_navigation_tabs[idx_tab].current.style.display = "block";
        // Update bottom navigation UI
        this.ref_bottom_navigation.current.tabSwitch(idx_tab);
        this.last_active_tab = idx_tab;
        // Update the UI inside the displayed tab
        if (idx_tab === 0) {
            // This tab has no caching architecture defined in it, unlike Tab 1 & 2. Also, as this tab calls 2 function,
            // its not clear in which function we should implement caching. Hence we write the caching logic here itself.
            if (this.state.l2_id === this.l3_insight_l2_id) {
                tabSwitchPostReady();
                return;
            }
            // API call to update tests and quiz data. You will notice that we have associated the function "tabSwitchPostReady" with
            // this function instead of "getOfferBannerData", because this API will take much longer time than the other.
            this.apiCallForQuizAndTests(this.state.l2_id, () => {
                this.l3_insight_l2_id = this.state.l2_id;
                tabSwitchPostReady();
            });
            // API call offer banner data for all except 'wikiexams' for the time being app is not live.
            if (BASE_URL !== "https://wikiexams.com") {
                this.getOfferBannerData(this.state.l2_id);
            }
        } else if (idx_tab === 1) {
            this.updateTestTabIframeUrl(l3_id, tabSwitchPostReady);
            if (getParamValueOrPathNameFromMwebURL('test_id')) {
                // Removing query parameter from url once consumed so that further flow will not get affect due to the presence of it
                removeAllQueryParameterFromURL();
            }
        } else if (idx_tab === 2) {
            if (this.state.elibrary_courses_data.length === 1 && this.elibrary_ref) {
                // Call function on Parent, which forwards to Child
                this.elibrary_ref.calculateDescriptionHeight();
            }
        } else if (idx_tab === 3) {
            if (this.state.app_features_data.video_course_ids.length === 1 && this.video_ref) {
                // Call function on Parent, which forwards to Child
                this.video_ref.calculateDescriptionHeight();
            }
        }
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

    updateUserDataState(email = null, name = null, level = null, profile_image_url = null, callback = null) {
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

    toggleLoginModal(called_due_to_autologout_with_event_data = false) {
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
            iframe_url_test_tab: null,
            video_course_api_response: null,
            elibrary_course_api_response: null,
            elibrary_courses_data: [],
            article_exam_page_data: [],
            article_url: null,
            video_courses_data: null,
            live_class_course_cards_data: null,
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
            //  Hence we navigate to login page directly if not opened by Apple user else open the exam selection screen.
            if (isAppOpenedByAppleUserLooseCheck()) {
                this.setState({ show_add_more_exams: true }, () => {
                    this.ref_add_more_exam_page1.current.toggleModal();
                })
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
                            this.concatNewCurrentAffairPageData(1);
                            this.setState({ mweb_page: 'current_affairs' });
                            removeAllQueryParameterFromURL();
                            return;
                        } else if (mweb_url === '/daily_news') {
                            this.concatDailyNewsPageData(1);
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
                            }, () => {
                                this.ref_cart_page.current.cartPageToggleModal();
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
                            this.setState({ mweb_page: 'add_more_exams' }, () => {
                                this.ref_add_more_exam_page1.current.toggleModal();
                            });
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
                            let eg_coi_selection_data = this.getCOISavedInCookie();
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
                                        this.setState({ show_add_more_exams: true }, () => {
                                            this.ref_add_more_exam_page1.current.toggleModal();
                                        })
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

    async updateTestseriesProgressCards(l2_id, l2_details_ds, tabSwitchPostReady) {
        function getCardsUIDSFromL2DetailsDS(l2_details_ds) {
            let l3_cards_ui_ds = [];
            for (let l3_ds of l2_details_ds["L3"]) {
                let l5_count = 0, l5_attempted_count = 0;
                for (let l4_ds of l3_ds["L4"]) {
                    for (let l5_ds of l4_ds["L5"]) {
                        if (l5_ds[7]) {
                            l5_attempted_count += 1;
                        }
                    }
                    l5_count += l4_ds["L5"].length;
                }
                l3_cards_ui_ds.push([l3_ds.name, l5_attempted_count, l5_count, l3_ds.id]);
            }
            return l3_cards_ui_ds;
        }

        function getL4DetailsFromL3Id(l3_id) {
            let url = `/api/v1/ecatalog/L4/${l2_id}/${l3_id}`;
            return egAPICall(url, null);
        }

        for (let l3_ds of l2_details_ds["L3"]) {
            let response_ds = await getL4DetailsFromL3Id(l3_ds["id"]);
            let l3_details_ds = response_ds["result"]["data"];
            l3_ds["L4"] = l3_details_ds;
        }
        let l3_cards_ui_ds = getCardsUIDSFromL2DetailsDS(l2_details_ds);
        this.setState({
            l3_insight: l3_cards_ui_ds,
        }, () => {
            tabSwitchPostReady();
        });
    }

    async getL3DetailsFromL2Id(l2_id) {
        let url = `/api/v1/ecatalog/L3/${l2_id}`;
        return (await egAPICall(url, null))["result"]["data"];
    }

    async updateQuizzesCard(l2_id, l2_details_ds = null) {
        if (l2_details_ds === null) {
            // "l2_details_ds" is not "null" for cases when control comes here from function "apiCallForQuizAndTests". Otherwise its always "null".
            l2_details_ds = await this.getL3DetailsFromL2Id(l2_id);
        }
        let quizzes = [];
        for (let quiz_raw_ds of l2_details_ds['quizes']) {
            quizzes.push(quiz_raw_ds);
        }
        if (Object.keys(this.state.language_json).length === 0) {
            // Will only call the language API if 'language_json' state is empty
            await this.updateLanguagesJSONData();
        }
        this.setState({ quiz_insight: { quizzes: quizzes } });
    }

    async apiCallForQuizAndTests(l2_id, tabSwitchPostReady) {
        let l2_details_ds = await this.getL3DetailsFromL2Id(l2_id);
        this.setState({ l2_details_ds: l2_details_ds });
        this.updateTestseriesProgressCards(l2_id, l2_details_ds, tabSwitchPostReady);
        this.updateQuizzesCard(l2_id, l2_details_ds);
    }

    async getOfferBannerData(l2_id) {
        let opt_req_parameters = {
            data: {
                'exam_id': l2_id,
                'level': '2'
            },
            method: 'POST'
        }
        let url = '/api/v2/android/single_app_offers';
        let resp = await egAPICall(url, null, null, opt_req_parameters);
        this.setState({ offer_banner_data: resp.result.data });
    }

    async getArticlesData(l2_id) {
        if (BASE_URL === 'https://testseries.edugorilla.com') {
            let opt_req_parameters = {
                data: {
                    'l2_id': l2_id,
                    'action': 'get_about_exam_url'
                },
                method: 'POST'
            }
            let url = '/api/v1/android/generic_handler';
            let resp = await egAPICall(url, null, null, opt_req_parameters);
            if (resp.status) {
                this.setState({
                    article_url: resp.result
                });
            }
        } else {
            // API call to get the client id.
            let opt_req_parameters = {
                data: {
                    'action': 'get_client_id_from_search_term',
                    'search_term': BASE_URL,
                    'API_KEY': '3562f9b746dad8804efd33eb77bfa7cf82eccf023ee8dda6f15d2677c9edcb5b'
                },
                method: 'GET'
            }
            let url = '/api/v1/local_service_operation';
            let resp = await egAPICall(url, null, null, opt_req_parameters);
            if (resp.status) {
                // API call to get the exam data.
                let url = `/static/json/l2_single_pages/${resp.result.data[0][2]}/${l2_id}.json`;
                let about_exam_resp = await egAPICall(url, null, null, {}, null, false, false);
                if (about_exam_resp) {
                    this.setState({ article_exam_page_data: about_exam_resp.page_data });
                }
            }
        }
    }

    async concatNewCurrentAffairPageData(page_no) {
        let opt_req_parameters = {
            data: {
                'action': 'get_all_current_affairs',
                'page': page_no
            },
            method: 'GET'
        }
        let url = '/api/v1/currentAffairs';
        let resp = await egAPICall(url, null, null, opt_req_parameters, null, false);
        if (resp.status) {
            this.setState({
                ca_list_data: this.state.ca_list_data.concat(resp.result.data.data)
            });
        }
    }

    async concatDailyNewsPageData(page_no, callback = null) {
        let opt_req_parameters = {
            data: {
                'action': 'get_all_current_news',
                'page': page_no
            },
            method: 'GET'
        }
        let url = '/api/v1/currentNews';
        let resp = await egAPICall(url, null, null, opt_req_parameters, null, false);
        if (resp.status) {
            if (callback) {
                callback(resp.result.data.data);
            } else {
                this.setState({
                    dn_data: this.state.dn_data.concat(resp.result.data.data)
                });
            }
        }
    }

    // Responsible for hiding or showing feature when admin disables or enables feature for wl-client
    async getAppFeatureStatus(l2_id, callback = null) {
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
            }, () => {
                if (this.state.app_features_data.currency !== undefined) {
                    // If currency key is present then set the currency otherwise it is Indian
                    this.setState({ currency: this.state.app_features_data.currency });
                } 
                if (callback !== null) { callback(); }
                // If video course ids are more than 1, then we will call the load function of Video Course component to get courses data else we will call 'updateVideoCourseDataInState'.
                if (this.state.app_features_data.video_course_ids.length > 1) {
                    this.ref_video_courses_screen.current.load(this.state.app_features_data.video_course_ids, (data) => {
                        this.setState({ video_courses_data: data });
                    });
                } else {
                    if (this.state.app_features_data.video_course_id !== null) {
                        this.updateVideoCourseDataInState();
                    }
                }
                if (this.state.app_features_data.ft_allow_e_library) {
                    // API call for e-library data
                    this.updateElibraryCourses();
                }
                if (this.state.app_features_data.ft_allow_live_classes) {
                    if (Object.keys(this.state.language_json).length === 0) {
                        // Calling language API here in case if it's not available and then called the function to update live class course data
                        this.updateLanguagesJSONData(() => {
                            this.updateLiveClassCourseDataInState();
                        });
                    } else {
                        this.updateLiveClassCourseDataInState();
                    }
                }
            });
            if (resp.result.data.ft_allow_l2_single === true) {
                // API call for Articles
                this.getArticlesData(this.state.l2_id);
            }
            if (resp.result.data.ft_show_news_and_current_affairs === true) {
                // API call for current affairs
                this.concatNewCurrentAffairPageData(1);
            }
        } else {
            alert(resp.msg);
        }
    }

    async getClassroomAssitanceScheduledTestsCount() {
        // Function to get the scheduled exams count.
        let now = new Date();
        let period = now.toLocaleDateString('en-IN', { month: '2-digit', year: 'numeric' });
        period = period.replace('/', ':');
        let opt_req_parameters = {
            data : JSON.stringify({
                'period': period
            }),
            method: 'POST'
        }
        // API call for scheduled exams(Classroom Assistance).
        let url = '/api/v1/classroomAssistance';
        let resp = await egAPICall(url, null, null, opt_req_parameters);
        if (resp.status) {
            // Filter the active exams.
            let active_classroom_assistance_schedule_data = resp.result.data.filter(data => new Date(data.sch_end) >= new Date());
            // Update the count.
            this.setState({ classroom_assistance_schedule_test_count: active_classroom_assistance_schedule_data.length });
        } else {
            // Show the error message.
            this.errorStateHandler(resp.msg)
        }
    }

    testAppToggleModal(test_url_iphone = null) {
        this.setState({ iframe_url_test_app: test_url_iphone });
    }

    toggleModal(l2_id = 907, l2_name = "Axis Bank CSO", preserve_modal_show_state = false) {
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
                    this.getAppFeatureStatus(this.state.l2_id, () => {
                        // Call the Classroom Assistance API if it's enabled.
                        if (this.state.app_features_data.active_classroom_assistant && this.state.user_data.email !== null ) {
                            this.getClassroomAssitanceScheduledTestsCount();
                        }
                        // Update the browser url with selected l2 id and name
                        const formatL2Name = (l2_name) => {
                            // Here we are formatting the L2 name to show in URL 
                            // Convert the input to lowercase
                            let formatted_l2_name = l2_name.toLowerCase();
                            // Replace special characters with hyphens
                            formatted_l2_name = formatted_l2_name.replace(/[^a-z0-9]+/g, '-');
                            // Trim hyphens from the beginning and end
                            formatted_l2_name = formatted_l2_name.replace(/^-+|-+$/g, '');
                            return formatted_l2_name;
                        }
                        const current_url = new URL(window.location.href);
                        // Update the browser URL
                        window.history.replaceState(null, '', `${current_url.origin}/tests/${l2_id}/${formatL2Name(this.state.l2_name)}${current_url.search}`);

                        // Open the page based on the query parameter present in mweb url
                        const idx_map = { 'test_id': 1, 'ebco_id': 2, 'vdco_id': 3, 'lcco_id': 4 };
                        for (const param of Object.keys(idx_map)) {
                            // Open the corresponding tab and return if any parameter from 'idx_map' dictionary is present in mweb url else execute the general flow
                            if (getParamValueOrPathNameFromMwebURL(param)) {
                                this.tabSwitch(idx_map[param]);
                                return;
                            }
                        }
                        /* 
                            1. The URLs for trending exams and the test sections in "Explore All Exams" are of similar nature. For trending exams, we need to open the L2 page of the exam, while for test sections, we need to open the test screen of that L2, that is handled above
                            2. If control reaches here then it means mweb_url does not contain any query parameter from 'idx_map' dictionary and it is the case of trending exams and hence query parameter is removed here as it is no longer needed
                        */
                        removeAllQueryParameterFromURL();
                        if (this.state.app_features_data.tests_available) {
                            // If tests available, switch the tab to 0th position, otherwise switch it to 2nd position
                            this.tabSwitch(0);
                        } else if (this.state.app_features_data.ft_allow_e_library > 0) {
                            this.tabSwitch(2)
                        } else if (this.state.app_features_data.video_course_ids.length > 0) {
                            this.tabSwitch(3);
                        } else if (this.state.app_features_data.ft_allow_live_classes) {
                            this.tabSwitch(4);
                        }
                    });

                    /*
                    Add the event listener to iframe when modal is being opened for the first time.
                    We validate whether the modal is being opened for the first time using "preserve_modal_show_state".
                    It was the created to solve the problem of updating an already opened L2 modal with newly choosen L2 course of interest.
                    */
                    if (!preserve_modal_show_state) {
                        const ev_sign = randString(); this.ref_test_page_iframe.current.setAttribute('ev_sign', ev_sign);
                        getIframeEventHandler(this.ref_l2_modal, this.ref_test_page_iframe, ev_sign, (e) => {
                            // Event based actions
                            if (e.data.if_action === 'page_loaded') {
                                this.setState({ show_shimmer_test_page_modal: false });
                                // As per user's email, tell AngularJS to hide the payment's section
                                if (this.state.user_data.email === 'androiddemosupport@testseries.com') {
                                    let msg_child = {
                                        'if_action': 'iphone_no_packages',
                                    }
                                    this.ref_test_page_iframe.current.contentWindow.postMessage(msg_child, '*');
                                }
                            } else if (e.data.if_action === 'test_start_link_clicked') {
                                this.setState({ iframe_url_test_app: e.data.if_data });
                            } else if (e.data.if_action === 'checkout_button_clicked') {
                                // Update the state "iframe_url_cart_page". This will also result in opening the cart page modal.
                                this.setState({ iframe_url_cart_page: BASE_URL + e.data.if_data + `&l2_id=${this.state.l2_id}` }, () => {
                                    this.ref_cart_page.current.cartPageToggleModal();
                                });
                            }
                        }, false);
                    }
                });
            }
        });
    }

    getCOISavedInCookie() {
        let eg_coi_selection_data = getCookie(this.eg_coi_cookie_name);
        if (eg_coi_selection_data !== null) {
            eg_coi_selection_data = JSON.parse(atob(eg_coi_selection_data));
            // Remove the cookie if found null value inside it.
            if (eg_coi_selection_data[0] === null || eg_coi_selection_data[1] === null) {
                eg_coi_selection_data = null;
                removeCookie(['eg_coi']);
            }
        }
        return eg_coi_selection_data;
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
                    ? ({
                        'current_affairs' : <CurrentAffairs translate={this.props.t} ca_list_data={this.state.ca_list_data} concatNewCurrentAffairPageData={(page_no) => this.concatNewCurrentAffairPageData(page_no)} hide_ca_mini_list={true} mweb_page={this.state.mweb_page} />,
                        'daily_news'      : <DailyNews translate={this.props.t} dn_data={this.state.dn_data} concatDailyNewsPageData={(page_no) => this.concatDailyNewsPageData(page_no)} hide_ca_mini_list={true} mweb_page={this.state.mweb_page} />,
                        'my_profile'      : <L2Sidebar translate={this.props.t} testAppToggleModal={(test_url_iphone = null) => this.testAppToggleModal(test_url_iphone)} app_language={this.props.i18n.language} user_data={this.state.user_data} app_data={this.state.app_data} app_features_data={this.state.app_features_data} mweb_page={this.state.mweb_page} updateUserDataState={(email, name, level, profile_image_url) => this.updateUserDataState(email, name, level, profile_image_url)}/>,
                        'homepage'        : <OpenHomepageModal resetMwebPageState={() => this.setState({ mweb_page: null })} user_data={this.state.user_data} app_data={this.state.app_data} toggleLoginModal={() => { this.toggleLoginModal() }} toggleL2Modal={(l2_id, l2_name, preserve_state = true) => { this.toggleModal(l2_id, l2_name, preserve_state) }} />,
                        'cart_page'       : <CartPage translate={this.props.t} ref={this.ref_cart_page} iframe_url_cart_page={this.state.iframe_url_cart_page} paymentSuccessCallback={() => { window.redirectToPassedURLOrOpenL2AsPerCOICookie(null, true) }} mweb_page={this.state.mweb_page} />,
                        'test_or_quiz_app': <TestQuizOrReportModal translate={this.props.t} iframe_url={this.state.iframe_url_test_app} hideTestAppModal={() => this.setState({ iframe_url_test_app: null })} mweb_page={this.state.mweb_page} />,
                        'add_more_exams': <AddMoreExamsScreen1 translate={this.props.t} app_language={this.props.i18n.language} ref={this.ref_add_more_exam_page1} toggleL2Modal={(l2_id, l2_name) => { this.toggleModal(l2_id, l2_name, false) }} user_data={this.state.user_data} mweb_page={this.state.mweb_page} resetMwebPageState={() => this.setState({ mweb_page: null })} />
                    }[this.state.mweb_page])
                    : !this.state.is_eg_coi_set
                        // User login check is crucial because the initially `coi` state is set to `false`, which causes the homepage component to load directly. However, since the user is not logged in, the login modal will open i.e login modal is the top modal. We only listen iframe events for the top modal to prevent side effects, that means the iframe events of the homepage are not being monitored, so loader will not hide when the user logs in, because the message is sent already but not received by the homepage component
                        // Also when the app is launched, hoempage might appear for sometime before login page gets loaded
                        ? this.state.show_add_more_exams
                            ? <AddMoreExamsScreen1 translate={this.props.t} app_language={this.props.i18n.language} ref={this.ref_add_more_exam_page1} toggleL2Modal={(l2_id, l2_name) => { this.toggleModal(l2_id, l2_name, false) }} user_data={this.state.user_data} />
                            : this.state.user_data.email !== null
                                ? <OpenHomepageModal 
                                    user_data={this.state.user_data} 
                                    app_data={this.state.app_data} 
                                    toggleLoginModal={() => { this.toggleLoginModal() }}
                                    toggleL2Modal={(l2_id, l2_name, preserve_state = true) => { this.toggleModal(l2_id, l2_name, preserve_state) }}
                                />
                                : null
                        : <div>
                            <Modal ref={this.ref_l2_modal} show={this.state.show_modal_l2_page} fullscreen={true}>
                                {this.state.show_shimmer_test_page_modal ? <TestShimmerLoader show_hide_banner={false} is_curved_header={true} is_bottom_nav={true} is_test_section={true} /> : null}
                                <Header translate={this.props.t} app_language={this.props.i18n.language} updateTestPageLangauge={(lang_id) => this.updateTestPageLangauge(lang_id)} l2_name={this.state.l2_name} l2_id={this.state.l2_id} toggleL2Modal={(l2_id, l2_name, preserve_state = true) => { this.toggleModal(l2_id, l2_name, preserve_state) }} toggleLoginModal={() => { this.toggleLoginModal() }} user_data={this.state.user_data} testAppToggleModal={(test_url_iphone = null) => this.testAppToggleModal(test_url_iphone)} classroom_assistance_schedule_test_count={this.state.classroom_assistance_schedule_test_count} app_features_data={this.state.app_features_data} app_data={this.state.app_data} is_live_class_enabled={this.state.is_live_class_enabled} updateUserDataState={(email, name, level, profile_image_url) => this.updateUserDataState(email, name, level, profile_image_url)}/>
                                <Modal.Body style={custom_modal_styles.modal_body}>
                                    <div ref={this.ref_bottom_navigation_tabs[0]} className="container" style={{ display: 'none' }}>
                                        {/* Display offer banners only in live apps, as clients may include banners promoting other platforms, which can lead to Apple rejecting the app */}
                                        {!isAppOpenedByAppleUserLooseCheck() && this.state.offer_banner_data.length ? <OfferBanner translate={this.props.t} offer_banner_data={this.state.offer_banner_data} paymentSuccessCallback={() => { this.toggleModal(...this.getCOISavedInCookie(), true) }} /> : null }
                                        <Stats translate={this.props.t} app_features_data={this.state.app_features_data} l2_details_ds={this.state.l2_details_ds} currency={this.state.currency} />
                                        {/* Show Upcoming Live class cards */}
                                        {this.state.app_features_data.ft_allow_live_classes && this.state.upcoming_live_class_card_data !== null ? <UpcomingLiveClassCard translate={this.props.t} tabSwitchL2Page={(idx_tab) => { this.tabSwitch(idx_tab) }} app_language={this.props.i18n.language} paymentSuccessCallback={() => { this.toggleModal(...this.getCOISavedInCookie(), true) }} upcoming_live_class_card_data ={this.state.upcoming_live_class_card_data} language_json={this.state.language_json} live_class_course_cards_data={this.state.live_class_course_cards_data} currency={this.state.currency} username={this.state.user_data.name} /> : null }
                                        {/* Show Live Course Cards */}
                                        {this.state.app_features_data.ft_allow_live_classes && this.state.live_class_course_cards_data !== null ? <LiveClassCourseCardsDashboard translate={this.props.t} app_language={this.props.i18n.language} paymentSuccessCallback={() => { this.toggleModal(...this.getCOISavedInCookie(), true) }} language_json={this.state.language_json} live_class_course_cards_data={this.state.live_class_course_cards_data} currency={this.state.currency} username={this.state.user_data.name} /> : null}
                                        {/* Show Video Course Cards */}
                                        {this.state.app_features_data.video_course_ids && this.state.app_features_data.video_course_ids.length > 0 ? <VideoCourseCards translate={this.props.t} app_language={this.props.i18n.language} paymentSuccessCallback={() => { this.toggleModal(...this.getCOISavedInCookie(), true) }} video_courses_data={this.state.video_courses_data} updateVideoCourseDataInState={this.updateVideoCourseDataInState} video_course_api_response={this.state.video_course_api_response} /> : null}
                                        {/* Show E-Library Course Cards */}
                                        {this.state.app_features_data.ft_allow_e_library ?<ELibraryCourseCards translate={this.props.t} app_language={this.props.i18n.language} paymentSuccessCallback={() => { this.toggleModal(...this.getCOISavedInCookie(), true) }} elibrary_courses_data={this.state.elibrary_courses_data} elibrary_course_api_response={this.state.elibrary_course_api_response} updateELibraryCourseDataInState={this.updateELibraryCourseDataInState} /> : null}
                                        <ProgressList translate={this.props.t} l3_insight={this.state.l3_insight} tabSwitch={(idx_tab, l3_id) => { this.tabSwitch(idx_tab, l3_id) }} />
                                        {this.state.app_features_data.ft_show_news_and_current_affairs === true ? <DailyNewsAndCurrentAffairs translate={this.props.t} app_language={this.props.i18n.language} concatDailyNewsPageData={(page_no, callback) => { this.concatDailyNewsPageData(page_no, callback) }} ca_list_data={this.state.ca_list_data} concatNewCurrentAffairPageData={(page_no) => { this.concatNewCurrentAffairPageData(page_no) }} /> : null}
                                        <Quizzes translate={this.props.t} refreshQuizzesData={() => { this.updateQuizzesCard(this.state.l2_id) }} quiz_insight={this.state.quiz_insight} language_json={this.state.language_json} lang_data={this.state.lang_data} />
                                        {this.state.ca_list_data.length ? <CurrentAffairs translate={this.props.t} ca_list_data={this.state.ca_list_data} concatNewCurrentAffairPageData={(page_no) => { this.concatNewCurrentAffairPageData(page_no) }} /> : null}
                                        {this.state.app_features_data.ft_allow_l2_single && (this.state.article_exam_page_data.length !== 0 || this.state.article_url !== null) ? <Articles translate={this.props.t} article_url={this.state.article_url} l2_name={this.state.l2_name} article_data={this.state.article_exam_page_data} /> : null}
                                    </div>
                                    <div ref={this.ref_bottom_navigation_tabs[1]} style={{ display: 'none', height: '100%' }}>
                                        <iframe ref={this.ref_test_page_iframe} src={this.state.iframe_url_test_tab} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} ></iframe>
                                    </div>
                                    <div ref={this.ref_bottom_navigation_tabs[2]} style={{ display: 'none', height: '100%' }}>
                                        {/*  
                                            1. - "ref={(ref) => this.parentRef = ref}"" Pass reference to Parent Component
                                            2. - refrence = https://stackoverflow.com/questions/37647061/how-do-i-access-refs-of-a-child-component-in-the-parent-component#answer-46467721
                                        */}
                                        {this.state.app_features_data.ft_allow_e_library && this.state.elibrary_courses_data.length > 1
                                            ? <ELibraryCoursesScreen translate={this.props.t} app_language={this.props.i18n.language} paymentSuccessCallback={() => { this.toggleModal(...this.getCOISavedInCookie(), true) }} elibrary_courses_data={this.state.elibrary_courses_data} updateELibraryCourseDataInState={this.updateELibraryCourseDataInState} elibrary_course_api_response={this.state.elibrary_course_api_response} />
                                            : this.state.elibrary_course_api_response !== null
                                                ? this.state.elibrary_course_api_response.folder_details !== undefined
                                                    ? <ParentFolderScreen translate={this.props.t} app_language={this.props.i18n.language} paymentSuccessCallback={() => { this.toggleModal(...this.getCOISavedInCookie(), true) }} course_api_response={this.state.elibrary_course_api_response} is_video_course={false} />
                                                    : <ELibraryListScreenBase translate={this.props.t} ref={(ref) => this.elibrary_ref = ref} paymentSuccessCallback={() => { this.toggleModal(...this.getCOISavedInCookie(), true) }} elibrary_course_api_response={this.state.elibrary_course_api_response.ebook_course_details} folder_id={null} allow_e_books_download={this.state.elibrary_course_api_response.allow_e_books_download} />
                                                : null
                                        }
                                    </div>
                                    <div ref={this.ref_bottom_navigation_tabs[3]} style={{ display: 'none', height: '100%' }}>
                                        {
                                            this.state.app_features_data.video_course_ids && this.state.app_features_data.video_course_ids.length > 1
                                                ? <VideoCoursesScreen translate={this.props.t} app_language={this.props.i18n.language} paymentSuccessCallback={() => { this.toggleModal(...this.getCOISavedInCookie(), true) }} ref={this.ref_video_courses_screen} video_courses_data={this.state.video_courses_data} updateVideoCourseDataInState={this.updateVideoCourseDataInState} video_course_api_response={this.state.video_course_api_response} />
                                                : (this.state.video_course_api_response !== null
                                                    ? (this.state.video_course_api_response.folder_details !== undefined
                                                        ? <ParentFolderScreen translate={this.props.t} app_language={this.props.i18n.language} paymentSuccessCallback={() => { this.toggleModal(...this.getCOISavedInCookie(), true) }} course_api_response={this.state.video_course_api_response} is_video_course={true} />
                                                        : <VideosListScreenBase translate={this.props.t} app_language={this.props.i18n.language} ref={(ref) => this.video_ref = ref} paymentSuccessCallback={() => { this.toggleModal(...this.getCOISavedInCookie(), true) }} video_course_api_response={this.state.video_course_api_response} folder_id={null} />
                                                    )
                                                    : null
                                                )
                                        }
                                    </div>
                                    {/* Height 100% is necessary here to show the images of courses not available in center on live class screen */}
                                    <div ref={this.ref_bottom_navigation_tabs[4]} style={{ display: 'none', height: '100%' }}>
                                        {this.state.app_features_data.ft_allow_live_classes && this.state.live_class_course_cards_data !== null
                                            ? <LiveClassCoursesScreen translate={this.props.t} app_language={this.props.i18n.language} paymentSuccessCallback={() => { this.toggleModal(...this.getCOISavedInCookie(), true) }} ref={this.ref_live_class_courses_screen} language_json={this.state.language_json} currency={this.state.currency} username={this.state.user_data.name} live_class_course_cards_data={this.state.live_class_course_cards_data} refreshCoursesScreen={this.updateLiveClassCourseDataInState} />
                                            : null
                                        }
                                    </div>
                                </Modal.Body>
                                <BottomNavigation translate={this.props.t} tabSwitchL2Page={(idx_tab) => { this.tabSwitch(idx_tab) }} ref={this.ref_bottom_navigation} app_features_data={this.state.app_features_data} />
                            </Modal>
                            {this.state.iframe_url_cart_page ? <CartPage translate={this.props.t} ref={this.ref_cart_page} iframe_url_cart_page={this.state.iframe_url_cart_page} paymentSuccessCallback={() => { this.toggleModal(...this.getCOISavedInCookie(), true) }} /> : null}
                        </div>
                }
                {this.state.iframe_url_test_app !== null
                    ? <TestQuizOrReportModal translate={this.props.t} iframe_url={this.state.iframe_url_test_app} hideTestAppModal={() => this.setState({ iframe_url_test_app: null })} />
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