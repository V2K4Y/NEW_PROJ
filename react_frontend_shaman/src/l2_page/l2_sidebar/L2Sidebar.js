import { Component, createRef } from 'react';
import './L2Sidebar.css';
import { BsInfoLg } from 'react-icons/bs';
import { MdMessage, MdEmail } from "react-icons/md";
import { FaPhoneAlt } from 'react-icons/fa';
import { egAPICall, BASE_URL, randString, getIframeEventHandler, isAppUpdatedToLatestVersion, getCourseOrExamKeyword, isIosMwebOpened, joinZoomMeeting, isPWAApp, isAppOpenedByAppleUserLooseCheck, getCookie, removeAllQueryParameterFromURL, getParamValueOrPathNameFromMwebURL, handleShareApp, handleSidebarUrls, logoutUser, sendMessageToOpenOfflineView, isAppleUserLoggedInAsGuest } from '../../Constant';
import { Modal, ListGroup } from 'react-bootstrap';
import { Loader } from '../../general_components/loader/Loader';
import ErrorHandling from '../../general_components/ErrorHandling';
import MdArrowBackIosNew from '../../general_components/EGBackArrow';
import SettingsModal from './SettingsModal';
import SidebarMenu from './SidebarMenu';
import ConfirmationMessage from '../../general_components/ConfirmationMessage';

export default class L2Sidebar extends Component {
    constructor(props) {
        super(props)

        this.state = {
            sidebar_header_heading: "",
            hide_report_modal_header: false,
            hide_profile_header_info: true,
            show_sidebar_menu: false,
            // Iframe URLs
            iframe_url_sidebar: null,
            iframe_url_show_result: null,
            // "show" states of modals
            show_modal_sidebar: false,
            show_modal_result: false,
            show_profile_header_info_modal: false,
            show_modal_settings: false,
            show_confirm_alert_on_logout: false,
            // Error message state
            show_api_call_error_msg: null,
            // Loader visibility state of each modal
            show_loader_sidebar_modal: false,
            show_loader_result_modal: false,
            // Loader for api calls
            show_loader_api_call: false,
            // General purpose alert dialog
            general_dialog: {
                show: false,
                body_msg: "",
                type: "",
                btn_cancel: null,
                btn_ok: null,
                centered: true
            },
            // State to show the text while loading
            loader_text: null,
            app_url: null,
            // This array is of 2 index: [app_notifiation_permission_status, ns_user_default_key_notification_status]
            apn_notification_status: [false, false]
        }
        // Refs of modals to detect if they are on top so that events coming from iframes can be rejected conditionally
        this.ref_sidebar_modal = createRef();
        this.ref_result_modal = createRef();
        // Refs of iframes in modals in order to update their URLs and attach event listeners
        this.ref_sidebar_iframe = createRef();
        this.ref_result_iframe = createRef();
    }

    alertDialogHandler(show, body_msg, type = 'danger', btn_cancel = { 'txt': 'Close', 'handler': () => { this.alertDialogHandler(false) } }, btn_ok = null, centered = true, custom_modal_css = false) {
        if (show) {
            this.setState({
                general_dialog: {
                    show: true,
                    body_msg: body_msg,
                    type: type,
                    btn_cancel: btn_cancel,
                    btn_ok: btn_ok,
                    centered: centered,
                    custom_modal_css: custom_modal_css
                }
            });
        } else {
            // Set state is being done in the below fashion because we need to preserve the state of all the
            // variables in "general_dialog" so that the close transition is smooth
            this.setState({
                general_dialog: {
                    ...this.state.general_dialog,
                    show: false
                }
            });
        }
    }

