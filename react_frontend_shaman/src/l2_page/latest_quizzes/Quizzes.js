import { Component, createRef } from 'react';
import styles from './Quizzes.module.css';
import { Modal } from 'react-bootstrap';
import { MdArrowBackIosNew } from "react-icons/md";
import { BASE_URL } from '../../Constant';
import { Loader } from '../../general_components/loader/Loader';
import { randString } from '../../Constant';

export default class Quizzes extends Component {
    constructor(props) {
        super(props)

        this.state = {
            show_quiz_list_modal: false,
            show_quiz_app_modal: false,
            iframe_url_quiz_app: null,
            hide_report_header: true,
            show_quiz_app_loader: false
        }
        this.ref_quiz_app_iframe = createRef();
        this.ref_quiz_app_modal = createRef();
    }

    quizStartAndResultsFunctionality = (quiz_id, report_id) => {
        let url = BASE_URL;
        if (report_id === null) {
            url += `/quizapp/${quiz_id}`;
            this.setState({ hide_report_header: true });
        } else {
            url += `/quiz_report/${report_id}`;
            this.setState({ hide_report_header: false });
        }
        this.setState({ iframe_url_quiz_app: url });
        this.quizStartAndResultsModal();
    }

    toggleModal() {
        this.setState({ show_quiz_list_modal: !this.state.show_quiz_list_modal });
    }

    quizStartAndResultsModal() {
        this.setState({
            show_quiz_app_modal: !this.state.show_quiz_app_modal,
        }, () => {
            if (this.state.show_quiz_app_modal) {
                // Show loader as the modal is opened
                this.setState({ show_quiz_app_loader: true });

                // Add the event listener to iframe when modal is being opened so that when user navigates to report page, header can be made visible
                let event_method = this.ref_quiz_app_iframe.current.addEventListener ? "addEventListener" : "attachEvent";
                let eventer = this.ref_quiz_app_iframe.current[event_method];
                let message_event = event_method === "attachEvent" ? "onmessage" : "message";
                const ev_sign = randString(); this.ref_quiz_app_iframe.current.setAttribute('ev_sign', ev_sign);
                eventer(message_event, (e) => {
                    // Listen to events only when its the top modal to prevent any side-effects
                    if (!this.ref_quiz_app_modal.current.isTopModal()) {
                        return;
                    }
                    // Reject if the event listener's signature doesn't match the current iframe. It's important because even though iframe is getting removed from DOM when the modal is closed
                    // its event listener isn't. Hence multiple listeners become active after consecutive modal open/close, and we need to ignore the ones not associated with the current modal.
                    if (ev_sign !== this.ref_quiz_app_iframe.current.getAttribute('ev_sign')) {
                        return;
                    }
                    if (e.data.if_action === 'quiz_application_loaded') {
                        this.setState({ show_quiz_app_loader: false });
                    } else if (e.data.if_action === 'open_quiz_report') {
                        this.setState({
                            show_quiz_app_loader: true
                        });
                    } else if (e.data.if_action === 'quiz_report_page_loaded') {
                        this.setState({
                            hide_report_header: false,
                            show_quiz_app_loader: false
                        });
                    }
                });
            } else {
                // Control here implies that modal is getting closed. Currently this will only happen when user goes back from report to L2 page.
                // Therefore we are re-updating the UI.
                this.props.refreshQuizzesData();
            }
        });
    }

