import { Component, createRef } from 'react';
import { slide as Menu } from 'react-burger-menu';
import './L2Sidebar.css';
import { GiHamburgerMenu } from 'react-icons/gi';
import { BsFillPersonFill, BsCardList } from 'react-icons/bs';
import { RiLogoutBoxRLine, RiFileEditLine } from 'react-icons/ri';
import { MdArrowBackIosNew } from "react-icons/md";
import { egAPICall, BASE_URL, IPHONE_HOME_URL } from '../../Constant';
import { Modal } from 'react-bootstrap';
import { Loader } from '../../general_components/loader/Loader';

export default class L2Sidebar extends Component {
    constructor(props) {
        super(props)

        this.state = {
            myprofile_data: [],
            show_modal_sidebar: false,
            show_modal_result: false,
            sidebar_iframe_url: "",
            show_result_iframe_url: "",
            sidebar_header_heading: "",
            hide_report_modal_header: false,
            show_loader_sidebar_modal: false,
            show_loader_result_modal: false
        }
        this.sidebar_iframe_component = createRef();
    }

    componentWillMount() {
        let url = "/api/v2/userprofile?action=myaccount";
        let callback = (eg_this, resp) => {
            eg_this.setState({
                myprofile_data: resp.result.data,
            });
        }
        egAPICall(url, callback, this);
    }

    generateSidebarUrlAndOpenModal(heading_name) {
        let url = BASE_URL;
        if (heading_name === "My Account") {
            url += `/my_profile?bottom_tab_class_identifier=TSfbLink_Maccount&open_activity_argument=my_account&bottom_nav_ng_click_handler=getCitiesStates`;
        } else if (heading_name === "Attempted Tests And Quizzes") {
            url += `/my_profile?bottom_tab_class_identifier=TSfbLink_MAttempted&open_activity_argument=TS_AttemptTests`;
        } else if (heading_name === "Order History") {
            url += `/my_profile?bottom_tab_class_identifier=TSfbLink_Mpackages&open_activity_argument=package_info&bottom_nav_ng_click_handler=getUserTransactions`;
        }

        // Update the state "sidebar_iframe_url"
        this.setState({
            sidebar_iframe_url: url,
            sidebar_header_heading: heading_name
        });

        // Open the modal
        this.sidebarToggleModal();
    }

    showResultsToggleModal() {
        this.setState({ show_modal_result: !this.state.show_modal_result });
    }

    sidebarToggleModal() {
        this.setState({
            show_modal_sidebar: !this.state.show_modal_sidebar,
        }, () => {
            if (this.state.show_modal_sidebar) {
                // Show loader as the modal is opened
                this.setState({ show_loader_sidebar_modal: true });
                // Add the event listener to iframe
                let event_method = this.sidebar_iframe_component.current.addEventListener ? "addEventListener" : "attachEvent";
                let eventer = this.sidebar_iframe_component.current[event_method];
                let message_event = event_method === "attachEvent" ? "onmessage" : "message";
                eventer(message_event, (e) => {
                    if (e.data.if_action === 'user_profile_page_loaded') {
                        this.setState({ show_loader_sidebar_modal: false });
                    } else if (e.data.if_action === 'show_test_or_quiz_result') {
                        this.showResultsToggleModal();
                        let url = e.data.if_data;
                        // For quiz, the URL doesn't have backslash at the beginning. Hence optionally fixing it.
                        if (url[0] !== '/') { url = '/' + url };
                        this.setState({
                            show_result_iframe_url: BASE_URL + url,
                            show_loader_result_modal: true
                        });
                    } else if (['test_report_page_loaded', 'quiz_report_page_loaded'].includes(e.data.if_action)) {
                        this.setState({
                            hide_report_modal_header: false,
                            show_loader_result_modal: false
                        });
                    } else if (e.data.if_action === 'reattempt_test') {
                        this.showResultsToggleModal();
                        this.setState({
                            show_result_iframe_url: BASE_URL + e.data.if_data,
                            show_loader_result_modal: true,
                            hide_report_modal_header: true
                        });
                    } else if (e.data.if_action === 'test_start_link_page_loaded') {
                        this.setState({ show_loader_result_modal: false });
                    } else if (e.data.if_action === 'test_submitted_proceed_to_report') {
                        this.setState({ show_loader_result_modal: true });
                    } else if (e.data.if_action === 'test_exit') {
                        this.showResultsToggleModal();
                    }
                });
            }
        });
    }