    componentWillMount() {
        // API call to get the app url.
        // Argument value 'false' has been passed for 'login_error_handling' as this API will give the false status if app url not set and that will lead to auto logout in case of mWeb also.
        let url = '/api/v1/generic_handler?action=get_ios_app_url';
        egAPICall(url, (eg_this, resp) => {
            if (resp.status) {
                eg_this.setState({ app_url: resp.result.data });
            }
        }, this, {}, null, true, !isIosMwebOpened() && !isAppOpenedByAppleUserLooseCheck());

        if (this.props.mweb_page === 'my_profile') {
            const activity_map = {
                refer_and_earn: "Refer And Get Rewarded",
                package_info: "My Packages",
                TS_AttemptTests: "Attempted Tests And Quizzes",
                live_class_card: "Live Class",
                Upcoming_exam: "Scheduled Tests",
                exam_calendar: `${getCourseOrExamKeyword()} Calendar`,
                activation_key: "Activation Key",
                settings: "Settings",
                live_class_admin: "Live Class Admin"
            };
            const param_value = getParamValueOrPathNameFromMwebURL('open_activity_argument');
            if (param_value) {
                // Open the screen related to the activity.
                this.generateSidebarUrlAndOpenModal(activity_map[param_value]);
            } else {
                // Open 'My Account' screen
                this.generateSidebarUrlAndOpenModal("My Account");
            }
            removeAllQueryParameterFromURL();
        }
    }

    async callSupportTeam() {
        let support_start_time, support_end_time;
        const isWorkingHours = (open_time, close_time) => {
            // To check whether user is calling in between working hours or not.
            const current_time = new Date(), start_time = new Date(), end_time = new Date();
            const [start_hours, start_minutes] = open_time.split(':').map(Number);
            const [end_hours, end_minutes] = close_time.split(':').map(Number);
            start_time.setUTCHours(start_hours, start_minutes, 0, 0);
            end_time.setUTCHours(end_hours, end_minutes, 0, 0);

            // Convert UTC time to local time zone.
            support_start_time = start_time.toLocaleTimeString('en-US', { hour12: true, hour: 'numeric', minute: 'numeric'});
            support_end_time = end_time.toLocaleTimeString('en-US', { hour12: true, hour: 'numeric', minute: 'numeric'});

            // Return true if current time is under the support working hours.
            return current_time >= start_time && current_time <= end_time;
        }
        // Show the loader
        this.setState({ show_loader_api_call: true });
        // API call to get the working hours
        let url = '/api/v2/generic_handler';
        let opt_req_parameters = {
            data: {
                'action': 'get_support_team_working_hours',
                'lang_code': 1
            }
        }
        let resp = await egAPICall(url, null, null, opt_req_parameters);
        // If called under working hours, then will send message to Swift
        if (isWorkingHours(resp.result.data.time_open, resp.result.data.time_close)) {
            const tel_url = `tel://${this.props.app_features_data.contact_no}`;
            handleSidebarUrls(tel_url);
        } else {
            this.errorStateHandler(`Our support team is available from ${support_start_time} to ${support_end_time}. ${resp.result.data.msg}`);
        }
        // Hide the loader
        this.setState({ show_loader_api_call: false });
    }

    messageSupportTeam() {
        // Send message to Swift to open the messaging app
        let msg_wv = {
            'wv_action': isAppUpdatedToLatestVersion(6.5) && !isIosMwebOpened() ? 'open_messaging_app' : 'open_branding_offer_url',
            'wv_data': isAppUpdatedToLatestVersion(6.5) && !isIosMwebOpened() ? this.props.app_features_data.contact_no : `sms:${this.props.app_features_data.contact_no}`
        }
        window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
    }

    emailSupportTeam() {
        // Send message to Swift to open the mail app
        const mail_url = `mailto:${this.props.app_features_data.contact_email}`
        handleSidebarUrls(mail_url);
    }

    async openPreferredContactMethod(contact_no, contact_email) {
        // API call to check the whatsup is enabled or not
        let url = '/api/v1/generic_handler';
        let opt_req_parameters = {
            data: {
                'action': 'get_website_features_status',
            }
        }
        let resp = await egAPICall(url, null, null, opt_req_parameters, null, false);
        if (resp.result.data.show_whatsapp_contact) {
            // Open WhatsApp chat
            window.open(`https://wa.me/${contact_no}?text=`, '_blank');
        } else {
            let contact_data = contact_no ? `tel:${contact_no}` : `mailto:${contact_email}`;
            window.location.href = contact_data;
        }
    }

