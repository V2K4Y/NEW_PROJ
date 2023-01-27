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
import { egAPICall, BASE_URL, randString } from '../Constant';
import $ from 'jquery';
import { Loader } from '../general_components/loader/Loader';
import { MdArrowBackIosNew } from 'react-icons/md';
import CartPage from './cart_page/cart_page';

export default class L2Page extends Component {
    constructor(props) {
        super(props)

        this.state = {
            is_eg_coi_set: false,
            l3_insight: [],
            quiz_insight: {
                language_json: {},
                quizzes: []
            },
            hide_test_report_page_header: true,
            hide_cart_page_header: false,
            hide_login_page_header: true,
            offer_banner_data: [],
            article_url: null,
            ca_list_data: [],
            dn_data: [],
            app_features_data: {},
            lang_data: {},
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
        }
        this.last_active_tab = 0;
        this.eg_coi_cookie_name = "eg_coi";
        this.user_email = null;

        // Ref to bottom navigation HTML DOMs
        this.ref_bottom_navigation_tabs = [
            createRef(),
            createRef()
        ];
        // Refs of the other imported components whose internal functions we need to call in this component
        this.ref_bottom_navigation = createRef();
        this.ref_add_more_exam_page1 = createRef();
        this.ref_cart_page = createRef();
        // Refs of iframes in modals in order to update their URLs and attach event listeners
        this.ref_test_page_iframe = createRef();
        this.ref_test_app_iframe = createRef();
        this.ref_login_iframe = createRef();
        // Refs of modals to detect if they are on top so that events coming from iframes can be rejected conditionally
        this.ref_l2_modal = createRef();
        this.ref_test_app_modal = createRef();
        this.ref_login_modal = createRef();
    }

    updateTestTabIframeUrl(l3_id = null) {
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
        if (url === this.state.iframe_url_test_tab) return;
        if (l3_id === null && this.state.iframe_url_test_tab !== null) return;
        // Control here implies that above 2 condtions are not true
        this.setState({
            iframe_url_test_tab: url,
            show_loader_l2_page_modal: true
        });
    }

