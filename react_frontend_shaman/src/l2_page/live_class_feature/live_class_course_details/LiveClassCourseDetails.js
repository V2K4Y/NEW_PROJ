import { Component, createRef } from 'react';
import { BASE_URL, egAPICall, overflow_multiline_text_style, error_dialog_button, fetchVideoData, getCookie, randString, getIframeEventHandler, downloadData, isAppUpdatedToLatestVersion, getDownloadedData, joinZoomMeeting, addCommaInPrice, getL2IdAndNameFromCOICookie, getL2CourseAndItemNameForDownload, formatDate } from '../../../Constant';
import { Modal } from 'react-bootstrap';
import $ from 'jquery';
import { MdOutlineExpandMore, MdOutlineExpandLess } from "react-icons/md";
import { Loader } from '../../../general_components/loader/Loader';
import styles from './LiveClassCourseDetails.module.css';
import LiveClassUnpurchasedCourseScreen from './unpurchased_courses/LiveClassUnpurchasedCourseScreen';
import LiveClassPurchasedCourseScreen from './purchased_courses/LiveClassPurchasedCourseScreen';
import CartPage from '../../cart_page/cart_page';
import MdArrowBackIosNew from '../../../general_components/EGBackArrow';
import CardImages from '../../../general_components/CardImage';
import ErrorHandling from '../../../general_components/ErrorHandling';
import PWAJoinLiveClassModal from '../live_class_courses/PWAJoinLiveClassModal';

export default class LiveClassCourseDetails extends Component {
    constructor(props) {
        super(props);

        this.state = {
            api_call_data_loading: false,
            show_expand_collapse_arrow: false,
            live_class_unpurchased_course_details: [],
            live_class_purchased_course_details: null,
            live_class_selected_course_data: [],
            iframe_url_cart_page: null,
            show_loader_video_player: false,
            show_modal_video_player: false,
            show_video_player_error_dialog: null,
            video_player_url: null,
            show_api_call_error_msg: null,
            loader_text: null,
            downloaded_videos_data: [],
            pwa_join_live_class_url: null
        };
        this.description_collapsed_height = "3rem";
        this.description_max_height = this.description_collapsed_height;
        this.course_data = null;
        this.ref_course_description = createRef();
        this.ref_cart_page = createRef();
        this.ref_iframe_video_player = createRef();
        this.ref_modal_video_player = createRef();
        this.cookie_for_iphone_version_4 = getCookie('eg_version_4');
    }

    postLoadCallback(course_data_not_cached = false) {
        // When cousre data is not coming from cache, we need to reset the existing states of the component and do fresh calculations.
        if (course_data_not_cached) {
            this.description_max_height = $(this.ref_course_description.current).height();
            this.setState({ show_expand_collapse_arrow: false });
        }
        // To set the height of description and show expand/collapse button accordingly
        if (this.description_max_height > 48) {
            $(this.ref_course_description.current).css("height", this.description_collapsed_height);
            this.setState({
                is_text_expanded: false,
                show_expand_collapse_arrow: true
            });
        }
    }

    /*
        DS of 'course_data'-
            0 - course_id
            1 - course_name
            2 - course_description
            3 - language_code
            4 - course_logo_desktop
            5 - course_logo_mobile
            6 - current_price
            7 - original_price
            8 - course_start_date
            9 - course_end_date
            10 - live_class_course_purchased
            11 - is_demo_available
            12 - total_classes
            13 - free_classes
    */

    async load() {
        // Set selected course data
        this.setState({
            live_class_selected_course_data: this.props.course_data
        });
        this.course_data = this.props.course_data;
        if (isAppUpdatedToLatestVersion(5.7)) {
            // Get the downloaded data.
            this.updateDownloadedData();
        }
        if (this.props.course_data[10]) {
            await this.updatePurchasedData();
        } else {
            await this.updateUnPurchasedData();
        }
    }

    updateDownloadedData = () => {
        // Get the downloaded data.
        getDownloadedData('live_class_recording_ds', this.course_data[0], (downloaded_videos_data) => {
            this.setState({ downloaded_videos_data: downloaded_videos_data });
        })
    }

    updateUnPurchasedData = async () => {
        // API call for unpurchased course
        let url = `/api/v2/cart/exam_package/0?lcco_id=${this.course_data[0]}`;
        let resp = await egAPICall(url, null, null, {}, null, true, true, 1);
        this.setState({
            live_class_unpurchased_course_details: resp.result.data.live_class_course_details
        }, () => {
            this.postLoadCallback(true);
        });
    }