    async generateSidebarUrlAndOpenModal(heading_name) {
        if (heading_name === "Rate us on App Store") {
            // Send message to Swift to open App Store for review or rating.
            handleSidebarUrls(`${this.state.app_url}?action=write-review`);
        } else if (heading_name === "Share App") {
            // If 'Share App' is  clicked then, send message to Swift to show the share sheet of apps from where user can share the app link.
            handleShareApp(this.props.app_data.app_name, this.state.app_url)
        } else if (heading_name === "Contact Us") {
            if (isIosMwebOpened() || isPWAApp()) {
                const { contact_no, contact_email } = this.props.app_features_data;
                await this.openPreferredContactMethod(contact_no, contact_email);
                return;
            }
            // Open the contact modal
            this.alertDialogHandler(
                true,
                <div style={{ fontFamily: "Poppins" }}>
                    <div style={{ padding: '0.8em '}}>{this.props.translate('courses.sidebar.contact_us')}</div>
                    <div className='row' style={{ boxShadow: '0px 0px 10px rgba(0, 0, 0, 0.2)', padding: '0.6em' }}>
                        <div className='col-4 d-flex flex-column align-items-center' onClick={() => this.callSupportTeam()}>
                            <FaPhoneAlt style={{ fontSize: '1.2em', color: 'rgb(184, 30, 30)' }} />
                            <span style={{ fontSize: '0.9em' }}>{this.props.translate('courses.sidebar.call')}</span>
                        </div>
                        <div className='col-4 d-flex flex-column align-items-center' onClick={() => this.messageSupportTeam()}>
                            <MdMessage style={{ fontSize: '1.2em', color: 'rgb(184, 30, 30)' }} />
                            <span style={{ fontSize: '0.9em' }}>{this.props.translate('courses.sidebar.message')}</span>
                        </div>
                        <div className='col-4 d-flex flex-column align-items-center' onClick={() => this.emailSupportTeam()}>
                            <MdEmail style={{ fontSize: '1.2em', color: 'rgb(184, 30, 30)' }} />
                            <span style={{ fontSize: '0.9em' }}>{this.props.translate('courses.sidebar.email')}</span>
                        </div>
                    </div>
                </div>,
                undefined,
                null,
                null,
                true,
                true
            )
        } else if (heading_name === "My Downloads") {
            // Open the offline webview to show the downloaded content.
            sendMessageToOpenOfflineView();
        } else if (heading_name === "Settings") {
            // Global function called from Swift.
            window.appNotificationSettingsSwiftCallback = (app_notifiation_permission_status, ns_user_default_key_notification_status) => {
                this.setState({
                    apn_notification_status: [app_notifiation_permission_status, ns_user_default_key_notification_status],
                    show_modal_settings: true 
                });
            }
            // send message to swift to know whether app notifications are enabled or not.
            let msg_wv = {
                'wv_action': 'get_app_notification_setting_state'
            }
            window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
        } else if (heading_name === "Admin Panel") {
            // Open the WL Admin page on mWeb
            window.open(BASE_URL + "/wl_admin?action=initial_call", "_self")
        } else if (heading_name === "Link Purchase") {
            // This block of code is applicable only when app is not live i.e. for Apple team.
            window.getDeviceIdAndBundleId = (device_verifcation_id, bundle_id) => {
                // API call to link purchase if exist
                let url = '/api/v1/generic_handler';
                let opt_req_parameters = {
                    data: {
                        'action': 'restore_ios_transactions',
                        'guest_user_email': `${device_verifcation_id}@${bundle_id}.appleios.com`,
                        'ios_version_code': `${window.eg_new_app_build_version_check}`,
                    },
                    method: 'POST'
                }
                egAPICall(url, (eg_this, resp) => {
                    if (resp.status) {
                        eg_this.errorStateHandler("Package successfully allotted! You can now seamlessly access the content from any device.")
                    } else {
                        eg_this.errorStateHandler(resp.msg);
                    }
                }, this, opt_req_parameters);
            }

            // Send message to Swift to get device verification id and bundle id.
            let msg_wv = {
                wv_action: "get_device_verification_id_and_bundle_id"
            }
            window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
        } else {
            let url = BASE_URL;
            if (heading_name === "My Account") {
                url += `/my_profile?bottom_tab_class_identifier=TSfbLink_Maccount&open_activity_argument=my_account&bottom_nav_ng_click_handler=getCitiesStates&old_mweb_page=1`;
            } else if (heading_name === "Attempted Tests And Quizzes") {
                url += `/my_profile?bottom_tab_class_identifier=TSfbLink_MAttempted&open_activity_argument=TS_AttemptTests&old_mweb_page=1`;
            } else if (heading_name === "My Packages") {
                url += `/my_profile?bottom_tab_class_identifier=TSfbLink_Mpackages&open_activity_argument=package_info&bottom_nav_ng_click_handler=getUserTransactions&old_mweb_page=1`;
            } else if (heading_name === `${getCourseOrExamKeyword()} Calendar`) {
                // Sending pextn as query parameter to hide header and footer in case when it is opened from React code
                url += '/exam_calendar?pextn=true'
            } else if (heading_name === "Scheduled Tests") {
                url += '/my_profile?bottom_tab_class_identifier=TSfbLink_upExam&open_activity_argument=Upcoming_exam&bottom_nav_ng_click_handler=getSchedule&old_mweb_page=1'
            } else if (heading_name === "Live Class") {
                url += `/my_profile?bottom_tab_class_identifier=TSfbLink_live_class&open_activity_argument=live_class_card&old_mweb_page=1`;
            } else if (heading_name === "Refer And Get Rewarded") {
                url += `/my_profile?bottom_tab_class_identifier=TSfbLink_refer_earn&open_activity_argument=refer_and_earn&old_mweb_page=1`;
            } else if (heading_name === "Activation Key") {
                url += `/my_profile?bottom_tab_class_identifier=TSfbLink_activation_key&open_activity_argument=activation_key&old_mweb_page=1`;
            } else if (heading_name === "Live Class Admin") {
                url += '/wl_admin/live_classes?x_device_webview_identifier=web_view_android';
            }
            // Update the state "iframe_url_sidebar"
            this.setState({
                iframe_url_sidebar: url,
                sidebar_header_heading: heading_name
            });
            // Open the modal
            this.sidebarToggleModal();
        }
    }