    render() {
        return (
            <div className="row">
                <div className="col-12" style={{ display: this.props.quiz_insight.quizzes.length !== 0 ? 'block' : 'none' }} >
                    <div className={styles.quizzes_heading}>LATEST QUIZZES</div>
                    <div className="row ">
                        <div className="col-9">
                            <div className={styles.quizzes_content}>Quizzes assess yourself with daily new quizzes</div>
                        </div>
                        <div className="col-3">
                            <div className={styles.view_all_quizzes} onClick={() => this.toggleModal()}> View all</div>
                        </div>
                    </div>
                    {this.props.quiz_insight.quizzes.filter((_, idx_quiz) => idx_quiz < 3).map((quiz, idx_quiz) => {
                        return (
                            <div className={`row ${styles.quiz_card}`} key={`react_quiz_${idx_quiz}`}>
                                <div className="col-8">
                                    <div className={styles.quiz_name}>{quiz.name}</div>
                                    <div className={styles.quiz_details}>{quiz.q_count} Questions | {quiz.marks} Marks | {Math.floor(`${quiz.duration}`) / 60} Mins</div>
                                </div>
                                <div className="col-4">
                                    <div className="d-flex justify-content-center" >
                                        {JSON.parse(quiz.lang).map((lang_code, idx_lang) => {
                                            return (
                                                <div className={styles.quiz_lang_choice} key={`react_lang_${idx_quiz}_${idx_lang}`}>{this.props.quiz_insight.language_json[parseInt(lang_code)].symbol}</div>
                                            );
                                        })}
                                    </div>
                                    <div>
                                        <button style={{ display: quiz.report_id === null ? 'block' : 'none' }} className={styles.start_quiz_button} onClick={() => this.quizStartAndResultsFunctionality(quiz.id, quiz.report_id)}>Start Quiz</button>
                                        <button style={{ display: quiz.report_id !== null ? 'block' : 'none' }} className={styles.results_quiz_button} onClick={() => this.quizStartAndResultsFunctionality(quiz.id, quiz.report_id)}>Results</button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                    <Modal show={this.state.show_quiz_list_modal} fullscreen={true} >
                        <Modal.Header className={styles.quizzes_modal_header} style={{ display: 'inline' }}><MdArrowBackIosNew className={styles.back_arrow_quizzes} onClick={() => this.toggleModal()}></MdArrowBackIosNew> LATEST QUIZZES</Modal.Header>
                        <Modal.Body className={styles.modal_margin_bottom} style={{ paddingTop: "0" }}>
                            {this.props.quiz_insight.quizzes.map((quiz, idx_quiz) => {
                                return (
                                    <div className={`row ${styles.quiz_card}`} key={`react_quiz_screen_${idx_quiz}`}>
                                        <div className="col-8">
                                            <div className={styles.quiz_name}>{quiz.name}</div>
                                            <div className={styles.quiz_details}>{quiz.q_count} Questions | {quiz.marks} Marks | {Math.floor(`${quiz.duration}`) / 60} Mins</div>
                                        </div>
                                        <div className="col-4">
                                            <div className="d-flex justify-content-center">
                                                {JSON.parse(quiz.lang).map((lang_code, idx_lang) => {
                                                    return (
                                                        <div className={styles.quiz_lang_choice} key={`react_lang_${idx_quiz}_${idx_lang}`}>{this.props.quiz_insight.language_json[parseInt(lang_code)].symbol}</div>
                                                    );
                                                })}
                                            </div>
                                            <div>
                                                <button style={{ display: quiz.report_id === null ? 'block' : 'none' }} className={styles.start_quiz_button} onClick={() => this.quizStartAndResultsFunctionality(quiz.id, quiz.report_id)}>Start Quiz</button>
                                                <button style={{ display: quiz.report_id !== null ? 'block' : 'none' }} className={styles.results_quiz_button} onClick={() => this.quizStartAndResultsFunctionality(quiz.id, quiz.report_id)}>Results</button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </Modal.Body>
                    </Modal>
                    <Modal ref={this.ref_quiz_app_modal} show={this.state.show_quiz_app_modal} fullscreen={true}>
                        {this.state.show_quiz_app_loader ? <Loader /> : null}
                        <Modal.Header style={{ display: this.state.hide_report_header ? 'none' : 'block' }} className={styles.quizzes_modal_header}><MdArrowBackIosNew className={styles.back_arrow_quizzes} onClick={() => this.quizStartAndResultsModal()}></MdArrowBackIosNew> My performance </Modal.Header>
                        <Modal.Body className={styles.modal_margin_bottom} style={{ padding: "0", height: "100%" }}>
                            <iframe ref={this.ref_quiz_app_iframe} src={this.state.iframe_url_quiz_app} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} ></iframe>
                        </Modal.Body>
                    </Modal>
                </div>
            </div>
        )
    }
}