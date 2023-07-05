import { Component, createRef } from 'react';
import { egAPICall, BASE_URL, setCookie, getCookie, banner_styles, error_dialog_button } from '../../../Constant';
import { Loader } from '../../../general_components/loader/Loader';
import { Card, Modal } from 'react-bootstrap';
import video_completed from './assets/video-completed-check.svg'
import CartPage from '../../cart_page/cart_page';
import styles from './VideoListScreenBase.module.css';
import VideoListImages from './VideoListImages';

export default class VideosListScreenBase extends Component {
    constructor(props) {
        super(props);

        this.state = {
            api_call_data_loading: false,
            show_loader_video_player: false,
            show_video_player_error_dialog: null,
            video_player_url: null,
            iframe_url_cart_page: null,
            video_thumbnail_loader: {},
            vc_play_resume_cookie_data: this.getLatestVideoPlayDataFromCookies()
        };
        this.ref_cart_page = createRef();
    }

    async handleVideoClick(video_id, is_video_free, video_duration) {
        // Show video if it is free to play or user purchase the video course package
        if (is_video_free || this.props.video_course_api_response.video_course_details[7]) {
            // To show the loader
            this.setState({ api_call_data_loading: true });
            // Getting cookie key to fetch the 'start_time' if available
            let current_video_cookie_key_name = this.getCookieJSONVideoKeyName(this.props.video_course_api_response.video_course_details[0], video_id);
            let start_time = this.getLatestVideoPlayDataFromCookies()[current_video_cookie_key_name];
            let opt_req_parameters = {
                data: {
                    'action': 'get_video_course_selected_video_play_url',
                    'course_id': this.props.video_course_api_response.video_course_details[0],
                    'video_id': video_id
                },
                method: 'POST'
            };
            // Get url of video player
            let url = '/api/v1/android/generic_handler';
            let resp = await egAPICall(url, null, null, opt_req_parameters);
            // Set video URL
            this.setState({
                video_player_url: resp.result.data
            }, () => {
                // Extracting query parameter data from video url.
                const api_response_data = JSON.parse(atob(new URLSearchParams(this.state.video_player_url.split('?')[1]).get('digest')));
                // If multi_temp_links_ds is not available and video is of webm format then will show the alert modal and return.
                if (api_response_data.multi_temp_links_ds === undefined && api_response_data.container_format === 'webm') {
                    let conversion_waiting_time = (Math.ceil(video_duration / 3600) + 2) + ' hrs';
                    // Open the 'webm' alert modal while video getting converted to 'mp4' format
                    this.setState({
                        show_video_player_error_dialog: <>{'We are optimizing your video for a better experience.'}<br />{`Please try again after ${conversion_waiting_time}.`}</>,
                        api_call_data_loading: false
                    });
                    return;
                }
                let video_url = api_response_data.temp_link;
                // If multi quality DS available, then will play the video in 2nd highest quality and also that means video has been converted into mp4.
                // Here we are assigning the video url of that quality.
                if (api_response_data.multi_temp_links_ds !== undefined) {
                    video_url = api_response_data.multi_temp_links_ds[api_response_data.multi_temp_links_ds.length - 2][1];
                }
                // Sending msg to Swift to play video.
                let msg_wv = {
                    'wv_action': 'open_video_player',
                    'wv_data': JSON.stringify({
                        "video_url": video_url,
                        "start_time": start_time !== undefined && video_duration - start_time[0] > 4 && video_duration !== start_time[0] ? start_time[0] : 0,
                        "video_id": video_id,
                        "course_id": this.props.video_course_api_response.video_course_details[0]
                    })
                }
                window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                // Global function called from Swift to store start_time of video in cookie and hide the loader.
                window.videoPlayerClosed = (data) => {
                    let video_data = JSON.parse(data);
                    let play_resume_cookie_value = getCookie('eg_vc_play_resume');
                    if (play_resume_cookie_value !== null) {
                        play_resume_cookie_value = JSON.parse(atob(play_resume_cookie_value));
                    } else {
                        play_resume_cookie_value = {};
                    }
                    // Storing start time of the video.
                    play_resume_cookie_value[this.getCookieJSONVideoKeyName(video_data.course_id, video_data.video_id)] = video_data.start_time;
                    // Set the cookie for storing video player start time.
                    // Cookie value is set as json object - {<cousre_id>_<video_id>: start_time}.
                    setCookie('eg_vc_play_resume', btoa(JSON.stringify(play_resume_cookie_value)));
                    this.setState({
                        vc_play_resume_cookie_data: this.getLatestVideoPlayDataFromCookies(),
                        api_call_data_loading: false
                    });
                }
            });
        } else {
            // If video is not free then open the cart page
            this.setState({ iframe_url_cart_page: BASE_URL + `/cart/exam_package/0?vdco_id=${this.props.video_course_api_response.video_course_details[0]}` }, () => {
                this.ref_cart_page.current.cartPageToggleModal();
            });
        }
    }

