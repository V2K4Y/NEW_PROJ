import { Component } from 'react';
import { egAPICall, BASE_URL, custom_modal_styles } from '../../../Constant';
import { Loader } from '../../../general_components/loader/Loader';
import { Card, Modal } from 'react-bootstrap';
import { MdArrowBackIosNew } from "react-icons/md";
import VideoCourseBanner from './VideoCourseBanners';
import styles from './VideoCoursesScreen.module.css';
import video_arrow from '../../../assests/video_arrow.svg';
import VideosListScreenBase from '../video_list_section/VideoListScreenBase';
import VideoParentScreenBase from '../video_parent_folder/VideoParentScreenBase';

export default class VideoCoursesScreen extends Component {
    constructor(props) {
        super(props);

        this.state = {
            video_courses_data: [],
            video_course_api_response: null,
            api_call_data_loading: false,
            show_next_modal: false
        };
        // The only point of adding "l2_id" and "video_course_id" as class variable is to help prevent repeated API calls during consecutive opening
        this.l2_id = null; this.video_course_id = null;
    }

    async load(l2_id, video_course_ids_array, tabSwitchPostReady) {
        /* 
        1. We have kept the name of argument "tabSwitchPostReady" like that, instead of "callback" because its exclusively getting used for callback, after tab switching.
           Same convention has also been followed for other functions defined in L2Page.js like "updateTestTabIframeUrl" or "apiCallForQuizAndTests".
        2. Also if data is already available for the L2, then this function avoids doing API call.
        */
       if (this.l2_id === l2_id && this.state.video_courses_data.length > 0) { 
            tabSwitchPostReady();
            return;
        }
        // Show loader
        this.l2_id = l2_id;
        // Get data of video courses and update state "video_courses_data"
        let opt_req_parameters = {
            data: {
                'action': 'get_video_course_details_for_multi_course_dashboard_ui',
                'course_ids': JSON.stringify(video_course_ids_array)
            },
            method: 'POST',
        };
        let url = '/api/v1/android/generic_handler';
        let resp = await egAPICall(url, null, null, opt_req_parameters);
        this.setState({
            video_courses_data: resp.result.data
        }, () => {
            tabSwitchPostReady();
        });
    }

    updateVideoCourseDataInState = (callback) => {
        // Get data of video courses
        let url = `/api/v2/cart/exam_package/0?vdco_id=${this.video_course_id}`;
        egAPICall(url, (eg_this, resp) => {
            if (resp.status) {
                eg_this.setState({
                    video_course_api_response: resp.result.data
                }, () => {
                    if (callback !== null) { callback(); }
                });
            }
        }, this);
    }

    toggleNextModal = (video_course_id) => {
        // Close the modal and return if "show_next_modal" was called when modal was already open
        if (this.state.show_next_modal) {
            this.setState({
                show_next_modal: false,
            });
            return;
        }
        // Checking sameness of "video_course_id" will prevent extra API call when the same video course is being opened twice consecutively
        if (this.video_course_id === video_course_id) {
            this.setState({
                show_next_modal: true
            });
            return;
        }
        this.video_course_id = video_course_id;
        this.setState({ api_call_data_loading: true });
        this.updateVideoCourseDataInState(() => {
            this.setState({
                show_next_modal: true
            });
        });
    }

    render() {
        return (
            <div className="row">
                {this.state.api_call_data_loading
                    ? <Loader />
                    : null
                }
                {this.state.video_courses_data.length > 0
                    ? <div className="col-12">
                        <VideoCourseBanner video_banner_data={this.state.video_courses_data} videoBannerClickHandler={this.toggleNextModal} />
                        <div style={{ margin: '0% 3%' }} >
                            {this.state.video_courses_data.map((data) => {
                                return (
                                    <Card className={styles.video_course_cards} key={data[0]} onClick={() => { this.toggleNextModal(data[0]) }}>
                                        <Card.Body style={{ padding: '0.4rem' }}>
                                            <div className="row">
                                                <div className={`col-3 ${styles.video_course_cards_img_container}`}>
                                                    <img className={styles.video_course_cards_img} loading='lazy' src={`${BASE_URL}${data[2]}`} alt='course-img'></img>
                                                </div>
                                                <div className="col-7" style={{ margin: 'auto 0' }}>
                                                    <div className="row">
                                                        <span className={`col-12 ${styles.video_course_cards_section}`} style={{ fontWeight: '500', fontSize: '0.9em' }}>{data[1]}</span>
                                                    </div>
                                                    <div className="row">
                                                        <span className={`col-12 ${styles.video_course_cards_section}`} style={{ color: '#9f1d1d', fontWeight: '400', fontSize: '0.85em' }}>{data[3]} Videos</span>
                                                    </div>
                                                </div>
                                                <div className="col-2 m-auto">
                                                    <img style={{ width: '95%' }} src={video_arrow} alt='video-arrow'></img>
                                                </div>
                                            </div>
                                        </Card.Body>
                                    </Card>
                                )
                            })}
                        </div>
                    </div>
                    : null
                }
                {this.state.video_course_api_response !== null
                    ? <Modal show={this.state.show_next_modal} fullscreen={true} onEntered={() => { this.setState({ api_call_data_loading: false }) }}>
                        <Modal.Header style={{ justifyContent: 'unset' }}>
                            <MdArrowBackIosNew onClick={() => this.toggleNextModal(null)}></MdArrowBackIosNew>
                            <div style={{ marginLeft: '3%', fontWeight: '600' }}>{this.state.video_course_api_response.video_course_details[1]}</div>
                        </Modal.Header>
                        <Modal.Body style={custom_modal_styles.modal_body}>
                            {(this.state.video_course_api_response.folder_details !== undefined)
                                ? <VideoParentScreenBase refreshParentResponseState={this.updateVideoCourseDataInState} video_course_api_response={this.state.video_course_api_response} />
                                : <VideosListScreenBase refreshParentResponseState={this.updateVideoCourseDataInState} video_course_api_response={this.state.video_course_api_response} folder_id={null} />
                            }
                        </Modal.Body>
                    </Modal>
                    : null
                }
            </div>
        )
    }
}