    errorStateHandler = (error_msg = null, return_error_msg = false) => {
        // It will either set/reset the error message state or return the error message based on the arguments it received.
        if (return_error_msg) { return this.state.show_api_call_error_msg; }
        this.setState({ show_api_call_error_msg: error_msg });
    }

    showResultsToggleModal() {
        this.setState({ show_modal_result: !this.state.show_modal_result }, () => {
            if (this.state.show_modal_result) {
                // Show loader as the modal is opened
                this.setState({ show_loader_result_modal: true });
                // Add the event listener to iframe
                const ev_sign = randString(); this.ref_result_iframe.current.setAttribute('ev_sign', ev_sign);
                getIframeEventHandler(this.ref_result_modal, this.ref_result_iframe, ev_sign, (e) => {
                    // Event based actions
                    if (['test_report_page_loaded', 'quiz_report_page_loaded'].includes(e.data.if_action)) {
                        this.setState({
                            hide_report_modal_header: false,
                            show_loader_result_modal: false
                        });
                    } else if (e.data.if_action === 'test_start_link_page_loaded') {
                        this.setState({ show_loader_result_modal: false });
                    } else if (e.data.if_action === 'test_submitted_proceed_to_report') {
                        this.setState({ show_loader_result_modal: true });
                    } else if (e.data.if_action === 'test_exit') {
                        this.showResultsToggleModal();
                    } else if (e.data.if_action === "unauthorized_back_button_clicked") {
                        this.showResultsToggleModal();
                    }
                });
            }
        });
    }

    updateProfileData() {
        let url = "/api/v2/userprofile?action=myaccount";
        let callback = (eg_this, resp) => {
            eg_this.props.updateUserDataState(resp.result.data.email, resp.result.data.name, resp.result.user.level, resp.result.data.profile_image);
        }
        egAPICall(url, callback, this);
    }