    refreshVideoListScreen = () => {
        this.setState({ api_call_data_loading: true });
        this.props.refreshParentResponseState(() => {
            this.setState({ api_call_data_loading: false });
        });
    }

    videoThumbnailLoad(video_id) {
        this.setState({
            video_thumbnail_loader: {
                ...this.state.video_thumbnail_loader,
                [video_id]: false
            }
        });
    }

    getCookieJSONVideoKeyName(video_course_id, video_id) {
        return `${video_course_id}_${video_id}`;
    }

    getLatestVideoPlayDataFromCookies() {
        // This function is called in constructor so that data will persist even after refresh
        let currently_relevant_videos_data = {}, play_resume_cookie_value = getCookie('eg_vc_play_resume');
        if (play_resume_cookie_value !== null) {
            play_resume_cookie_value = JSON.parse(atob(play_resume_cookie_value));
            // Keep only those keys which are relevant to current course/folder
            this.props.video_course_api_response.video_course_details[6].filter(video_ds => video_ds[6] === this.props.folder_id).forEach((data) => {
                let key = this.getCookieJSONVideoKeyName(this.props.video_course_api_response.video_course_details[0], data[0]);
                if (key in play_resume_cookie_value) {
                    // Setting the video completion percent based on the resume time stored in cookie
                    let completed_video_percent, player_time = play_resume_cookie_value[key];
                    if (player_time === -1) {
                        completed_video_percent = 0;
                    } else if (player_time === 0) {
                        completed_video_percent = 100;
                    } else {
                        completed_video_percent = Math.ceil((player_time / data[2]) * 100);
                    }
                    currently_relevant_videos_data[key] = [player_time, completed_video_percent];
                }
            });
        }
        return currently_relevant_videos_data;
    }