    updatePurchasedData = async () => {
        // API call for the purchased course
        let opt_req_parameters = {
            data: {
                'action': 'get_scheduled_classes_in_course',
                'course_id': this.course_data[0]
            },
            method: 'POST'
        };
        let url = '/api/v2/android/generic_handler';
        let resp = await egAPICall(url, null, null, opt_req_parameters, null, true, true, 1);
        this.setState({
            live_class_purchased_course_details: resp.result.data
        }, () => {
            this.postLoadCallback(true);
        });
    }

    expandCollapseDescriptionText() {
        // To expand and collapse the description text and adding animation to it
        this.setState({
            is_text_expanded: !this.state.is_text_expanded
        }, () => {
            if (this.state.is_text_expanded) {
                $(this.ref_course_description.current).animate({ height: this.description_max_height }, 500);
            } else {
                $(this.ref_course_description.current).animate({ height: this.description_collapsed_height }, 500);
            }
        });
    }

    getZoomSDKCredentials = async (zoom_meeting_id, zoom_meeting_password, live_class_schedule_id) => {
        // API call for zoom sdk credentials
        joinZoomMeeting(zoom_meeting_id, zoom_meeting_password, live_class_schedule_id, this.props.username, (error_msg) => {
            this.errorStateHandler(error_msg);
        }, (join_lcco_url) => {
            this.setState({ pwa_join_live_class_url: `${BASE_URL}${join_lcco_url}`});
        });
    }

    buyCourse = () => {
        this.setState({ iframe_url_cart_page: BASE_URL + `/cart/exam_package/0?lcco_id=${this.course_data[0]}&l2_id=${getL2IdAndNameFromCOICookie()[0]}` }, () => {
            this.ref_cart_page.current.cartPageToggleModal();
        });
    }