    tabSwitch(idx_tab, l3_id = null) {
        // Deactivcate last active tab in L2 Page
        this.ref_bottom_navigation_tabs[this.last_active_tab].current.style.display = "none";
        // Activate passed tab index in L2 Page
        this.ref_bottom_navigation_tabs[idx_tab].current.style.display = "block";
        // Update bottom navigation UI
        this.ref_bottom_navigation.current.tabSwitch(idx_tab);
        // Update last index
        this.last_active_tab = idx_tab;
        if (idx_tab === 1) {
            this.updateTestTabIframeUrl(l3_id);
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

    toggleLoginModal() {
        this.setState({
            show_modal_login: !this.state.show_modal_login,
        }, () => {
            if (this.state.show_modal_login) {
                // Show loader as the modal is opened
                this.setState({ show_loader_login: true });
                // Add event listener to iframe
                let event_method = this.ref_login_iframe.current.addEventListener ? "addEventListener" : "attachEvent";
                let eventer = this.ref_login_iframe.current[event_method];
                let message_event = event_method === "attachEvent" ? "onmessage" : "message";
                const ev_sign = randString(); this.ref_login_iframe.current.setAttribute('ev_sign', ev_sign);
                eventer(message_event, (e) => {
                    // Listen to events only when its the top modal to prevent any side-effects
                    if (!this.ref_login_modal.current.isTopModal()) {
                        return;
                    }
                    // Reject if the event listener's signature doesn't match the current iframe. It's important because even though iframe is getting removed from DOM when the modal is closed
                    // its event listener isn't. Hence multiple listeners become active after consecutive modal open/close, and we need to ignore the ones not associated with the current modal.
                    if (ev_sign !== this.ref_login_iframe.current.getAttribute('ev_sign')) {
                        return;
                    }
                    if (['login_page_loaded', 'signup_page_loaded'].includes(e.data.if_action)) {
                        this.setState({ show_loader_login: false });
                    } else if (['goto_login_page', 'goto_signup_page'].includes(e.data.if_action)) {
                        this.setState({ show_loader_login: true });
                    } else if (e.data.if_action === 'login_success') {
                        this.setState({ show_modal_login: false });
                        this.verifyLoginAndOpenNext();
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
                    }
                });
            }
        });
    }

    verifyLoginAndOpenNext() {
        let url = "/api/v2/userprofile?action=myaccount";
        egAPICall(url, null).always((_, __, xhr) => {
            let logged_in = !xhr.getResponseHeader("content-type").includes("text/html");
            // If user is not logged, then open the login modal
            if (logged_in === false) {
                this.user_email = null;
                this.toggleLoginModal();
            } else {
                // Save user's email, if login is successfull, as we will be using it later
                this.user_email = xhr.responseJSON.result.data.email;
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
        });
    }

    getCardsUIDSFromL2DetailsDS(l2_details_ds) {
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

    async updateTestseriesProgressCards(l2_id, l2_details_ds) {
        async function getL4DetailsFromL3Id(l3_id) {
            let url = `/api/v1/ecatalog/L4/${l2_id}/${l3_id}`;
            return egAPICall(url, null);
        }

        for (let l3_ds of l2_details_ds["L3"]) {
            let response_ds = await getL4DetailsFromL3Id(l3_ds["id"]);
            let l3_details_ds = response_ds["result"]["data"];
            l3_ds["L4"] = l3_details_ds;
        }
        let l3_cards_ui_ds = this.getCardsUIDSFromL2DetailsDS(l2_details_ds);
        this.setState({
            l3_insight: l3_cards_ui_ds,
            show_loader_l2_page_modal: false
        });
    }

    async updateQuizzesCard(l2_details_ds) {
        let quizzes = [];
        for (let quiz_raw_ds of l2_details_ds['quizes']) {
            quizzes.push(quiz_raw_ds);
        }
        let language_json = await egAPICall('/static/json/languages_map.json', null, null);
        let quiz_data_ds = {
            language_json: language_json,
            quizzes: quizzes
        };
        this.setState({ quiz_insight: quiz_data_ds });
    }

    async apiCallForQuizAndTests(l2_id) {
        async function getL3DetailsFromL2Id(l2_id) {
            let url = `/api/v1/ecatalog/L3/${l2_id}`;
            return egAPICall(url, null);
        }
        let l2_details_ds = (await getL3DetailsFromL2Id(l2_id))["result"]["data"];
        this.updateTestseriesProgressCards(l2_id, l2_details_ds);
        this.updateQuizzesCard(l2_details_ds);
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
    async getAppFeatureStatus(l2_id) {
        let opt_req_parameters = {
            data: {
                'l2_id': l2_id
            }
        }
        let url = '/api/v1/android/app_feature_status';
        let resp = await egAPICall(url, null, null, opt_req_parameters);
        if (resp.status) {
            this.setState({ app_features_data: resp.result.data });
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

    testAppToggleModal() {
        this.setState({ show_modal_test_app: !this.state.show_modal_test_app }, () => {
            if (this.state.show_modal_test_app) {
                // Show loader as the modal is opened
                this.setState({ show_loader_test_app_modal: true });
                // Add the event listener to iframe
                let event_method = this.ref_test_app_iframe.current.addEventListener ? "addEventListener" : "attachEvent";
                let eventer = this.ref_test_app_iframe.current[event_method];
                let message_event = event_method === "attachEvent" ? "onmessage" : "message";
                const ev_sign = randString(); this.ref_test_app_iframe.current.setAttribute('ev_sign', ev_sign);
                eventer(message_event, (e) => {
                    // Listen to events only when its the top modal to prevent any side-effects
                    if (!this.ref_test_app_modal.current.isTopModal()) {
                        return;
                    }
                    // Reject if the event listener's signature doesn't match the current iframe. It's important because even though iframe is getting removed from DOM when the modal is closed
                    // its event listener isn't. Hence multiple listeners become active after consecutive modal open/close, and we need to ignore the ones not associated with the current modal.
                    if (ev_sign !== this.ref_test_app_iframe.current.getAttribute('ev_sign')) {
                        return;
                    }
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
                    }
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
                // Also we are setting an expiry date of cookie to be 1 year, because without expiry, the cookie becomes a session cookie.
                document.cookie = `${this.eg_coi_cookie_name}=${btoa(JSON.stringify([l2_id, l2_name]))}; expires=${new Date(new Date().getTime() + 1000 * 60 * 60 * 24 * 365).toGMTString()}`;
                this.setState({ is_eg_coi_set: true }, () => {
                    // Enabling loader
                    this.setState({ show_loader_l2_page_modal: true });

                    // Switch the tab to 0th position as user can be on other tab as well, and reset the state of second tab
                    this.tabSwitch(0);
                    this.setState({ iframe_url_test_tab: null });

                    // API call of knowing App feature status which will update the features(articles, current affairs, daily news) UI(show and hide) according to availablity.
                    this.getAppFeatureStatus(this.state.l2_id);

                    // API call Tests and Quizzes
                    this.apiCallForQuizAndTests(this.state.l2_id);

                    // API call offer banner data
                    this.getOfferBannerData(this.state.l2_id);

                    /*
                    Add the event listener to iframe when modal is being opened for the first time.
                    We validate whether the modal is being opened for the first time using "preserve_modal_show_state".
                    It was the created to solve the problem of updating an already opened L2 modal with newly choosen L2 course of interest.
                    */
                    if (!preserve_modal_show_state) {
                        let event_method = this.ref_test_page_iframe.current.addEventListener ? "addEventListener" : "attachEvent";
                        let eventer = this.ref_test_page_iframe.current[event_method];
                        let message_event = event_method === "attachEvent" ? "onmessage" : "message";
                        const ev_sign = randString(); this.ref_test_page_iframe.current.setAttribute('ev_sign', ev_sign);
                        eventer(message_event, (e) => {
                            // Listen to events only when its the top modal to prevent any side-effects
                            if (!this.ref_l2_modal.current.isTopModal()) {
                                return;
                            }
                            // Reject if the event listener's signature doesn't match the current iframe. It's important because even though iframe is getting removed from DOM when the modal is closed
                            // its event listener isn't. Hence multiple listeners become active after consecutive modal open/close, and we need to ignore the ones not associated with the current modal.
                            if (ev_sign !== this.ref_test_page_iframe.current.getAttribute('ev_sign')) {
                                return;
                            }
                            // Event based actions
                            if (e.data.if_action === 'page_loaded') {
                                this.setState({ show_loader_l2_page_modal: false });
                                // As per user's email, tell AngularJS to hide the payment's section
                                if (this.user_email === 'androiddemosupport@testseries.com') {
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
                        });
                    }
                });
            }
        });
    }

    getCOISavedInCookie() {
        function getCookie(key) {
            let key_value = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
            return key_value ? key_value[2].replace(/"/g, '') : null;
        }
        let eg_coi_selection_data = getCookie(this.eg_coi_cookie_name);
        if (eg_coi_selection_data !== null) {
            eg_coi_selection_data = JSON.parse(atob(eg_coi_selection_data));
        }
        return eg_coi_selection_data;
    }

    componentWillMount() {
        if (!this.props.preventautoload) {
            this.verifyLoginAndOpenNext();
        }
    }

    render() {
        return (
            <div className="container-fluid">
                {!this.state.is_eg_coi_set
                    ? <AddMoreExamsScreen1 ref={this.ref_add_more_exam_page1} toggleL2Modal={(l2_id, l2_name) => { this.toggleModal(l2_id, l2_name, false) }} hide_cross_from_header={true} />
                    : <div>
                        <Modal ref={this.ref_l2_modal} show={this.state.show_modal_l2_page} fullscreen={true}>
                            {this.state.show_loader_l2_page_modal ? <Loader /> : null}
                            <Header l2_name={this.state.l2_name} l2_id={this.state.l2_id} toggleL2Modal={(l2_id, l2_name, preserve_state = true) => { this.toggleModal(l2_id, l2_name, preserve_state) }} toggleLoginModal={() => { this.toggleLoginModal() }} />
                            <Modal.Body className={styles.modal_body_padding}>
                                <div ref={this.ref_bottom_navigation_tabs[0]} className={styles.l2_padding}>
                                    <OfferBanner offer_banner_data={this.state.offer_banner_data} refreshL2PageModal={() => { this.toggleModal(...this.getCOISavedInCookie(), true) }} />
                                    {this.state.app_features_data.ft_show_news_and_current_affairs === true ? <DailyNewsAndCurrentAffairs dn_data={this.state.dn_data} concatDailyNewsPageData={(page_no) => { this.concatDailyNewsPageData(page_no) }} ca_list_data={this.state.ca_list_data} concatNewCurrentAffairPageData={(page_no) => { this.concatNewCurrentAffairPageData(page_no) }} /> : null}
                                    <ProgressList l3_insight={this.state.l3_insight} tabSwitch={(idx_tab, l3_id) => { this.tabSwitch(idx_tab, l3_id) }} />
                                    <Quizzes refreshQuizzesData={() => { this.apiCallForQuizAndTests(this.state.l2_id) }} quiz_insight={this.state.quiz_insight} lang_data={this.state.lang_data} />
                                    {this.state.ca_list_data.length ? <CurrentAffairs ca_list_data={this.state.ca_list_data} concatNewCurrentAffairPageData={(page_no) => { this.concatNewCurrentAffairPageData(page_no) }} /> : null}
                                    {this.state.app_features_data.ft_allow_l2_single === true ? <Articles article_url={this.state.article_url} l2_name={this.state.l2_name} /> : null}
                                </div>
                                <div ref={this.ref_bottom_navigation_tabs[1]} style={{ display: 'none', height: '100%' }}>
                                    <iframe ref={this.ref_test_page_iframe} src={this.state.iframe_url_test_tab} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} ></iframe>
                                </div>
                            </Modal.Body>
                            <BottomNavigation tabSwitchL2Page={(idx_tab) => { this.tabSwitch(idx_tab) }} ref={this.ref_bottom_navigation} />
                        </Modal>
                        <Modal ref={this.ref_test_app_modal} show={this.state.show_modal_test_app} fullscreen={true}>
                            {this.state.show_loader_test_app_modal ? <Loader /> : null}
                            <Modal.Header className={styles.report_page_header} style={{ display: this.state.hide_test_report_page_header ? 'none' : 'block' }}><MdArrowBackIosNew className={styles.back_arrow} onClick={() => this.testAppToggleModal()}></MdArrowBackIosNew> My Performance </Modal.Header>
                            <Modal.Body style={{ padding: "0", height: "100%" }}>
                                <iframe ref={this.ref_test_app_iframe} src={this.state.iframe_url_test_app} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} ></iframe>
                            </Modal.Body>
                        </Modal>
                        {this.state.iframe_url_cart_page ? <CartPage ref={this.ref_cart_page} iframe_url_cart_page={this.state.iframe_url_cart_page} refreshL2PageModal={() => { this.toggleModal(...this.getCOISavedInCookie(), true) }} /> : null}
                    </div>
                }
                <Modal ref={this.ref_login_modal} show={this.state.show_modal_login} fullscreen={true}>
                    {this.state.show_loader_login ? <Loader /> : null}
                    {!this.state.hide_login_page_header ? <Modal.Header><MdArrowBackIosNew className={styles.back_arrow} onClick={() => this.loginModalBackButtonClicked()}></MdArrowBackIosNew></Modal.Header> : ""}
                    <Modal.Body style={{ padding: "0", height: "100%" }}>
                        <iframe ref={this.ref_login_iframe} src={`${BASE_URL}/login`} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} ></iframe>
                    </Modal.Body>
                </Modal>
            </div>
        )
    }
}