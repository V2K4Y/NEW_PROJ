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
import AddMoreExamsScreen1 from '../add_more_exams1/AddMoreExamsScreen1'
import { egAPICall, BASE_URL, randString, getIframeEventHandler, getInternalBroadcastChannel, custom_modal_styles, setCookie, getCookie, removeCookie, joinZoomMeeting, getAPNDeviceTokenAndKeyID, isAppUpdatedToLatestVersion } from '../Constant';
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

export default class L2Page extends Component {
    constructor(props) {
        super(props)

        this.state = {
            is_eg_coi_set: false,
            l3_insight: [],
            quiz_insight: {
                quizzes: []
            },
            language_json: {},
            hide_test_report_page_header: true,
            hide_cart_page_header: false,
            hide_login_page_header: true,
            offer_banner_data: [],
            article_url: null,
            ca_list_data: [],
            dn_data: [],
            app_features_data: {},
            lang_data: {},
            video_course_api_response: null,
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
            // Iframe URLs
            iframe_url_test_tab: null,
            iframe_url_test_app: null,
            iframe_url_cart_page: null,
            // "show" states of modals
            show_modal_l2_page: false,
            show_modal_test_app: false,
            show_modal_login: false,
            // Loader visibility state of each modal
            show_loader_l2_page_modal: false,
            show_loader_test_app_modal: false,
            show_loader_login: false,
            show_live_class_loader: false
        }
        this.l3_insight_l2_id = null;
        this.last_active_tab = 0;
        this.eg_coi_cookie_name = "eg_coi";
        this.is_notification_request_granted = false;
        this.user_data = {
            email: null,
            name: null,
            level: null
        };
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
        this.ref_add_more_exam_page1 = createRef();
        this.ref_cart_page = createRef();
        this.ref_video_courses_screen = createRef();
        this.ref_live_class_courses_screen = createRef();
        this.ref_elibrary_courses_screen = createRef();
        // Refs of iframes in modals in order to update their URLs and attach event listeners
        this.ref_test_page_iframe = createRef();
        this.ref_test_app_iframe = createRef();
        this.ref_login_iframe = createRef();
        // Refs of modals to detect if they are on top so that events coming from iframes can be rejected conditionally
        this.ref_l2_modal = createRef();
        this.ref_test_app_modal = createRef();
        this.ref_login_modal = createRef();
    }