    playVideo = async (live_class_schedule_id = null, video_duration = null) => {
        // Function which will get called to play demo or recorded video
        const openVideoPlayer = (video_url, video_duration) => {
            fetchVideoData(video_url, () => {
                // Currently we don't get video duration for demo video. Until API support is not ready we can't handle it.
                if (video_duration === null) {
                    this.setState({
                        show_video_player_error_dialog: "Support for WebM demo video is coming soon."
                    });
                    return;
                }
                // Open the 'webm' alert modal while video getting converted to 'mp4' format and hide the loader
                this.setState({
                    show_video_player_error_dialog: <>{'We are optimizing your video for a better experience.'}<br />{`Please try again after ${(Math.ceil(video_duration / 3600) + 2) + ' hrs'}.`}</>,
                    api_call_data_loading: false
                });
            })
            // Global function called from Swift to hide the loader.
            window.videoPlayerClosed = (data) => {
                // This function receives either data as 0 or json string. So, if data is not 0 and is not of number type, then it implies the success case.
                if (!data && !isNaN(data)) {
                    this.errorStateHandler("An error occurred while playing the live class recording.");
                }
                this.setState({ api_call_data_loading: false });
            }
        }

        if (this.cookie_for_iphone_version_4 !== null && isAppUpdatedToLatestVersion(6.4) && Object.keys(this.state.downloaded_videos_data).includes(`${live_class_schedule_id}`)) {
            // If video is downloaded then play the downloaded video
            openVideoPlayer(this.state.downloaded_videos_data[live_class_schedule_id][1], video_duration);
            return;
        }

        /* 
        We are checking the version cookie for the time being new update has not been pushed 
        to all the apps, so that old app will not break when we release this version.
        */
        if (this.cookie_for_iphone_version_4 !== null) {
            // To show loader
            this.setState({ api_call_data_loading: true });
        } else {
            // Change the screen orientation to landscape when clicked on video
            let msg_wv = {
                'wv_action': 'change_screen_orientation',
                'wv_data': 'landscape'
            }
            window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
            // To show the video player loader and modal
            this.setState({
                show_loader_video_player: true,
                show_modal_video_player: true
            });
        }
        let opt_req_parameters;
        if (live_class_schedule_id !== null) {
            // For recorded video
            opt_req_parameters = {
                data: {
                    'action': 'get_dropbox_recorded_video_play_url',
                    'live_class_schedule_id': live_class_schedule_id
                },
                method: 'POST'
            };
        } else {
            // For demo video
            opt_req_parameters = {
                data: {
                    'action': 'get_live_class_course_dropbox_demo_video_play_url',
                    'course_id': this.course_data[0]
                },
                method: 'POST'
            };
        }
        // Get url of video
        let url = '/api/v2/android/generic_handler';
        // Hiding global loader as of now as it's loader is not getting hide when api call completes instead relies on the swift callback function
        let resp = await egAPICall(url, null, null, opt_req_parameters, null, false);
        // Set video URL so that modal will show
        if (resp.status) {
            this.setState({
                video_player_url: resp.result.data
            }, () => {
                if (this.cookie_for_iphone_version_4 !== null) {
                    openVideoPlayer(this.state.video_player_url, video_duration);
                } else {
                    // Set iframe event listener
                    const ev_sign = randString(); this.ref_iframe_video_player.current.setAttribute('ev_sign', ev_sign);
                    getIframeEventHandler(this.ref_modal_video_player, this.ref_iframe_video_player, ev_sign, async (e) => {
                        if (e.data.if_action === 'close_video_player') {
                            // Change the screen orientation back to portrait when video closed
                            let msg_wv = {
                                'wv_action': 'change_screen_orientation',
                                'wv_data': 'portrait'
                            }
                            window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                            this.setState({
                                video_player_url: null,
                                show_modal_video_player: false,
                                show_loader_video_player: false
                            });
                        } else if (e.data.if_action === 'video_playing') {
                            // In some cases video player gets loaded but took some milliseconds in start playing and in that interval, 'JS player' gets visible
                            // So delay of 2 seconds will hide the 'JS Player' behind loader
                            setTimeout(() => {
                                this.setState({
                                    show_loader_video_player: false
                                });
                            }, 2000)
                        } else if (e.data.if_action === 'webm_video_format') {
                            // Currently we don't get video duration for demo video. Until API support is not ready we can't handle it.
                            if (video_duration === null) {
                                this.setState({
                                    show_video_player_error_dialog: "Support for WebM demo video is coming soon."
                                });
                                return;
                            }
                            let conversion_waiting_time = (Math.ceil(video_duration / 3600) + 2) + ' hrs';
                            // Open the 'webm' alert modal while video getting converted to 'mp4' format
                            this.setState({
                                show_video_player_error_dialog: <>{'We are optimizing your video for a better experience.'}<br />{`Please try again after ${conversion_waiting_time}.`}</>
                            });
                        }
                    });
                }
            });
        } else {
            // Hide loader and show error message.
            this.errorStateHandler(resp.msg);
            if (this.cookie_for_iphone_version_4 !== null) {
                this.setState({ api_call_data_loading: false });
            } else {
                this.setState({
                    show_loader_video_player: false,
                    show_modal_video_player: false
                });
            }
        }
    }

    downloadRecordedVideo = async (live_class_schedule_id, live_class_schedule_name, video_duration, download_completed_callback, updateDownloadPercent, updateProgressBarState, override_function_definition_to_resume_download = false) => {
        /*
            1. This function is invoked in two scenarios:
                (i) When the user taps the download icon.
                (ii) When the user returns to the screen and the download is still in progress.
            
            2. The 'override_function_definition_to_resume_download' parameter indicates the context in which the function is called.
                - If true, it means the function is being called to resume an ongoing download and we need to override the global window functions defined in Constant.js.
        */
        let opt_req_parameters = {
            data: {
                'action': 'get_dropbox_recorded_video_play_url',
                'request_for_download': 'download_live_class_recording',
                'live_class_schedule_id': live_class_schedule_id
            },
            method: 'POST'
        };
        let url = '/api/v2/android/generic_handler';
        // Hiding global loader as of now as it's loader is not getting hide when api call completes instead relies on the swift callback function
        let resp = await egAPICall(url, null, null, opt_req_parameters, null, false);
        if (resp.status) {
            const download_video_api_response = JSON.parse(atob(new URLSearchParams(new URL(resp.result.data).search).get('digest')));
            let download_video_url = download_video_api_response.temp_link;
            // If multi_temp_links_ds is not available and video is of webm format then show the alert modal and return.
            if (download_video_api_response.multi_temp_links_ds === undefined && download_video_api_response.container_format === 'webm') {
                this.errorStateHandler(<>{'We are optimizing your video for a better experience.'}<br />{`Please try again after ${(Math.ceil(video_duration / 3600) + 2) + ' hrs'}.`}</>);
                updateProgressBarState(false);
                return;
            }
            // If multi quality DS available, then will download the video in 2nd highest quality.
            // Here we are assigning the video url of that quality.
            if ('multi_temp_links_ds' in download_video_api_response) {
                // If multi-quality is available for videos then 2nd highest quality will be used
                if (download_video_api_response.multi_temp_links_ds.length > 1) {
                    download_video_url = download_video_api_response.multi_temp_links_ds[download_video_api_response.multi_temp_links_ds.length - 2][1];
                } else {
                    download_video_url = download_video_api_response.multi_temp_links_ds[0][1];
                }
            }
            // It will return the array containing [l2_name, course_name, download_item_name]
            // If app is updated, then it will return the encoded values to prevent any invalid string character error
            const download_data_name_list = getL2CourseAndItemNameForDownload(`${download_video_api_response.l2_name}`, `${this.course_data[1]}`, `${live_class_schedule_name}`);
            // Message send to Swift to start the download and execute post download function.
            downloadData(download_video_api_response.l2_id, download_data_name_list[0], this.course_data[0], download_data_name_list[1], live_class_schedule_id, download_data_name_list[2], download_video_url, 'live_class_recording_ds', updateProgressBarState, this.errorStateHandler, download_completed_callback, updateDownloadPercent, null, null, override_function_definition_to_resume_download);
        } else {
            this.errorStateHandler(resp.msg);
            updateProgressBarState(false);
        }
    }

