import { Component, createRef } from 'react';
import styles from './HeaderL2.module.css';
import { RiArrowDownSLine } from 'react-icons/ri';
import { IoNotificationsOutline } from 'react-icons/io5';
import { AiOutlineHome } from "react-icons/ai";
import { Modal } from 'react-bootstrap';
import { BASE_URL, custom_modal_styles, getIframeEventHandler, isIosMwebOpened, randString } from '../Constant';
import { Loader } from '../general_components/loader/Loader';
import Coi from '../course_of_interest/Coi';
import Sidebar from './l2_sidebar/L2Sidebar'
import MdArrowBackIosNew from '../general_components/EGBackArrow';

export class HeaderL2 extends Component {
    constructor(props) {
        super(props)
        this.state = {
            show_modal_classroom_assistance_schedule_exams: false,
            show_loader_classroom_assistance_schedule_exams: false
        };
        this.coi_ref = createRef();
        this.ref_iframe_classroom_assistance_schedule_exam = createRef();
        this.ref_modal_classroom_assistance_schedule_exam = createRef();
    }

    openCoiPage() {
        this.coi_ref.current.toggleModal();
    }

    showClassroomAssistanceScheduledExams() {
        // To show the scheduled exams.
        this.setState({
            show_modal_classroom_assistance_schedule_exams: true,
            show_loader_classroom_assistance_schedule_exams: true
        }, () => {
            // Set iframe event listener
            const ev_sign = randString(); this.ref_iframe_classroom_assistance_schedule_exam.current.setAttribute('ev_sign', ev_sign);
            getIframeEventHandler(this.ref_modal_classroom_assistance_schedule_exam, this.ref_iframe_classroom_assistance_schedule_exam, ev_sign, async (e) => {
                if (e.data.if_action === 'page_loaded_scheduled_exams') {
                    // Hide the loader when page is loaded.
                    this.setState({ show_loader_classroom_assistance_schedule_exams: false });
                } else if (e.data.if_action === 'test_attempt_link_clicked') {
                    // Open the test.
                    let test_url_iphone = `${BASE_URL}/testapp/${e.data.if_data}`;
                    this.props.testAppToggleModal(test_url_iphone);
                }
            })
        });
    }

    openHomepage() {
        // If key is present then execute the back functionality else open the URL
        if (sessionStorage.getItem('is_homepage_visited')) {
            window.history.back();
        } else {
            window.open(BASE_URL, '_self');
        }
    }

    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <div className={`d-flex ${styles.l2_header}`}>
                        <Sidebar pageWrapId={'page-wrap'} outerContainerId={'outer-container'} toggleLoginModal={this.props.toggleLoginModal} toggleL2Modal={this.props.toggleL2Modal} app_features_data={this.props.app_features_data} user_data={this.props.user_data} app_data={this.props.app_data} classroom_assistance_schedule_test_count={this.props.classroom_assistance_schedule_test_count} testAppToggleModal={this.props.testAppToggleModal}/>
                        <div onClick={() => this.openCoiPage()} className={styles.l2_name}> {this.props.l2_name} <RiArrowDownSLine className={styles.down_arrow}></RiArrowDownSLine> </div>
                        {!isIosMwebOpened()
                            ? this.props.app_features_data.active_classroom_assistant && this.props.user_data.email !== null && this.props.classroom_assistance_schedule_test_count
                                ? <div className='d-flex' style={{ marginRight: '10px' }} onClick={() => this.showClassroomAssistanceScheduledExams()}>
                                    <div className='m-auto' style={{ width: '1.5em', height: '1.5em', position: 'relative' }}>
                                        <IoNotificationsOutline style={{ fontSize: '1.45em', margin: 'auto' }} />
                                        <span className={styles.classroom_assistance_schedule_test_count}>{this.props.classroom_assistance_schedule_test_count}</span>
                                    </div>
                                </div>
                                : null
                            : <div className='d-flex' style={{ marginRight: '10px' }} onClick={() => this.openHomepage()}>
                                <div className='m-auto' style={{ width: '1.5em', height: '1.5em' }}>
                                    <AiOutlineHome style={{ fontSize: '1.4em' }} />
                                </div>
                            </div>
                        }
                    </div>
                    <Coi ref={this.coi_ref} toggleL2Modal={this.props.toggleL2Modal} l2_id={this.props.l2_id} user_data={this.props.user_data}></Coi>
                </div>
                <Modal show={this.state.show_modal_classroom_assistance_schedule_exams} fullscreen={true} ref={this.ref_modal_classroom_assistance_schedule_exam}>
                    {this.state.show_loader_classroom_assistance_schedule_exams ? <Loader /> : null}
                    <Modal.Header className={styles.classroom_assistance_modal_header}>
                        <MdArrowBackIosNew className={styles.classroom_assistance_back_arrow} onClick={() => this.setState({ show_modal_classroom_assistance_schedule_exams: false })}></MdArrowBackIosNew>
                        <span>Scheduled Exams</span>
                    </Modal.Header>
                    <Modal.Body style={custom_modal_styles.modal_body}>
                        <iframe src={`${BASE_URL}/my_profile?bottom_tab_class_identifier=TSfbLink_upExam&open_activity_argument=Upcoming_exam&bottom_nav_ng_click_handler=getSchedule&old_mweb_page=1`} ref={this.ref_iframe_classroom_assistance_schedule_exam} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} />
                    </Modal.Body>
                </Modal>
            </div>
        )
    }
}

export default HeaderL2