    updateTestTabIframeUrl(l3_id = null, tabSwitchPostReady) {
        let url = `${BASE_URL}/tests/${this.state.l2_id}/id`;
        let q_args = { 'pextn': 1 };
        if (l3_id !== null) {
            q_args['l3_id'] = l3_id;
        };
        url += `?${$.param(q_args)}`;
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

    updateVideoCourseDataInState = (callback, ignore_cache = true) => {
        /*
        1. We have called the argument "callback" instead of "tabSwitchPostReady" unlike some other functions like "updateTestTabIframeUrl" or "apiCallForQuizAndTests",
           because other components also pass callback to this function, and is not exclusively being used just for tab switching cases.

        2. The default value of "ignore_cache" is kept as "true" because in all cases except tab swithcing, the idea would be to get the updated data.
        */
        if (!ignore_cache) {
            if (this.state.app_features_data.video_course_ids && this.state.video_course_api_response && this.state.video_course_api_response.video_course_details && this.state.app_features_data.video_course_ids[0] === this.state.video_course_api_response.video_course_details[0]) {
                callback();
                return;
            }
        }

        let url = `/api/v3/cart/exam_package/0?vdco_id=${this.state.app_features_data.video_course_ids[0]}`;
        egAPICall(url, (eg_this, resp) => {
            if (resp.status) {
                eg_this.setState({
                    video_course_api_response: resp.result.data
                }, () => {
                    if (callback !== null) { callback(); }
                });
            }
        }, this);
    }

    async updateElibraryCourses(tabSwitchPostReady) {
        // To avoid api call if state is already updated
        if (this.state.elibrary_courses_data.length > 0) {
            tabSwitchPostReady();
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
        let resp = await egAPICall(url, null, null, opt_req_parameters);
        if (resp.status) {
            this.setState({
                elibrary_courses_data: resp.result.data
            }, () => {
                if (this.state.elibrary_courses_data.length > 1) {
                    // If more than one course, then will open the Course Screen and hide the loader
                    tabSwitchPostReady();
                } else {
                    // If only one course is available then will open the List Screen directly
                    this.updateELibraryCourseDataInState(tabSwitchPostReady);
                }
            });
        } else {
            this.errorStateHandler(resp.msg);
            tabSwitchPostReady();
        }
    }

    updateELibraryCourseDataInState = (callback) => {
        // API call for e-library course details
        let url = `/api/v2/cart/exam_package/0?ebco_id=${this.state.elibrary_courses_data[0][0]}`;
        egAPICall(url, (eg_this, resp) => {
            if (resp.status) {
                eg_this.setState({
                    elibrary_course_api_response: resp.result.data
                });
            } else {
                eg_this.errorStateHandler(resp.msg);
            }
            if (callback !== null) { callback(); }
        }, this);
    }

    errorStateHandler = (error_msg = null, return_error_msg = false) => {
        // It will either set/reset the error message state or return the error message based on the arguments it received.
        if (return_error_msg) { return this.state.show_api_call_error_msg; }
        this.setState({ show_api_call_error_msg: error_msg });
    }

    async updateLanguagesJSONData() {
        // API call for language JSON
        let language_json = await egAPICall('/static/json/languages_map.json', null, null);
        this.setState({ language_json: language_json });
    }

    async tabSwitch(idx_tab, l3_id = null) {
        // Define a common callback function that should be called after tab switching is over.
        const tabSwitchPostReady = () => {
            this.setState({ show_loader_l2_page_modal: false });
        };
        // Start the loader
        this.setState({ show_loader_l2_page_modal: true });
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
        } else if (idx_tab === 2) {
            // Calling E-Library courses API
            await this.updateElibraryCourses(tabSwitchPostReady);
        } else if (idx_tab === 3) {
            if (this.state.app_features_data.video_course_ids.length === 1) {
                // Show loader
                this.updateVideoCourseDataInState(tabSwitchPostReady, false);
            } else {
                // Open course screen if video course ids are more than 1
                this.ref_video_courses_screen.current.load(this.state.l2_id, this.state.app_features_data.video_course_ids, tabSwitchPostReady);
            }
        } else if (idx_tab === 4) {
            if (Object.keys(this.state.language_json).length === 0) {
                // Calling language API here in case if it's not available
                await this.updateLanguagesJSONData();
            }
            // Open Live Class courses screen
            this.ref_live_class_courses_screen.current.load(this.state.l2_id, tabSwitchPostReady);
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

    toggleLoginModal(called_due_to_autologout_with_event_data = false) {
        this.setState({
            show_modal_login: !this.state.show_modal_login,
        }, () => {
            if (this.state.show_modal_login) {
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
                        // When "toggleLoginModal" is called for cases when "called_due_to_autologout_with_event_data" is not false, it implies that the user was not on L2 page modal.
                        // But we needed the functionality of handling login defined in this L2Page component, and therefore such cases need to be handled differently when called from other components.
                        if (called_due_to_autologout_with_event_data !== false) {
                            const bd_comm_channel = getInternalBroadcastChannel();
                            bd_comm_channel.postMessage({
                                'if_action': 'l2_page_handle_user_logged_in_after_autologout',
                                'if_data': called_due_to_autologout_with_event_data
                            });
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
                    } else if (e.data.if_action === 'get_ios_app_build_version_and_google_config_client_id') {
                        if (isAppUpdatedToLatestVersion(5.4)) {
                            window.getGoogleClientId = (google_client_id) => {
                                // Send event to Angular JS to check app version and google client id and then update UI accordingly.
                                // As Apple Login released in version 4.4 and control here implies that app is updated to 5.4 so we set the 'is_app_updated' value to true here.
                                let msg_child = {
                                    'if_action': 'ios_app_build_version_and_google_config_client_id',
                                    'if_data': {
                                        is_app_updated: true,
                                        eg_google_client_id: google_client_id.replace('.apps.googleusercontent.com', '')
                                    }
                                }
                                this.ref_login_iframe.current.contentWindow.postMessage(msg_child, '*');
                            }
    
                            // Message sent to Swift to get google client id from info file.
                            let msg_wv = {
                                'wv_action': 'get_google_client_id'
                            }
                            window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                        } else {
                            // Send event to Angular JS to check app version and update UI accordingly.
                            let msg_child = {
                                'if_action': 'ios_app_build_version_and_google_config_client_id',
                                'if_data': {
                                    is_app_updated: isAppUpdatedToLatestVersion(4.4),
                                    eg_google_client_id: null
                                }
                            }
                            this.ref_login_iframe.current.contentWindow.postMessage(msg_child, '*');
                        }
                    } else if (e.data.if_action === 'login_failed') {
                        // Display error dialog in case of server side validation failed for Apple and Google Login.
                        this.errorStateHandler(e.data.if_data);
                    }
                }, false);
            }
        });
    }

    verifyLoginAndOpenNext() {
        const nonLoggedInCallback = () => {
            // This Function will be called when user not logged in.
            this.user_data.email = null;
            this.user_data.name = null;
            this.user_data.level = null;
            this.toggleLoginModal();
        }

        // Condition to check whether the app is opened for the first time or not.
        if (getCookie('eg_fto') !== "1") {
            // Control here implies that the app is being opened for the first time. Hence we navigate to login page directly.
            nonLoggedInCallback();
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
            egAPICall(url, null).always((_, __, xhr) => {
                // If xhr.getResponseHeader is undefined then will return the control from here.
                if (xhr.getResponseHeader === undefined) {
                    return;
                }
                let logged_in = !xhr.getResponseHeader("content-type").includes("text/html");
                // If user is not logged, then open the login modal
                if (logged_in === false) {
                    nonLoggedInCallback();
                } else {
                    // Save user's email, name and level, if login is successfull, as we will be using it later
                    this.user_data.email = xhr.responseJSON.result.data.email;
                    this.user_data.name = xhr.responseJSON.result.data.name;
                    this.user_data.level = xhr.responseJSON.result.user.level;
                    // If notiifcation request granted, then we will call the function to store device token
                    if (this.is_notification_request_granted) {
                        getAPNDeviceTokenAndKeyID()
                        // Global function to join zoom meeting from notification
                        window.joinLiveClassFromNotification = (zoom_meeting_id, zoom_meeting_password, live_class_schedule_id) => {
                            this.setState({ show_live_class_loader: true });
                            joinZoomMeeting(zoom_meeting_id, zoom_meeting_password, live_class_schedule_id, this.user_data.name, () => {
                                this.setState({ show_live_class_loader: false });
                            }, (error_msg) => {
                                this.errorStateHandler(error_msg);
                            });
                        }
                    }
                    // Check if data of previous active L2 exists. Otherwise send the user to exam selection page
                    let eg_coi_selection_data = this.getCOISavedInCookie();
                    if (eg_coi_selection_data !== null) {
                        // Update state
                        this.setState({ is_eg_coi_set: true });
                        // Show the modal
                        this.toggleModal(eg_coi_selection_data[0], eg_coi_selection_data[1]);
                    } else {
                        // Send user to COI page
                        this.setState({ is_eg_coi_set: false }, () => {
                            this.ref_add_more_exam_page1.current.toggleModal();
                        });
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
                let about_exam_resp = await egAPICall(url, null);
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
        let resp = await egAPICall(url, null, null, opt_req_parameters);
        if (resp.status) {
            this.setState({
                ca_list_data: this.state.ca_list_data.concat(resp.result.data.data)
            });
        }
    }

    async concatDailyNewsPageData(page_no) {
        let opt_req_parameters = {
            data: {
                'action': 'get_all_current_news',
                'page': page_no
            },
            method: 'GET'
        }
        let url = '/api/v1/currentNews';
        let resp = await egAPICall(url, null, null, opt_req_parameters);
        if (resp.status) {
            this.setState({
                dn_data: this.state.dn_data.concat(resp.result.data.data)
            });
        }
    }

    // Responsible for hiding or showing feature when admin disables or enables feature for wl-client
    async getAppFeatureStatus(l2_id, callback = null) {
        let opt_req_parameters = {
            data: {
                'l2_id': l2_id
            }
        }
        let url = '/api/v1/android/app_feature_status';
        let resp = await egAPICall(url, null, null, opt_req_parameters);
        if (resp.status) {
            this.setState({ 
                app_features_data: resp.result.data
            }, () => {
                if (this.state.app_features_data.currency !== undefined) {
                    // If currency key is present then set the currency otherwise it is Indian
                    this.setState({ currency: this.state.app_features_data.currency });
                } 
                if (callback !== null) { callback(); }
            });
            if (resp.result.data.ft_allow_l2_single === true) {
                // API call for Articles
                this.getArticlesData(this.state.l2_id);
            }
            if (resp.result.data.ft_show_news_and_current_affairs === true) {
                // API call for current affairs
                this.concatNewCurrentAffairPageData(1);

                // API call for Daily News
                this.concatDailyNewsPageData(1);
            }
        } else {
            alert(resp.msg);
        }
    }

    async getClassroomAssitanceScheduledTestsCount() {
        // Function to get the scheduled exams count.
        let period = new Date().toLocaleTimeString('en-IN', { month: '2-digit', year: 'numeric' });
        period = (period.split(', ')[0]).replace('/', ':');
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
        this.setState({ show_modal_test_app: !this.state.show_modal_test_app }, () => {
            if (this.state.show_modal_test_app) {
                // Show loader as the modal is opened
                this.setState({ show_loader_test_app_modal: true });
                // Set the test url if not null (Classroom Assistance case.)
                if (test_url_iphone !== null) {
                    this.setState({ iframe_url_test_app: test_url_iphone })
                }
                // Add the event listener to iframe
                const ev_sign = randString(); this.ref_test_app_iframe.current.setAttribute('ev_sign', ev_sign);
                getIframeEventHandler(this.ref_test_app_modal, this.ref_test_app_iframe, ev_sign, (e) => {
                    // Event based actions
                    if (e.data.if_action === 'test_start_link_page_loaded') {
                        // There is a reason why we are calling it "test_start_link_page_loaded" instead of "test_application_loaded".
                        // Its because clicking on start test link, a user can land on multiple pages depending on the sites configuration.
                        this.setState({ show_loader_test_app_modal: false });
                    } else if (e.data.if_action === 'test_submitted_proceed_to_report') {
                        this.setState({ show_loader_test_app_modal: true });
                    } else if (e.data.if_action === 'test_report_page_loaded') {
                        this.setState({
                            show_loader_test_app_modal: false,
                            hide_test_report_page_header: false
                        });
                    } else if (e.data.if_action === 'test_exit') {
                        this.testAppToggleModal();
                    } else if (e.data.if_action === 'contact_administrator') {
                        // Send message to Swift to open the mail app
                        let msg_wv = {
                            'wv_action': 'open_branding_offer_url',
                            'wv_data': `mailto:${e.data.if_data}`
                        }
                        window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                        this.testAppToggleModal();
                    }
                });
            } else {
                /*
                Its important to set the associated state values of the modal back to original when modal is closed. Otherwise next time when modal will open, old state values can create issues.
                Currently if you remove below line, immediate side-effect will come for cases when test is getting re-attempted, then header of report page will start to show inside test application.
                */
                this.setState({
                    hide_test_report_page_header: true
                });
            }
        });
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
                    this.setState({ iframe_url_test_tab: null, video_course_api_response: null, elibrary_courses_data: [], article_exam_page_data: [], article_url: null })
                    
                    // API call of knowing App feature status which will update the features(articles, current affairs, daily news, video courses) UI(show and hide) according to availablity.
                    this.setState({ show_loader_l2_page_modal: true });
                    this.getAppFeatureStatus(this.state.l2_id, () => {
                        // Call the Classroom Assistance API if it's enabled.
                        if (this.state.app_features_data.active_classroom_assistant) {
                            this.getClassroomAssitanceScheduledTestsCount();
                        }
                        // Hide the L2 page loader.
                        this.setState({ show_loader_l2_page_modal: false });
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
                                this.setState({ show_loader_l2_page_modal: false });
                                // As per user's email, tell AngularJS to hide the payment's section
                                if (this.user_data.email === 'androiddemosupport@testseries.com') {
                                    let msg_child = {
                                        'if_action': 'iphone_no_packages',
                                    }
                                    this.ref_test_page_iframe.current.contentWindow.postMessage(msg_child, '*');
                                }
                            } else if (e.data.if_action === 'test_start_link_clicked') {
                                this.testAppToggleModal();
                                this.setState({
                                    iframe_url_test_app: e.data.if_data,
                                });
                            } else if (e.data.if_action === 'checkout_button_clicked') {
                                // Update the state "iframe_url_cart_page". This will also result in opening the cart page modal.
                                this.setState({ iframe_url_cart_page: BASE_URL + e.data.if_data }, () => {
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
            // If live class feature is enabled for the app and app is updated then only we will request for notification preference.
            if (resp.status && resp.result.data.ft_allow_live_classes && isAppUpdatedToLatestVersion(5.8)) {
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
                // The function is also passed into the error_callback to ensure its execution even if this API call failed. Since this API call is only to configure app for push notifications when live class is enabled, it's important for the app to continue functioning despite any failures in this specific API call.
                eg_this.verifyLoginAndOpenNext();
            }
        }, this, {}, (eg_this) => eg_this.verifyLoginAndOpenNext());

        // Instead of adding broadcast channel in "constructor" we have choosen to add it here, because if its added in constructor then it was getting called 2 times.
        // Currently this channel, is being used exclusively to communicate logout cases.
        const bd_case_channel = getInternalBroadcastChannel();
        bd_case_channel.onmessage = e => {
            if (e.data.if_action === 'l2_page_handle_user_logged_out') {
                this.toggleLoginModal(e.data.if_data);
            }
        }

        // Send event to Swift to get app logo and name.
        let msg_wv = {
            'wv_action': 'get_app_logo_and_name'
        }
        window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
        // Global function to be called from Swift for app logo and name.
        window.appLogoAndName = (app_logo, app_name) => {
            this.setState({
                app_data: {
                    app_logo: app_logo,
                    app_name: atob(app_name)
                }
            });
        }
    }

    render() {
        return (
            <div className="container-fluid">
                {!this.state.is_eg_coi_set
                    ? <AddMoreExamsScreen1 ref={this.ref_add_more_exam_page1} toggleL2Modal={(l2_id, l2_name) => { this.toggleModal(l2_id, l2_name, false) }} />
                    : <div>
                        <Modal ref={this.ref_l2_modal} show={this.state.show_modal_l2_page} fullscreen={true}>
                            {this.state.show_loader_l2_page_modal ? <Loader /> : null}
                            <Header l2_name={this.state.l2_name} l2_id={this.state.l2_id} toggleL2Modal={(l2_id, l2_name, preserve_state = true) => { this.toggleModal(l2_id, l2_name, preserve_state) }} toggleLoginModal={() => { this.toggleLoginModal() }} user_level={this.user_data.level} testAppToggleModal={(test_url_iphone = null) => this.testAppToggleModal(test_url_iphone)} classroom_assistance_schedule_test_count={this.state.classroom_assistance_schedule_test_count}  app_features_data={this.state.app_features_data} app_data={this.state.app_data} />
                            <Modal.Body style={custom_modal_styles.modal_body}>
                                <div ref={this.ref_bottom_navigation_tabs[0]} className={styles.l2_padding} style={{ display: 'none' }}>
                                    <OfferBanner offer_banner_data={this.state.offer_banner_data} paymentSuccessCallback={() => { this.toggleModal(...this.getCOISavedInCookie(), true) }} />
                                    {this.state.app_features_data.ft_show_news_and_current_affairs === true ? <DailyNewsAndCurrentAffairs dn_data={this.state.dn_data} concatDailyNewsPageData={(page_no) => { this.concatDailyNewsPageData(page_no) }} ca_list_data={this.state.ca_list_data} concatNewCurrentAffairPageData={(page_no) => { this.concatNewCurrentAffairPageData(page_no) }} /> : null}
                                    <ProgressList l3_insight={this.state.l3_insight} tabSwitch={(idx_tab, l3_id) => { this.tabSwitch(idx_tab, l3_id) }} />
                                    <Quizzes refreshQuizzesData={() => { this.updateQuizzesCard(this.state.l2_id) }} quiz_insight={this.state.quiz_insight} language_json={this.state.language_json} lang_data={this.state.lang_data} />
                                    {this.state.ca_list_data.length ? <CurrentAffairs ca_list_data={this.state.ca_list_data} concatNewCurrentAffairPageData={(page_no) => { this.concatNewCurrentAffairPageData(page_no) }} /> : null}
                                    {this.state.app_features_data.ft_allow_l2_single && (this.state.article_exam_page_data.length !== 0 || this.state.article_url !== null) ? <Articles article_url={this.state.article_url} l2_name={this.state.l2_name} article_data={this.state.article_exam_page_data} /> : null}
                                </div>
                                <div ref={this.ref_bottom_navigation_tabs[1]} style={{ display: 'none', height: '100%' }}>
                                    <iframe ref={this.ref_test_page_iframe} src={this.state.iframe_url_test_tab} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} ></iframe>
                                </div>
                                <div ref={this.ref_bottom_navigation_tabs[2]} style={{ display: 'none' }}>
                                    {this.state.app_features_data.ft_allow_e_library && this.state.elibrary_courses_data.length > 1
                                     ? <ELibraryCoursesScreen elibrary_courses_data={this.state.elibrary_courses_data} refreshParentResponseState={this.updateELibraryCourseDataInState} />
                                     : this.state.elibrary_course_api_response !== null
                                        ? this.state.elibrary_course_api_response.folder_details !== undefined
                                            ? <ParentFolderScreen course_api_response={this.state.elibrary_course_api_response} refreshParentResponseState={this.updateELibraryCourseDataInState} is_video_course={false} />
                                            : <ELibraryListScreenBase elibrary_course_api_response={this.state.elibrary_course_api_response.ebook_course_details} refreshParentResponseState={this.updateELibraryCourseDataInState} folder_id={null}/>
                                        : null
                                    }
                                </div>
                                <div ref={this.ref_bottom_navigation_tabs[3]} style={{ display: 'none' }}>
                                    {
                                        this.state.app_features_data.video_course_ids && this.state.app_features_data.video_course_ids.length > 1
                                        ? <VideoCoursesScreen ref={this.ref_video_courses_screen} />
                                        : ( this.state.video_course_api_response !== null
                                            ? ( this.state.video_course_api_response.folder_details !== undefined
                                                ? <ParentFolderScreen course_api_response={this.state.video_course_api_response} refreshParentResponseState={this.updateVideoCourseDataInState} is_video_course={true} />
                                                : <VideosListScreenBase refreshParentResponseState={this.updateVideoCourseDataInState} video_course_api_response={this.state.video_course_api_response} folder_id={null} />
                                            )
                                            : null
                                        )
                                    }
                                </div>
                                <div ref={this.ref_bottom_navigation_tabs[4]} style={{ display: 'none' }}>
                                    {this.state.app_features_data.ft_allow_live_classes
                                        ? <LiveClassCoursesScreen ref={this.ref_live_class_courses_screen} language_json={this.state.language_json} currency={this.state.currency} username={this.user_data.name} />
                                        : null
                                    }
                                </div>
                            </Modal.Body>
                            <BottomNavigation tabSwitchL2Page={(idx_tab) => { this.tabSwitch(idx_tab) }} ref={this.ref_bottom_navigation} app_features_data={this.state.app_features_data} />
                        </Modal>
                        <Modal ref={this.ref_test_app_modal} show={this.state.show_modal_test_app} fullscreen={true}>
                            {this.state.show_loader_test_app_modal ? <Loader /> : null}
                            <Modal.Header className={styles.report_page_header} style={{ display: this.state.hide_test_report_page_header ? 'none' : 'block' }}><MdArrowBackIosNew className={styles.back_arrow} onClick={() => this.testAppToggleModal()}></MdArrowBackIosNew> My Performance </Modal.Header>
                            <Modal.Body style={{ padding: "0", height: "100%" }}>
                                <iframe ref={this.ref_test_app_iframe} src={this.state.iframe_url_test_app} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} ></iframe>
                            </Modal.Body>
                        </Modal>
                        {this.state.iframe_url_cart_page ? <CartPage ref={this.ref_cart_page} iframe_url_cart_page={this.state.iframe_url_cart_page} paymentSuccessCallback={() => { this.toggleModal(...this.getCOISavedInCookie(), true) }} /> : null}
                    </div>
                }
                <Modal ref={this.ref_login_modal} show={this.state.show_modal_login} fullscreen={true}>
                    {this.state.show_loader_login ? <Loader /> : null}
                    {!this.state.hide_login_page_header ? <Modal.Header><MdArrowBackIosNew className={styles.back_arrow} onClick={() => this.loginModalBackButtonClicked()}></MdArrowBackIosNew></Modal.Header> : ""}
                    <Modal.Body style={{ padding: "0", height: "100%" }}>
                        <iframe ref={this.ref_login_iframe} src={`${BASE_URL}/login`} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} ></iframe>
                    </Modal.Body>
                </Modal>
                {this.state.show_api_call_error_msg !== null
                    ? <ErrorHandling errorStateHandler={this.errorStateHandler} />
                    : null
                }
                {this.state.show_live_class_loader
                    ? <Loader />
                    : null
                }
            </div>
        )
    }
}