    logoutFunctionality() {
        const cookies_to_remove = ['eg_user', 'eg_coi'];
        cookies_to_remove.map((cookie_name) => {
            document.cookie = `${cookie_name}= ; expires=Thu, 01 Jan 1970 00:00:00 UTC;`;
        });
        window.open(`${BASE_URL}/login?next=${IPHONE_HOME_URL}`, '_self');
    }

    render() {
        return (
            <div className="row">
                <Menu customBurgerIcon={<GiHamburgerMenu></GiHamburgerMenu>} className="col-12">
                    <div className="sidebar_pannel_container sidebar_top_container">
                        <img src={`${BASE_URL}${this.state.myprofile_data.profile_image}`} className="sidebar_profile_img" alt="profile_img"></img>
                        <div className="sidebar_top_text">{this.state.myprofile_data.name}</div>
                    </div>
                    <div className="sidebar_hr_line">.</div>
                    <div className="sidebar_pannel_container" onClick={() => this.generateSidebarUrlAndOpenModal("My Account")}>
                        <div className="sidebar_icons"><BsFillPersonFill></BsFillPersonFill></div>
                        <div className="sidebar_text"> My Account </div>
                    </div>
                    <div className="sidebar_pannel_container" onClick={() => this.generateSidebarUrlAndOpenModal("Attempted Tests And Quizzes")}>
                        <div className="sidebar_icons"><RiFileEditLine></RiFileEditLine></div>
                        <div className="sidebar_text"> Attempted Tests And Quizzes </div>
                    </div>
                    <div className="sidebar_pannel_container" onClick={() => this.generateSidebarUrlAndOpenModal("Order History")}>
                        <div className="sidebar_icons"><BsCardList></BsCardList></div>
                        <div className="sidebar_text"> Order History </div>
                    </div>
                    <div className="sidebar_pannel_container" onClick={() => this.logoutFunctionality()}>
                        <div className="sidebar_icons"><RiLogoutBoxRLine></RiLogoutBoxRLine></div>
                        <div className="sidebar_text"> Logout </div>
                    </div>
                    <Modal show={this.state.show_modal_result} fullscreen={true}>
                        {this.state.show_loader_result_modal ? <Loader /> : null}
                        {!this.state.hide_report_modal_header
                            ? <Modal.Header className="sidebar_modal_header"><MdArrowBackIosNew className="sidebar_back_arrow" onClick={() => this.showResultsToggleModal()}></MdArrowBackIosNew>My Performance</Modal.Header>
                            : null
                        }
                        <Modal.Body className="sidebar_modal_margin_bottom" style={{ padding: "0" }}>
                            <iframe src={this.state.show_result_iframe_url} title="iframe" style={{ display: "block", width: "100%", height: "100vh" }} ></iframe>
                        </Modal.Body>
                    </Modal>
                    <Modal show={this.state.show_modal_sidebar} fullscreen={true} onHide={() => this.sidebarToggleModal}>
                        {this.state.show_loader_sidebar_modal ? <Loader /> : null}
                        <Modal.Header className="sidebar_modal_header"><MdArrowBackIosNew className="sidebar_back_arrow" onClick={() => this.sidebarToggleModal()}></MdArrowBackIosNew>{this.state.sidebar_header_heading}</Modal.Header>
                        <Modal.Body className="sidebar_modal_margin_bottom" style={{ padding: "0" }}>
                            <iframe ref={this.sidebar_iframe_component} src={this.state.sidebar_iframe_url} title="iframe" style={{ display: "block", width: "100%", height: "100vh" }} ></iframe>
                        </Modal.Body>
                    </Modal>
                </Menu>
            </div>
        )
    }
}