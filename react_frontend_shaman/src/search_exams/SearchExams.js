import { Component, createRef } from 'react';
import styles from './SearchExams.module.css';
import { Card, Modal } from 'react-bootstrap';
import { egAPICall, BASE_URL, getCourseOrExamKeyword } from '../Constant';
import MdArrowBackIosNew from '../general_components/EGBackArrow';
import { IoMdClose } from "react-icons/io";
import search_exam from './blank_search_exam.svg';
import ErrorHandling from '../general_components/ErrorHandling';
import CardImages from '../general_components/CardImage';

export default class SearchExams extends Component {
    constructor(props) {
        super(props)

        this.state = {
            search_text: '',
            searched_exam_data: [],
            selected_l2_id: null,
            selected_l2_name: null,
            show_api_call_error_msg: null,
            modal_body_search_text: `${this.props.translate('courses.search_exam.start_search')} ${this.props.translate(`courses.course_or_exam_keyword.${getCourseOrExamKeyword()}`)}`
        };
        this.input_element = createRef();
    }

    errorStateHandler = (error_msg = null, return_error_msg = false) => {
        // It will either set/reset the error message state or return the error message based on the arguments it received.
        if (return_error_msg) { return this.state.show_api_call_error_msg; }
        this.setState({ show_api_call_error_msg: error_msg });
    }

    handleInputChange(event) {
        // Will be called each and every time whenever search input changes.
        // Reset the l2 id and name state if not null. This is required to hide the 'Start preparing' button. It's a case when user already selected the exam and then start searching for other exam.
        if (this.state.selected_l2_id !== null && this.state.selected_l2_name !== null) {
            this.setState({
                selected_l2_id: null,
                selected_l2_name: null
            });
        }
        // Here we are first checking whether the input field is empty or not. If empty then reset the 'search_text'.
        if (event.target.value !== '') {
            this.setState({
                search_text: event.target.value
            }, async () => {
                // We will call the api and show the searched results only when the entered string length is 3 or greater.
                if (this.state.search_text.length >= 3) {
                    let opt_req_parameters = {
                        data: JSON.stringify({
                            'keyword': this.state.search_text
                        }),
                        method: 'POST'
                    }
                    // API call for exams search
                    let url = '/api/v1/ecatalog/examajaxsearch';
                    let resp = await egAPICall(url, null, null, opt_req_parameters, null, false);
                    if (resp.status) {
                        // Filter the L2 exams as response also includes L1 exam data
                        this.setState({ searched_exam_data: resp.result.data.filter((data) => data.url.split("/")[1].includes("tests")) }, () => {
                            // If string not matched with any exam, then we will update the text accordingly.
                            if (this.state.searched_exam_data.length === 0) {
                                this.setState({ modal_body_search_text: `${this.props.translate('courses.search_exam.exam_not_found_part1')} ${this.props.translate(`courses.course_or_exam_keyword.${getCourseOrExamKeyword(true)}`)} ${this.props.translate('courses.search_exam.exam_not_found_part2')}` });
                            }
                        })
                    } else {
                        // To show the error message.
                        this.errorStateHandler(resp.msg);
                    }
                } else {
                    // Here we are again setting the default text because in case when user entered the string which didn't get matched and after that entered some other text, then message of the body should also gets update.
                    this.setState({ modal_body_search_text: `${this.props.translate('courses.search_exam.start_search')} ${this.props.translate(`courses.course_or_exam_keyword.${getCourseOrExamKeyword()}`)}` });
                }
            });
        } else {
            // Reset 'search_text'.
            this.setState({ search_text: '' });
        }
    }

    clearInputText() {
        // Will be called when cross button is clicked to reset the state.
        this.setState({
            search_text: '',
            searched_exam_data: [],
            selected_l2_id: null,
            selected_l2_name: null
        });
    }

    toggleL2Exams = (l2_id, l2_name) => {
        // Called when exam is selected to set the l2 id and name.
        this.setState({
            selected_l2_id: l2_id,
            selected_l2_name: l2_name
        });
    }

    async openL2Page() {
        // Open the L2 page
        await this.props.openL2PageCommonScreen1Screen2(this.state.selected_l2_id, this.state.selected_l2_name);
        // Close the current modal
        this.props.showHideSearchModal(false)
    }

    componentDidMount() {
        // To focus the search input element as soon as thhis component rendered.
        if (this.input_element.current) {
            this.input_element.current.focus();
        }
    }

    render() {
        return (
            <>
                <Modal show={true} fullscreen={true}>
                    <Modal.Header className={styles.search_header} style={{ justifyContent: 'unset', borderEndStartRadius: this.state.searched_exam_data.length !== 0 ? '0px' : '28px' }}>
                        <MdArrowBackIosNew onClick={() => this.props.showHideSearchModal(false)} />
                        <input id="search_exam" ref={this.input_element} type='search' placeholder={`${this.props.translate('courses.search_exam.search')} ${this.props.translate(`courses.course_or_exam_keyword.${getCourseOrExamKeyword()}`)} (ex. SSC CGL)`} style={{ width: '100%', outline: 'none', border: 'none', backgroundColor: '#ffffff' }} onChange={(e) => this.handleInputChange(e)} value={this.state.search_text} />
                        {this.state.search_text !== '' ? <IoMdClose onClick={() => this.clearInputText()} style={{ width: '25px', height: '25px', opacity: '0.6' }} /> : null}
                    </Modal.Header>
                    <Modal.Body>
                        {this.state.searched_exam_data.length !== 0
                            ? this.state.searched_exam_data.map((data, idx) => {
                                return (
                                    <Card className={styles.search_data_cards} key={`l2_exams${idx}`} onClick={() => this.toggleL2Exams(parseInt(data.url.split('/')[2]), data.name)}>
                                        <Card.Body>
                                            <div className="row m-0">
                                                <div className={`col-2 col-md-1 col-sm-1 m-auto ${styles.search_data_cards_img_container}`} style={{ border: this.state.selected_l2_id === parseInt(data.url.split('/')[2]) && this.state.selected_l2_name === data.name ? '1px solid red' : '1px solid #897c7c' }}>
                                                    <CardImages image_src={`${BASE_URL}${data.image_url}`} />
                                                </div>
                                                <div className="col-10 col-md-11 col-sm-11 d-flex align-items-center">
                                                    <div className={styles.search_data_cards_examname} style={{ fontWeight: this.state.selected_l2_id === parseInt(data.url.split('/')[2]) && this.state.selected_l2_name === data.name ? '600' : '' }}>{data.name}</div>
                                                </div>
                                            </div>
                                        </Card.Body>
                                    </Card>
                                )
                            })
                            : <div className='h-100 d-flex'>
                                <div className='m-auto'>
                                    <img src={search_exam} alt="search_exam" />
                                    <div className='text-center' style={{ fontWeight: '600' }}>{this.state.modal_body_search_text}</div>
                                </div>
                            </div>
                        }
                    </Modal.Body>
                    {this.state.selected_l2_id !== null
                        ? <div className={`d-flex justify-content-center ${styles.select_exams_button_container}`}>
                            <button className={styles.select_exams_button} onClick={() => this.openL2Page()}>
                                {this.props.translate('courses.search_exam.start_preparing')} {this.state.selected_l2_name}
                            </button>
                        </div>
                        : null
                    }
                </Modal>
                {this.state.show_api_call_error_msg !== null
                    ? <ErrorHandling errorStateHandler={this.errorStateHandler} />
                    : null
                }
            </>
        )
    }
}