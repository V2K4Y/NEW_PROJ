import { Component, createRef } from 'react'
import { egAPICall, BASE_URL } from '../../../Constant';
import { Loader } from '../../../general_components/loader/Loader';
import { Card, Modal } from 'react-bootstrap';
import { MdArrowBackIosNew } from "react-icons/md";
import VideoBanner from './VideoBanners';
import styles from './VideoCourseScreen.module.css';
import video_arrow from '../../../assests/video_arrow.svg';
import VideosListScreenBase from '../video_list_section/VideoListScreenBase';

export default class VideoCourseScreen extends Component {
    constructor(props) {
        super(props);

        this.state = {
            video_courses_data: [],
            video_course_title: null,
            api_call_data_loading: false,
            show_modal_videos_screen: false
        }
        this.l2_id = null;
        this.ref_video_list_screen_base = createRef();
    }

    toggleModalVideosScreen = (video_course_id, video_course_title = null) => {
        this.setState({ show_modal_videos_screen: !this.state.show_modal_videos_screen, video_course_title: video_course_title }, () => {
            if (this.state.show_modal_videos_screen && video_course_id !== null) {
                this.ref_video_list_screen_base.current.load(video_course_id);
            }
        });
    }

    async load(l2_id, video_course_ids_array) {
        // If data is already available for the L2, then API call can be avoided
        if (this.l2_id === l2_id && this.state.video_courses_data.length > 0) { return; }
        // Show loader
        this.l2_id = l2_id;
        this.setState({ api_call_data_loading: true });
        // Get data of video courses and update state "video_courses_data"
        let opt_req_parameters = {
            data: {
                'action': 'get_video_course_details_for_multi_course_dashboard_ui',
                'course_ids': JSON.stringify(video_course_ids_array)
            },
            method: 'POST',
        }
        let url = '/api/v1/android/generic_handler';
        let resp = await egAPICall(url, null, null, opt_req_parameters);
        this.setState({
            video_courses_data: resp.result.data,
            api_call_data_loading: false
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
                        <VideoBanner video_banner_data={this.state.video_courses_data} videoBannerClickHandler={this.toggleModalVideosScreen}/>
                        <div style={{ margin: '3%' }} >
                            {this.state.video_courses_data.map((data) => {
                                return (
                                    <Card className={styles.video_course_cards} key={data[0]} onClick={() => {this.toggleModalVideosScreen(data[0], data[1])}}>
                                        <Card.Body style={{ padding: '0.5rem' }}>
                                            <div className="row">
                                                <div className={`col-3 ${styles.video_course_cards_img_container}`}>
                                                    <img className={`text-center ${styles.video_course_cards_img}`} loading='lazy' src={`${BASE_URL}${data[2]}`} alt='course-img'></img>
                                                </div>
                                                <div className="col-7 d-flex align-items-center">
                                                    <div className="row">
                                                        <div className="row">
                                                            <span className={`col-12 ${styles.video_course_cards_section}`} style={{ fontWeight: '500', fontSize: '0.9em' }}>{data[1]}</span>
                                                        </div>
                                                        <div className="row">
                                                            <span className={`col-12 ${styles.video_course_cards_section}`} style={{ color: '#9f1d1d', fontWeight: '400', fontSize: '0.85em' }}>{data[3]} Videos</span>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="col-2 m-auto">
                                                    <img style={{ width: '90%' }} src={video_arrow} alt='video-arrow' ></img>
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
                <Modal show={this.state.show_modal_videos_screen} fullscreen={true}>
                    <Modal.Header style={{ justifyContent: 'unset' }}>
                        <MdArrowBackIosNew onClick={() => this.toggleModalVideosScreen(null)}></MdArrowBackIosNew>
                        <div style={{ marginLeft: '3%', fontWeight: '600' }}>{this.state.video_course_title}</div>
                    </Modal.Header>
                    <Modal.Body style={{ padding: "0", overflowX: 'hidden' }}>
                        <VideosListScreenBase ref={this.ref_video_list_screen_base}/>
                    </Modal.Body>
                </Modal>
            </div>
        )
    }
}                 