    sidebarToggleModal() {
        if (this.state.show_modal_sidebar && this.props.mweb_page === 'my_profile') {
            // If the sidebar modal is already and it is the case of homepage, navigate the user back to the homepage.
            if (!isIosMwebOpened()) {
                window.redirectToPassedURLOrOpenL2AsPerCOICookie(null, true);
            } else {
                // The back functionality is triggered twice because a single back action doesn't navigate to the homepage.
                window.history.back();
                window.history.back();
            }
        }
        this.setState({
            show_modal_sidebar: !this.state.show_modal_sidebar,
        }, () => {
            if (this.state.show_modal_sidebar) {
                // Show loader as the modal is opened and reset the state of "hide_profile_header_info"
                this.setState({
                    show_loader_sidebar_modal: true,
                    hide_profile_header_info: true,
                    show_sidebar_menu: false
                });
                // Add the event listener to iframe
                const ev_sign = randString(); this.ref_sidebar_iframe.current.setAttribute('ev_sign', ev_sign);
                getIframeEventHandler(this.ref_sidebar_modal, this.ref_sidebar_iframe, ev_sign, async (e) => {
                    // Event based actions
                    if (['page_loaded_my_account', 'page_loaded_order_history', 'page_loaded_attempted_tests', 'page_loaded_exam_calendar', 'page_loaded_scheduled_exams', 'page_loaded_live_class'].includes(e.data.if_action)) {
                        this.setState({ show_loader_sidebar_modal: false });
                        if (e.data.if_action === 'page_loaded_my_account') {
                            this.setState({ hide_profile_header_info: false });
                        }
                    } else if (e.data.if_action === 'show_test_or_quiz_result') {
                        this.showResultsToggleModal();
                        let url = e.data.if_data;
                        // For quiz, the URL doesn't have backslash at the beginning. Hence optionally fixing it.
                        if (url[0] !== '/') { url = '/' + url };
                        this.setState({
                            iframe_url_show_result: BASE_URL + url
                        });
                    } else if (e.data.if_action === 'reattempt_test') {
                        this.showResultsToggleModal();
                        this.setState({
                            iframe_url_show_result: BASE_URL + e.data.if_data,
                            hide_report_modal_header: true
                        });
                    } else if (e.data.if_action === 'profile_updated') {
                        this.updateProfileData();
                    } else if (e.data.if_action === 'profile_error_dialog') {
                        this.alertDialogHandler(true, e.data.if_data);
                    } else if (e.data.if_action === 'open_L2_test_page') {
                        // Open the L2 page.
                        this.props.toggleL2Modal(e.data.if_data.l2_id, e.data.if_data.l2_name, true);
                        this.setState({ show_modal_sidebar: false });
                    } else if (e.data.if_action === 'test_attempt_link_clicked') {
                        // Open the test.
                        let test_url_iphone = `${BASE_URL}/testapp/${e.data.if_data}`;
                        this.props.testAppToggleModal(test_url_iphone);
                    } else if (e.data.if_action === 'join_live_class') {
                        joinZoomMeeting(null, null, e.data.if_data, this.props.user_data.name, (error_msg) => {
                            this.errorStateHandler(error_msg);
                        })
                    } else if (e.data.if_action === 'start_live_class') {
                        // Receive this event when 'Start Now' button of WL Admin is clicked.
                        const showErrorMsg = (error_msg) => {
                            // To show the API call error message when API call fails
                            this.errorStateHandler(error_msg);
                            // Hide the loader.
                            this.setState({
                                show_loader_sidebar_modal: false,
                                loader_text: null
                            });
                        }
                        // Show the loader and message as this api call takes time.
                        this.setState({
                            show_loader_sidebar_modal: true,
                            loader_text: 'Starting meeting, please wait...'
                        })
                        // API call to get the live class url
                        let url = '/wl_admin/live_classes';
                        let opt_req_parameters = {
                            data: {
                                'action': 'get_live_class_url',
                                'live_class_schedule_id': e.data.if_data.live_class_schedule_id,
                                'course_id': e.data.if_data.course_id
                            },
                            method: 'POST'
                        }
                        // Hiding global loader for this API call otherwise it will overwrite the local loader and it's text.
                        let resp = await egAPICall(url, null, null, opt_req_parameters, (error_msg) => showErrorMsg(error_msg), false);
                        if (resp.status) {
                            // Decoding the data from the url that we get from the API response.
                            const api_response_data = JSON.parse(atob(new URLSearchParams(new URL(`${BASE_URL}${resp.result.data}`).search).get('digest')));
                            // Extracting 'zak (Zoom Access Key)' from 'zoom_start_url'.
                            const zak = new URLSearchParams(new URL(api_response_data.zoom_start_url).search).get('zak');
                            // API call to get jwt token which is required to initialize the Zoom SDK.
                            let opt_req_parameters = {
                                data: {
                                    'action': 'get_zoom_sdk_initialization_credentials'
                                },
                                method: 'POST'
                            };
                            let url = '/api/v2/android/generic_handler';
                            let zoom_sdk_jwt_resp = await egAPICall(url, null, null, opt_req_parameters, (error_msg) => showErrorMsg(error_msg), false);
                            if (zoom_sdk_jwt_resp.status) {
                                // Sending message to Swift to start zoom meeting as host.
                                let msg_wv = {
                                    'wv_action': 'join_zoom_meeting',
                                    'wv_data': JSON.stringify({
                                        "user_name": api_response_data.user_name,
                                        "meeting_id": api_response_data.zoom_meeting_id,
                                        "zak": zak,
                                        "jwt_token": zoom_sdk_jwt_resp.result.data.jwt_token,
                                        'live_class_schedule_id': `${e.data.if_data.live_class_schedule_id}`,
                                        'eg_user_cookie': getCookie('eg_user'),
                                        'host_ping_duration': `${api_response_data.host_ping_duration_second}`
                                    })
                                }
                                window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));

                                const egHostPingService = (action, callback = null) => {
                                    // Function to call the APIs which update the server about the live class status and store the information.
                                    let opt_req_parameters = {
                                        data: {
                                            'action': action,
                                            'live_class_schedule_id': api_response_data.live_class_schedule_id
                                        },
                                        method: 'POST'
                                    };
                                    let url = '/wl_admin/live_classes';
                                    // Hiding loader here as this API call is to notify the DB about the host's actions i.e. joining, class end and last ping. And as it is opened inside iframe, local loader is already defined.
                                    egAPICall(url, (eg_this, resp) => {
                                        if (resp.status) {
                                            // API call successful.
                                        } else {
                                            console.log(resp.msg)
                                        }
                                        if (callback) { callback(); }
                                    }, this, opt_req_parameters, null, false);
                                }

                                // Global function called from Swift when host successfully starts the meeting.
                                window.meetingStartedAsHost = () => {
                                    // Hide Loader
                                    this.setState({ show_loader_sidebar_modal: false });
                                    if (!isAppUpdatedToLatestVersion(6.8)) {
                                        // Update server about the join time of the host.
                                        egHostPingService('update_host_join_time');
                                        // Call the "update_host_last_ping" action first time as the same action written with "setInterval" will not be called immediately.
                                        egHostPingService('update_host_last_ping');
                                        window.meeting_interval_status = setInterval(() => {
                                            // Call the "update_host_last_ping" action every "host_ping_duration_second" seconds that the host is active in the meeting.
                                            egHostPingService('update_host_last_ping');
                                        }, api_response_data.host_ping_duration_second * 1000);
                                    }
                                }

                                // Global function called from Swift when host ends the meeting.
                                window.meetingEnded = (error_code = -1) => {
                                    if (isAppUpdatedToLatestVersion(6.8)) {
                                        /* Error Codes:
                                            (i)   0 - When live class schedule id or eg_user_cookie is empty
                                            (ii)  1 - Error occurred while calling API to update host join time
                                            (iii) 2 - Error occurred while calling API to update that class is ended
                                            (iv) -1 - No error and class is concluded by the host only
                                        */
                                        if (error_code !== -1) {
                                            this.errorStateHandler(`The meeting has been ended unexpectedly due to some issue. Error Code: ${error_code}`);
                                        }
                                        // Sending event to JS to refresh the live class courses modal.
                                        let msg_child = {
                                            'if_action': 'live_class_ended'
                                        }
                                        this.iframe_url_sidebar.current.contentWindow.postMessage(msg_child, '*');
                                    } else {
                                        // Clear the setInterval function
                                        clearInterval(window.meeting_interval_status);
                                        // API call to notify the DB that the meeting has concluded.
                                        egHostPingService('class_explicitly_ended_by_user', () => {
                                            // Sending event to JS to refresh the live class courses modal.
                                            let msg_child = {
                                                'if_action': 'live_class_ended'
                                            }
                                            this.iframe_url_sidebar.current.contentWindow.postMessage(msg_child, '*');
                                        });
                                    }
                                }
                            } else {
                                // To show the API call error message.
                                this.errorStateHandler(zoom_sdk_jwt_resp.msg);
                                // Hide the loader.
                                this.setState({ show_loader_sidebar_modal: false });
                            }
                        } else {
                            // To show the API call error message.
                            this.errorStateHandler(resp.msg);
                            // Hide the loader.
                            this.setState({ show_loader_sidebar_modal: false });
                        }
                        // Reset the state of loader text.
                        this.setState({ loader_text: null });
                    } else if (e.data.if_action === 'open_alert_dialog') {
                        // Open the alert dialog.
                        this.errorStateHandler(e.data.if_data);
                    } else if (e.data.if_action === 'copy_share_url') {
                        // Send message to Swift to copy the url.
                        let msg_wv = {
                            'wv_action': 'copy_share_url',
                            'wv_data': e.data.if_data
                        }
                        window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                    }
                });
            }
        });
    }

    accountDeletionHandler() {
        // Hide the header info modal
        this.setState({ show_profile_header_info_modal: false });
        // Confirm from user using the alert modal
        this.alertDialogHandler(
            true,
            "Are you sure you want to delete your account?",
            undefined,
            {
                'txt': 'No',
                'handler': () => { this.alertDialogHandler(false) }
            },
            {
                'txt': 'Delete Account',
                'handler': () => {
                    // Close the alert dialog modal and start the loader
                    this.alertDialogHandler(false);
                    this.setState({ show_loader_sidebar_modal: true });
                    // Do API call to server for account deletion
                    let url = "/api/v1/generic_handler?action=delete_user";
                    egAPICall(url, (eg_this, resp) => {
                        // Hide the loader in general
                        eg_this.setState({ show_loader_sidebar_modal: false });
                        if (resp.status) {
                            // Delete local cookies and toggle login and L2 modal states
                            eg_this.logoutFunctionality();
                        } else {
                            // Update error issue via the alert dialog modal
                            eg_this.alertDialogHandler(true, resp.msg, undefined, undefined, undefined, false);
                        }
                    }, this, { 'method': 'POST' });
                }
            },
            false
        );
    }

    showLoginModalAndHideL2Modal() {
        // The login modal will open only if the user opted for log out, or if it is a case of mWeb and the user has chosen to log in.
        this.props.toggleLoginModal();
        this.props.toggleL2Modal(null, null, false);
    }

    logoutFunctionality() {
        this.setState({ show_loader_api_call: true }, () => {
            logoutUser(() => this.showLoginModalAndHideL2Modal());
        });
    }

    handleLogoutUser = () => {
        if(isAppleUserLoggedInAsGuest()) {
            // if apple user is logged in as guest, then no need to show the confirmation alert on logout, this case is for apple team review.
            this.logoutFunctionality();
        } else {
            // Show the confirmation alert to user before logging out.
            this.setState({ show_confirm_alert_on_logout : true});
        }
    }

    handleLogoutConfirm = () => {
        // If user confirms to log out, then call the logout functionality.
        this.setState({ show_confirm_alert_on_logout: false}, () => {
            this.logoutFunctionality();
        })
    }

    render() {
        return (
            <div className="row position-relative">
                <SidebarMenu
                    state={{
                        user_data: this.props.user_data,
                        app_features_data: this.props.app_features_data,
                        app_data: this.props.app_data,
                        app_url: this.state.app_url,
                        show_sidebar_menu: this.state.show_sidebar_menu,
                        is_live_class_enabled: this.props.is_live_class_enabled
                    }}
                    handlers={{
                        onOpen: () => this.setState({ show_sidebar_menu: true }),
                        onClose: () => this.setState({ show_sidebar_menu: false }),
                        generateSidebarUrlAndOpenModal: (data) => this.generateSidebarUrlAndOpenModal(data),
                        logoutFunctionality: this.handleLogoutUser,
                        showLoginModalAndHideL2Modal: () => this.showLoginModalAndHideL2Modal()
                    }}
                />
                <Modal ref={this.ref_result_modal} show={this.state.show_modal_result} fullscreen={true}>
                    {this.state.show_loader_result_modal ? <Loader /> : null}
                    {!this.state.hide_report_modal_header
                        ? <Modal.Header className="sidebar_modal_header"><MdArrowBackIosNew className="sidebar_back_arrow" onClick={() => this.showResultsToggleModal()}></MdArrowBackIosNew>{this.props.translate('courses.sidebar.my_performance')}</Modal.Header>
                        : null
                    }
                    <Modal.Body className="sidebar_modal_margin_bottom" style={{ padding: "0", height: "100%" }}>
                        <iframe ref={this.ref_result_iframe} src={this.state.iframe_url_show_result} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} ></iframe>
                    </Modal.Body>
                </Modal>
                <Modal ref={this.ref_sidebar_modal} show={this.state.show_modal_sidebar} fullscreen={true} onHide={() => this.sidebarToggleModal}>
                    {this.state.show_loader_sidebar_modal ? <Loader loader_text={this.state.loader_text} /> : null}
                    <Modal.Header className="sidebar_modal_header">
                        <MdArrowBackIosNew className="sidebar_back_arrow" onClick={() => this.sidebarToggleModal()}></MdArrowBackIosNew>
                        {/* Here we set the json key name as per the sidebar heading which follws this rule - all alphabets should be small and joined by '_' */}
                        <span>{this.props.translate(`courses.sidebar.${this.state.sidebar_header_heading.toLowerCase().split(" ").join("_")}`)}
                        </span>
                        {this.state.hide_profile_header_info || isIosMwebOpened()
                            ? null
                            : <BsInfoLg style={{ float: this.props.app_language === "ar" ? 'left' : 'right' }} onClick={() => { this.setState({ show_profile_header_info_modal: true }) }} />
                        }
                    </Modal.Header>
                    <Modal.Body className="sidebar_modal_margin_bottom" style={{ padding: "0", height: "100%" }}>
                        <iframe ref={this.ref_sidebar_iframe} src={this.state.iframe_url_sidebar} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} ></iframe>
                    </Modal.Body>
                </Modal>
                <Modal show={this.state.show_profile_header_info_modal} onHide={() => { this.setState({ show_profile_header_info_modal: false }) }}>
                    <Modal.Body>
                        <ListGroup>
                            <ListGroup.Item variant="danger" onClick={() => { this.accountDeletionHandler() }}>{this.props.translate('courses.sidebar.delete_account')}</ListGroup.Item>
                        </ListGroup>
                    </Modal.Body>
                </Modal>
                {/* General purpose alert dialog */}
                <Modal show={this.state.general_dialog.show} onHide={() => { this.alertDialogHandler(false) }} centered={this.state.general_dialog.centered} dialogClassName={this.state.general_dialog.custom_modal_css ? 'contact_us_modal_style' : ''}>
                    <Modal.Body className={this.state.general_dialog.custom_modal_css ? 'p-0' : ''}>{this.state.general_dialog.body_msg}</Modal.Body>
                    {this.state.general_dialog.btn_cancel !== null || this.state.general_dialog.btn_ok !== null
                        ? <Modal.Footer>
                            {
                                this.state.general_dialog.btn_cancel !== null
                                    ? <button className={`btn btn-outline-${this.state.general_dialog.type}`} onClick={this.state.general_dialog.btn_cancel.handler}>{this.state.general_dialog.btn_cancel.txt}</button>
                                    : ""
                            }
                            {
                                this.state.general_dialog.btn_ok !== null
                                    ? <button className={`btn btn-${this.state.general_dialog.type} text-white`} onClick={this.state.general_dialog.btn_ok.handler}>{this.state.general_dialog.btn_ok.txt}</button>
                                    : ""
                            }
                        </Modal.Footer>
                        : null
                    }
                </Modal>
                {this.state.show_api_call_error_msg !== null
                    ? <ErrorHandling errorStateHandler={this.errorStateHandler} />
                    : null
                }
                {this.state.show_loader_api_call
                    ? <Loader />
                    : null
                }
                {/* Settings Modal */}
                {this.state.show_modal_settings
                    ? <SettingsModal
                        state={{
                            l2_id: this.props.l2_id,
                            l2_name: this.props.l2_name,
                            mweb_page: this.props.mweb_page,
                            apn_notification_status: this.state.apn_notification_status
                        }}
                        handlers={{
                            hideSidebarMenu: () => this.setState({ show_sidebar_menu: false }),
                            toggleL2Modal: this.props.toggleL2Modal,
                            resetSettingsModalState: () => this.setState({ show_modal_settings: false }),
                            updateApnNotificationStatus: () => this.setState({apn_notification_status: [true, !this.state.apn_notification_status[1]]})
                        }}
                    />
                    : null
                }
                {/* On logout show a confirmation message to user  */}
                <ConfirmationMessage show={this.state.show_confirm_alert_on_logout} onConfirm={this.handleLogoutConfirm} onClose={() => {this.setState({ show_confirm_alert_on_logout: false})}} />
            </div>
        )
    }
}