    render() {
        return (
            <div>
                {this.state.api_call_data_loading
                    ? <Loader />
                    : null
                }
                <div>
                    <div className='row'>
                        <div className='col-12'>
                            <img src={`${BASE_URL}${this.props.video_course_api_response.video_course_details[3]}`} style={banner_styles} alt="course banner" />
                            <div className={styles.video_module_info}>
                                <h6 style={{ fontWeight: '520', fontSize: '0.85em' }}>Module Completed</h6>
                                <span style={{ color: '#995229', fontWeight: '520', fontSize: '0.85em' }}>{Object.values(this.state.vc_play_resume_cookie_data).filter(node => node[1] === 100).length}/{this.props.video_course_api_response.video_course_details[6].filter(video_ds => video_ds[6] === this.props.folder_id).length}</span>
                            </div>
                        </div>
                    </div>
                    <div style={{ margin: '3.5% 3%' }}>
                        {this.props.video_course_api_response.video_course_details[6].filter(video_ds => video_ds[6] === this.props.folder_id).map((data) => {
                            return (
                                <Card className={styles.video_list_card} key={data[0]} onClick={() => this.handleVideoClick(data[0], data[4], data[2])}>
                                    <Card.Body style={{ padding: '0rem' }}>
                                        <div className="row">
                                            <div className={`col-3  ${styles.video_list_card_img_container}`}>
                                                <VideoListImages video_thumbnail={data[3]} vc_cookie_value={this.state.vc_play_resume_cookie_data[this.getCookieJSONVideoKeyName(this.props.video_course_api_response.video_course_details[0], data[0])]} show_play_button={this.props.video_course_api_response.video_course_details[7] || data[4]} />
                                            </div>
                                            <div className="col-7" style={{ margin: 'auto 0' }}>
                                                <div className="row">
                                                    <span className={`col-12 ${styles.video_list_card_section}`} style={{ fontWeight: '500', fontSize: '0.9em' }}>{data[1]}</span>
                                                </div>
                                                <div className="row">
                                                    <span className={`col-12 ${styles.video_list_card_section}`} style={{ fontSize: '0.75em', color: '#995229', marginTop: '-2%' }}>{(Math.ceil(data[2] / 60)) > 1 ? `${Math.ceil(data[2] / 60)} mins` : `${Math.ceil(data[2] / 60)} min`}</span>
                                                </div>
                                                {(data[4] || this.props.video_course_api_response.video_course_details[7])
                                                    ? <div>
                                                        <div className="row">
                                                            <span >
                                                                <div style={{ backgroundColor: '#c5c5c5a6' }}>
                                                                    <div style={{ width: this.state.vc_play_resume_cookie_data[`${this.props.video_course_api_response.video_course_details[0]}_${data[0]}`] !== undefined ? `${this.state.vc_play_resume_cookie_data[`${this.props.video_course_api_response.video_course_details[0]}_${data[0]}`][1]}%` : '0%', height: '2px', backgroundColor: '#bd122d' }} />
                                                                </div>
                                                            </span>
                                                        </div>
                                                        <div className="row">
                                                            {(this.state.vc_play_resume_cookie_data[`${this.props.video_course_api_response.video_course_details[0]}_${data[0]}`] !== undefined) && (this.state.vc_play_resume_cookie_data[`${this.props.video_course_api_response.video_course_details[0]}_${data[0]}`][1] === 100)
                                                                ? <span className={`col-12 ${styles.video_list_card_section}`} style={{ fontSize: '0.8em', color: '#4a4440', display: 'flex' }}>
                                                                    <img src={video_completed} alt='video-completed'></img>
                                                                    <span style={{ marginLeft: '4px' }}>Completed</span>
                                                                </span>
                                                                : <span className={`col-12 ${styles.video_list_card_section}`} style={{ fontSize: '0.8em', color: '#4a4440' }}>
                                                                    {this.state.vc_play_resume_cookie_data[`${this.props.video_course_api_response.video_course_details[0]}_${data[0]}`] !== undefined
                                                                        ? this.state.vc_play_resume_cookie_data[`${this.props.video_course_api_response.video_course_details[0]}_${data[0]}`][1]
                                                                        : 0}
                                                                    % Completed
                                                                </span>
                                                            }
                                                        </div>
                                                    </div>
                                                    : null}
                                            </div>
                                        </div>
                                    </Card.Body>
                                </Card>
                            )
                        })}
                    </div>
                </div>
                <Modal show={this.state.show_video_player_error_dialog !== null} centered={true}>
                    <Modal.Body style={{ textAlign: 'center' }}>{this.state.show_video_player_error_dialog}</Modal.Body>
                    <Modal.Footer style={{ padding: '0.4rem', justifyContent: 'center' }}>
                        <button style={error_dialog_button} onClick={() => { this.setState({ show_video_player_error_dialog: null }) }}>OK</button>
                    </Modal.Footer>
                </Modal>
                {this.state.iframe_url_cart_page ? <CartPage ref={this.ref_cart_page} iframe_url_cart_page={this.state.iframe_url_cart_page} paymentSuccessCallback={this.refreshVideoListScreen} /> : null}
            </div>
        )
    }
}