import { Component, createRef } from 'react';
import styles from './Quizzes.module.css';
import { Modal } from 'react-bootstrap';
import MdArrowBackIosNew from '../../general_components/EGBackArrow';
import { BASE_URL, overflow_multiline_text_style } from '../../Constant';
import { Loader } from '../../general_components/loader/Loader';
import { randString, getIframeEventHandler } from '../../Constant';
import dateFormat from 'dateformat';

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
        // Report id will be 'null' when quiz not attempted and 'undefined' when user not logged in
        if (report_id === null || report_id === undefined) {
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
                const ev_sign = randString(); this.ref_quiz_app_iframe.current.setAttribute('ev_sign', ev_sign);
                getIframeEventHandler(this.ref_quiz_app_modal, this.ref_quiz_app_iframe, ev_sign, (e) => {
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

    extractDateMonthYear(quiz_str, mask) {
        // Regular expression to match date formats like '13/Aug/2024' or '13th Aug 2024'
        const date_match = quiz_str.match(/\((\d{2}(?:st|nd|rd|th)?[\/\s]\w{3}[\/\s]\d{4})\)/);
        // Remove the ordinal suffixes (st, nd, rd, th) and replace slashes (/) with spaces
        // Below line convert date into - '13 Aug 2024'
        const date_string = date_match[1].replace(/(st|nd|rd|th)/, '').replace(/\//g, ' ');
        return dateFormat(date_string, mask);
    }

    render() {
        return (
            <div className="row">
                <div className="col-12" style={{ display: this.props.quiz_insight.quizzes.length !== 0 ? 'block' : 'none' }} >
                    <div className={styles.quizzes_heading}>LATEST QUIZZES</div>
                    <div className="row ">
                        <div className="col-9 col-md-10 col-sm-10">
                            <div className={styles.quizzes_content}>Quickly assess yourself with a new quiz daily</div>
                        </div>
                        <div className="col-3 col-md-2 col-sm-2">
                            <div className={styles.view_all_quizzes} onClick={() => this.toggleModal()}> View all</div>
                        </div>
                    </div>
                    <div className='row'>
                        {this.props.quiz_insight.quizzes.filter((_, idx_quiz) => idx_quiz < 3).map((quiz, idx_quiz) => {
                            return (
                                <div className={`col-12 col-md-6 col-sm-6 p-md-2 p-sm-2`} key={`react_quiz_${idx_quiz}`} style={{ padding: '0px' }}>
                                    <div className={`row ${styles.quiz_card}`}>
                                        <div className="col-2 d-flex align-items-center flex-column justify-content-center pe-0">
                                            <div className='d-flex flex-column align-items-center flex-column justify-content-center h-auto' style={{ background: 'White', fontSize: '10px', padding: '5px 10px', borderRadius: '5px'}}>
                                                <div style={{ fontSize: '12px' }}><b>{this.extractDateMonthYear(quiz.name, 'mmm')}</b></div>
                                                <div style={{ color: '#B40000', fontSize: '14px' }}><b>{this.extractDateMonthYear(quiz.name, 'dd')}</b></div>
                                                <div style={{ fontSize: '11px' }}>{this.extractDateMonthYear(quiz.name, 'yyyy')}</div>
                                            </div>
                                        </div>
                                        <div className="col-8 col-md-7 col-sm-7 align-self-center pe-0">
                                            <div className={styles.quiz_name} style={overflow_multiline_text_style}>{quiz.name.split('(')[0].trim()}</div>
                                            <div className={styles.quiz_details}>{quiz.q_count} Questions | {quiz.marks} Marks | {Math.floor(`${quiz.duration}`) / 60} Mins</div>
                                            <div className="d-flex" >
                                                {JSON.parse(quiz.lang).map((lang_code, idx_lang) => {
                                                    return (
                                                        <div className={styles.quiz_lang_choice} key={`react_lang_${idx_quiz}_${idx_lang}`}>{this.props.language_json[parseInt(lang_code)].lang_code}</div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                        <div className="col-2 col-md-3 col-sm-3 d-flex align-items-center justify-content-end">
                                            <div>
                                                <button style={{ display: quiz.report_id === null || quiz.report_id === undefined ? 'block' : 'none' }} className={styles.start_results_quiz_button} onClick={() => this.quizStartAndResultsFunctionality(quiz.id, quiz.report_id)}>Start</button>
                                                <button style={{ display: quiz.report_id !== null && quiz.report_id !== undefined ? 'block' : 'none', padding: '6px 9px' }} className={styles.start_results_quiz_button} onClick={() => this.quizStartAndResultsFunctionality(quiz.id, quiz.report_id)}>Results</button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                    <Modal show={this.state.show_quiz_list_modal} fullscreen={true} >
                        <Modal.Header className={styles.quizzes_modal_header} style={{ display: 'inline' }}><MdArrowBackIosNew className={styles.back_arrow_quizzes} onClick={() => this.toggleModal()}></MdArrowBackIosNew> LATEST QUIZZES</Modal.Header>
                        <Modal.Body className={styles.modal_margin_bottom} style={{ paddingTop: "0", paddingBottom: '0' }}>
                        <div className="row">
                            {this.props.quiz_insight.quizzes.map((quiz, idx_quiz) => {
                                return (
                                    <div className={`col-md-6 col-sm-6 p-md-2 p-sm-2`} key={`react_quiz_screen_${idx_quiz}`} style={{ padding: '0px' }}>
                                        <div className={`row ${styles.quiz_card}`}>
                                            <div className="col-2 d-flex align-items-center flex-column justify-content-center pe-0">
                                                <div className='d-flex flex-column align-items-center flex-column justify-content-center h-auto' style={{ background: 'White', fontSize: '10px', padding: '5px 10px', borderRadius: '5px'}}>
                                                    <div style={{ fontSize: '12px' }}><b>{this.extractDateMonthYear(quiz.name, 'mmm')}</b></div>
                                                    <div style={{ color: '#B40000', fontSize: '14px' }}><b>{this.extractDateMonthYear(quiz.name, 'dd')}</b></div>
                                                    <div style={{ fontSize: '11px' }}>{this.extractDateMonthYear(quiz.name, 'yyyy')}</div>
                                                </div>
                                            </div>
                                            <div className="col-8 col-md-7 col-sm-7 align-self-center pe-0">
                                                <div className={styles.quiz_name} style={overflow_multiline_text_style}>{quiz.name.split('(')[0].trim()}</div>
                                                <div className={styles.quiz_details}>{quiz.q_count} Questions | {quiz.marks} Marks | {Math.floor(`${quiz.duration}`) / 60} Mins</div>
                                                <div className="d-flex">
                                                    {JSON.parse(quiz.lang).map((lang_code, idx_lang) => {
                                                        return (
                                                            <div className={styles.quiz_lang_choice} key={`react_lang_${idx_quiz}_${idx_lang}`}>{this.props.language_json[parseInt(lang_code)].lang_code}</div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                            <div className="col-2 col-md-3 col-sm-3 d-flex align-items-center justify-content-end">
                                                <div>
                                                    <button style={{ display: quiz.report_id === null || quiz.report_id === undefined ? 'block' : 'none' }} className={styles.start_results_quiz_button} onClick={() => this.quizStartAndResultsFunctionality(quiz.id, quiz.report_id)}>Start</button>
                                                    <button style={{ display: quiz.report_id !== null && quiz.report_id !== undefined ? 'block' : 'none', padding: '6px 9px' }} className={styles.start_results_quiz_button} onClick={() => this.quizStartAndResultsFunctionality(quiz.id, quiz.report_id)}>Results</button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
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