import { Component, createRef } from 'react';
import { Modal } from 'react-bootstrap';
import MdArrowBackIosNew from '../general_components/EGBackArrow';
import { Loader } from '../general_components/loader/Loader';
import styles from './L2Page.module.css'
import { getIframeEventHandler, randString } from '../Constant';

export default class TestQuizOrReportModal extends Component {
    constructor(props) {
        super(props);

        this.state = {
            show_modal: false,
            show_loader: false,
            hide_report_page_header: true,
        };

        this.ref_modal = createRef();
        this.ref_iframe = createRef();
    }

    hideModalOrOpenHomepage() {
        if (this.props.mweb_page === 'test_or_quiz_app') {
            window.redirectToPassedURLOrOpenL2AsPerCOICookie(null, true);
        }
        this.props.hideTestAppModal();
        if (this.props.refreshQuizzesData) this.props.refreshQuizzesData();
    }

    toggleModal() {
        this.setState({ show_modal: !this.state.show_modal }, () => {
            if (this.state.show_modal) {
                // Show loader as the modal is opened
                this.setState({ show_loader: true });
                // Add the event listener to iframe
                const ev_sign = randString(); this.ref_iframe.current.setAttribute('ev_sign', ev_sign);
                getIframeEventHandler(this.ref_modal, this.ref_iframe, ev_sign, (e) => {
                    // Event based actions
                    if (['test_start_link_page_loaded', 'quiz_application_loaded'].includes(e.data.if_action)) {
                        // There is a reason why we are calling it "test_start_link_page_loaded" instead of "test_application_loaded".
                        // Its because clicking on start test link, a user can land on multiple pages depending on the sites configuration.
                        this.setState({ show_loader: false });
                    } else if (e.data.if_action === 'test_submitted_proceed_to_report') {
                        this.setState({ show_loader: true });
                    } else if (['test_report_page_loaded', 'quiz_report_page_loaded'].includes(e.data.if_action)) {
                        this.setState({
                            show_loader: false,
                            hide_report_page_header: false
                        });
                    } else if (e.data.if_action === 'test_exit') {
                        // If opened from URL then open homepage if user exits the test else hide
                        this.hideModalOrOpenHomepage();
                    } else if (e.data.if_action === 'contact_administrator') {
                        // Send message to Swift to open the mail app
                        let msg_wv = {
                            'wv_action': 'open_branding_offer_url',
                            'wv_data': `mailto:${e.data.if_data}`
                        }
                        window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                        this.hideModalOrOpenHomepage();
                    } else if (e.data.if_action === 'open_quiz_report') {
                        this.setState({ show_loader: true });
                    } else if (e.data.if_action === "unauthorized_back_button_clicked") {
                        this.toggleModal();
                    }
                });
            } else {
                /*
                    1. Its important to set the associated state values of the modal back to original when modal is closed. Otherwise next time when modal will open, old state values can create issues.
                    2. Currently if you remove below line, immediate side-effect will come for cases when test is getting re-attempted, then header of report page will start to show inside test application.
                    3. Open homepage if redirected from URL
                */
                this.setState({
                    hide_report_page_header: true
                });
                this.hideModalOrOpenHomepage();
            }
        });
    }

    componentDidMount() {
        this.toggleModal();
    }

    render() {
        console.log("testquizreportmodal renders");
        return (
            <Modal ref={this.ref_modal} show={this.state.show_modal} fullscreen={true}>
                {this.state.show_loader ? <Loader /> : null}
                <Modal.Header className={styles.report_page_header} style={{ display: this.state.hide_report_page_header ? 'none' : 'block' }}><MdArrowBackIosNew className={styles.back_arrow} onClick={() => this.toggleModal()}></MdArrowBackIosNew> {this.props.translate('courses.sidebar.my_performance')} </Modal.Header>
                <Modal.Body style={{ padding: "0", height: "100%" }}>
                    <iframe ref={this.ref_iframe} src={this.props.iframe_url} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} ></iframe>
                </Modal.Body>
            </Modal>
        )
    }
}