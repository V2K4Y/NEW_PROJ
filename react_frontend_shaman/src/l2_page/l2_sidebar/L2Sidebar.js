import { Component, createRef } from 'react';
import { slide as Menu } from 'react-burger-menu';
import './L2Sidebar.css';
import { GiHamburgerMenu } from 'react-icons/gi';
import { BsFillPersonFill, BsCardList } from 'react-icons/bs';
import { RiLogoutBoxRLine, RiFileEditLine } from 'react-icons/ri';
import { MdArrowBackIosNew } from "react-icons/md";
import { egAPICall, BASE_URL, IPHONE_HOME_URL } from '../../Constant';
import { Modal } from 'react-bootstrap';

export default class L2Sidebar extends Component {
    constructor(props) {
        super(props)

        this.state = {
            myprofile_data: [],
            show: false,
            sidebar_iframe_url: "",
            sidebar_header_heading: "",
            hide_sidebar_modal_header: false,
            hide_report_page_header: true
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

    generateSidebarUrlAndOpenModal(id) {
        let url = BASE_URL;
        let heading = ""
        if (id === "my_account") {
            url += `/my_profile?bottom_tab_class_identifier=TSfbLink_Maccount&open_activity_argument=my_account&bottom_nav_ng_click_handler=getCitiesStates`;
            heading = "My Account"
        } else if (id === "attempted_tests") {
            url += `/my_profile?bottom_tab_class_identifier=TSfbLink_MAttempted&open_activity_argument=TS_AttemptTests`;
            heading = "Attempted Tests"
        } else {
            url += `/my_profile?bottom_tab_class_identifier=TSfbLink_Mpackages&open_activity_argument=package_info&bottom_nav_ng_click_handler=getUserTransactions`;
            heading = "Order History"
        }

        // Update the state "sidebar_iframe_url"
        this.setState({
            sidebar_iframe_url: url,
            sidebar_header_heading: heading
        });

        // Open the modal
        this.sidebarToggleModal();
    }

    historyBackButton() {
        let msg_parent = {
            'if_action': 'go_back_in_history'
        }
        this.sidebar_iframe_component.current.contentWindow.postMessage(msg_parent, "*");
        this.setState({
            hide_sidebar_modal_header: false,
            hide_report_page_header: true
        });

    }

    sidebarToggleModal() {
        this.setState({
            show: !this.state.show,
        }, () => {
            if (this.state.show) {
                // Add the event listener to iframe
                let event_method = this.sidebar_iframe_component.current.addEventListener ? "addEventListener" : "attachEvent";
                let eventer = this.sidebar_iframe_component.current[event_method];
                let message_event = event_method === "attachEvent" ? "onmessage" : "message";
                eventer(message_event, (e) => {
                    if (e.data.if_action === 'show_attempted_test_results') {
                        this.setState({
                            hide_sidebar_modal_header: true,
                            hide_report_page_header: false
                        });
                    }
                });
            }
        });
    }

    logoutFunctionality() {
        window.confirm("Do you really want to logout");
        document.cookie = "eg_user= ; expires=Thu, 01 Jan 1970 00:00:00 UTC;";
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
                    <div className="sidebar_pannel_container" onClick={() => this.generateSidebarUrlAndOpenModal("my_account")}>
                        <div className="sidebar_icons"><BsFillPersonFill></BsFillPersonFill></div>
                        <div className="sidebar_text"> My Account </div>
                    </div>
                    <div className="sidebar_pannel_container" onClick={() => this.generateSidebarUrlAndOpenModal("attempted_tests")}>
                        <div className="sidebar_icons"><RiFileEditLine></RiFileEditLine></div>
                        <div className="sidebar_text"> Attempted Tests </div>
                    </div>
                    <div className="sidebar_pannel_container" onClick={() => this.generateSidebarUrlAndOpenModal()}>
                        <div className="sidebar_icons"><BsCardList></BsCardList></div>
                        <div className="sidebar_text"> Order History </div>
                    </div>
                    <div className="sidebar_pannel_container" onClick={() => this.logoutFunctionality()}>
                        <div className="sidebar_icons"><RiLogoutBoxRLine></RiLogoutBoxRLine></div>
                        <div className="sidebar_text"> Logout </div>
                    </div>
                    <Modal show={this.state.show} fullscreen={true} onHide={() => this.sidebarToggleModal}>
                        <Modal.Header style={{ display: this.state.hide_sidebar_modal_header ? 'none' : 'block' }} className="sidebar_modal_header"><MdArrowBackIosNew className="sidebar_back_arrow" onClick={() => this.sidebarToggleModal()}></MdArrowBackIosNew>{this.state.sidebar_header_heading}</Modal.Header>
                        <Modal.Header style={{ display: this.state.hide_report_page_header ? 'none' : 'block' }} className="sidebar_modal_header"><MdArrowBackIosNew className="sidebar_back_arrow" onClick={() => this.historyBackButton()}></MdArrowBackIosNew>My Permormance</Modal.Header>
                        <Modal.Body className="sidebar_modal_margin_bottom" style={{ padding: "0" }}>
                            <iframe ref={this.sidebar_iframe_component} src={this.state.sidebar_iframe_url} title="iframe" style={{ display: "block", width: "100%", height: "100vh" }} ></iframe>
                        </Modal.Body>
                    </Modal>
                </Menu>
            </div>
        )
    }
}