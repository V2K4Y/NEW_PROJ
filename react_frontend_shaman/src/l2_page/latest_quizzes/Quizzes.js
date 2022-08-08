import { Component } from 'react';
import styles from './Quizzes.module.css';
import { Modal } from 'react-bootstrap';
import { MdArrowBackIosNew } from "react-icons/md";
import { BASE_URL } from '../../Constant';

export class Quizzes extends Component {
    constructor(props) {
        super(props)

        this.state = {
            show: false,
        }
    }
  
    quizOpenFunctionality = (quiz_id, report_id) => {
        if(report_id === null) {
            window.open(`${BASE_URL}/quizapp/${quiz_id}`, '_self');
        } else {
            window.open(`${BASE_URL}/quiz_report/${report_id}`, '_self');
        }
    }

    toggleModal() {
        this.setState({ show: !this.state.show });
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
                                    <div style={{ display: "flex" }}>
                                        {JSON.parse(quiz.lang).map((lang_code, idx_lang) => {
                                            return (
                                                <div className={styles.quiz_lang_choice} key={`react_lang_${idx_quiz}_${idx_lang}`}>{this.props.quiz_insight.language_json[parseInt(lang_code)].symbol}</div>
                                            );
                                        })}
                                    </div>
                                    <div>
                                        <button style={{ display: quiz.report_id === null ? 'block' : 'none' }} className={styles.start_quiz_button} onClick={() => this.quizOpenFunctionality(quiz.id, quiz.report_id)}>Start Quiz</button>
                                        <button style={{ display: quiz.report_id !== null ? 'block' : 'none' }} className={styles.results_quiz_button} onClick={() => this.quizOpenFunctionality(quiz.id, quiz.report_id)}>Results</button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                    <Modal show={this.state.show} fullscreen={true} onHide={() => this.toggleModal}>
                        <Modal.Header className={styles.quizzes_modal_header}><MdArrowBackIosNew className={styles.back_arrow_quizzes} onClick={() => this.toggleModal()}></MdArrowBackIosNew> LATEST QUIZZES</Modal.Header>
                        <Modal.Body className={styles.modal_margin_bottom} style={{ padding: "0" }}>
                            {this.props.quiz_insight.quizzes.map((quiz, idx_quiz) => {
                                return (
                                    <div className={`row ${styles.quiz_card}`} key={`react_quiz_screen_${idx_quiz}`}>
                                    <div className="col-8">
                                        <div className={styles.quiz_name}>{quiz.name}</div>
                                        <div className={styles.quiz_details}>{quiz.q_count} Questions | {quiz.marks} Marks | {Math.floor(`${quiz.duration}`) / 60} Mins</div>
                                    </div>
                                    <div className="col-4">
                                        <div style={{ display: "flex" }}>
                                            {JSON.parse(quiz.lang).map((lang_code, idx_lang) => {
                                                return (
                                                    <div className={styles.quiz_lang_choice} key={`react_lang_${idx_quiz}_${idx_lang}`}>{this.props.quiz_insight.language_json[parseInt(lang_code)].symbol}</div>
                                                );
                                            })}
                                        </div>
                                        <div>
                                            <button style={{ display: quiz.report_id === null ? 'block' : 'none' }} className={styles.start_quiz_button} onClick={() => this.quizOpenFunctionality(quiz.id, quiz.report_id)}>Start Quiz</button>
                                            <button style={{ display: quiz.report_id !== null ? 'block' : 'none' }} className={styles.results_quiz_button} onClick={() => this.quizOpenFunctionality(quiz.id, quiz.report_id)}>Results</button>
                                        </div>
                                    </div>
                                </div>
                                );
                            })}
                        </Modal.Body>
                    </Modal>
                </div>
            </div>
        )
    }
}

export default Quizzes