    errorStateHandler = (error_msg = null, return_error_msg = false) => {
        // It will either set/reset the error message state or return the error message based on the arguments it received.
        if (return_error_msg) { return this.state.show_api_call_error_msg; }
        this.setState({ show_api_call_error_msg: error_msg });
    }

    componentDidMount() {
        this.load();
    }

    render() {
        return (
            <>
                <Modal show={true} fullscreen={true}>
                    <Modal.Header style={{ padding: '0.8rem 0 0 0', flexDirection: 'column', alignItems: 'flex-start', border: '0' }}>
                        {this.state.api_call_data_loading
                            ? <Loader />
                            : null
                        }
                        <div className='row' style={{ width: '100%', margin: '0px', alignItems: 'center' }}>
                            <div className={`col-1 ps-0 pe-0 d-flex back_arrow ${styles.back_arrow}`}>
                                <MdArrowBackIosNew onClick={() => { this.props.hideCourseDetailsScreen() }} />
                            </div>
                            <div className={`col-2 col-md-1 col-sm-1 ${styles.live_class_course_img_container}`}>
                                <CardImages image_src={`${BASE_URL}${this.state.live_class_selected_course_data[5]}`} />
                            </div>
                            <div className='col-9 col-md-10 col-sm-10' style={{ lineHeight: '1.2' }}>
                                <div className={styles.live_class_course_name} style={overflow_multiline_text_style}>{this.state.live_class_selected_course_data[1]}</div>
                                {this.state.live_class_selected_course_data.length !== 0
                                    ? <span className={styles.langauge_batch_info}><b>{this.props.translate('courses.live_class.language')}:</b> {this.props.language_json[parseInt(this.state.live_class_selected_course_data[3])].fullname} | <b>{this.props.translate('courses.live_class.batch')}:</b> {formatDate(this.state.live_class_selected_course_data[8])} {this.props.translate('courses.live_class.to')} {formatDate(this.state.live_class_selected_course_data[9])}</span>
                                    : null
                                }
                            </div>
                        </div>
                    </Modal.Header>
                    <Modal.Body>
                        {this.state.live_class_selected_course_data.length !== 0
                            ? <div className='row' style={{ paddingTop: '5px', paddingBottom: '0.8em' }}>
                                <div style={{ padding: '0 10px' }}>
                                    <div ref={this.ref_course_description} style={{ overflow: 'hidden' }}><b>{this.props.translate('courses.live_class.description')}: </b>{JSON.parse(this.state.live_class_selected_course_data[2]).about}</div>
                                    {this.state.show_expand_collapse_arrow
                                        ? <div className='d-flex justify-content-center' onClick={() => { this.expandCollapseDescriptionText() }}>
                                            {this.state.is_text_expanded ? <MdOutlineExpandLess /> : <MdOutlineExpandMore />}
                                        </div>
                                        : null
                                    }
                                </div>
                            </div>
                            : null
                        }
                        {this.state.live_class_purchased_course_details !== null || this.state.live_class_unpurchased_course_details.length !== 0
                            ? this.state.live_class_selected_course_data[10]
                                ? <LiveClassPurchasedCourseScreen translate={this.props.translate} app_language={this.props.app_language} live_class_purchased_course_details={this.state.live_class_purchased_course_details} playVideo={this.playVideo} getZoomSDKCredentials={this.getZoomSDKCredentials} downloadRecordedVideo={this.downloadRecordedVideo} downloaded_videos_data={this.state.downloaded_videos_data} course_data={this.props.course_data} updateDownloadedData={this.updateDownloadedData} />
                                : <LiveClassUnpurchasedCourseScreen translate={this.props.translate} app_language={this.props.app_language} live_class_unpurchased_course_details={this.state.live_class_unpurchased_course_details} updateUnPurchasedData={this.updateUnPurchasedData} playVideo={this.playVideo} getZoomSDKCredentials={this.getZoomSDKCredentials} />
                            : null
                        }
                    </Modal.Body>
                    {!this.state.live_class_selected_course_data[10]
                        ? <Modal.Footer style={{ padding: '0rem', border: '0px' }}>
                            <div className={`row ${styles.unpurchased_course_footer}`}>
                                <div className={`col-6 ${styles.course_price_section}`}>
                                    <div style={{ margin: 'auto' }}>
                                        <div style={{ paddingTop: this.state.live_class_unpurchased_course_details[5] !== this.state.live_class_unpurchased_course_details[6] ? '6px' : '0px' }}>
                                            <div className={`d-inline-block ${styles.live_class_discount_price}`}>
                                                {addCommaInPrice(this.props.currency, Math.ceil(this.state.live_class_unpurchased_course_details[5]))}
                                            </div>
                                            {this.state.live_class_unpurchased_course_details[5] !== this.state.live_class_unpurchased_course_details[6]
                                                ? <div className={`d-inline-block ${styles.live_class_discount}`}>
                                                    {Math.ceil(((this.state.live_class_unpurchased_course_details[6] - this.state.live_class_unpurchased_course_details[5]) / this.state.live_class_unpurchased_course_details[6]) * 100)}% {this.props.translate('courses.live_class.off')}
                                                </div>
                                                : null
                                            }
                                        </div>
                                        {this.state.live_class_unpurchased_course_details[5] !== this.state.live_class_unpurchased_course_details[6]
                                            ? <div className={styles.live_class_original_price}><del>{addCommaInPrice(this.props.currency, Math.ceil(this.state.live_class_unpurchased_course_details[6]))}</del></div>
                                            : null
                                        }
                                    </div>
                                </div>
                                <div className={`col-6 ${styles.buy_now_button_section}`} onClick={this.buyCourse} >{this.props.translate('courses.live_class.buy_now')}</div>
                            </div>
                        </Modal.Footer>
                        : null
                    }
                </Modal>
                <Modal ref={this.ref_modal_video_player} show={this.state.show_modal_video_player} fullscreen={true}>
                    <Modal.Body style={{ padding: "0" }}>
                        {this.state.show_loader_video_player
                            ? <Loader />
                            : null
                        }
                        <iframe src={this.state.video_player_url} ref={this.ref_iframe_video_player} allow="fullscreen" title="iframe" style={{ display: "block", width: "100%", height: "100%" }} />
                    </Modal.Body>
                </Modal>
                <Modal show={this.state.show_video_player_error_dialog !== null} centered={true}>
                    <Modal.Body style={{ textAlign: 'center' }}>{this.state.show_video_player_error_dialog}</Modal.Body>
                    <Modal.Footer style={{ padding: '0.4rem', justifyContent: 'center' }}>
                        <button style={error_dialog_button} onClick={() => { this.setState({ show_video_player_error_dialog: null }) }}>OK</button>
                    </Modal.Footer>
                </Modal>
                {this.state.iframe_url_cart_page ? <CartPage translate={this.props.translate} ref={this.ref_cart_page} iframe_url_cart_page={this.state.iframe_url_cart_page} paymentSuccessCallback={this.props.paymentSuccessCallback} /> : null}
                {this.state.show_api_call_error_msg !== null
                    ? <ErrorHandling errorStateHandler={this.errorStateHandler} />
                    : null
                }
                {this.state.pwa_join_live_class_url 
                    ? <PWAJoinLiveClassModal hideLiveClassModal={() => {this.setState({ pwa_join_live_class_url: null})}} join_class_url={this.state.pwa_join_live_class_url}/>
                    : null
                }
            </>
        )
    }
}