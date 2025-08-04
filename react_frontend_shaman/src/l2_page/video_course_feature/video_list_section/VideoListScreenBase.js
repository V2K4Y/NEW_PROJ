import { Component, createRef } from 'react';
import { egAPICall, BASE_URL, setCookie, getCookie, banner_styles, error_dialog_button, fetchVideoData, randString, getIframeEventHandler, formatDate, importAllImages, downloadData, getDownloadedData, isAppUpdatedToLatestVersion, convertTimeIntoHrsMinsOrSecs, isIosMwebOpened, getL2IdAndNameFromCOICookie, getParamValueOrPathNameFromMwebURL, removeAllQueryParameterFromURL, getL2CourseAndItemNameForDownload, overflow_multiline_text_style } from '../../../Constant';
import { Loader } from '../../../general_components/loader/Loader';
import { Card, Modal } from 'react-bootstrap';
import video_completed from './assets/video-completed-check.svg'
import CartPage from '../../cart_page/cart_page';
import styles from './VideoListScreenBase.module.css';
import VideoListImages from './VideoListImages';
import study_material from './assets/study_material.png'
import CardImages from '../../../general_components/CardImage';
import ErrorHandling from '../../../general_components/ErrorHandling';
import ShowStudyMaterialModal from '../../../general_components/ShowStudyMaterialModal';
import { CircularProgressbar, buildStyles } from 'react-circular-progressbar';
import CourseHighLightsAndDescription from '../../../general_components/CourseHighLightsAndDescription';
import video_icon from './assets/vdo_icon.png';
import Search from '../../../general_components/Search/Search';

const images = importAllImages(require.context('../../../assests', false, /\.(gif|jpe?g|svg)$/));

export default class VideosListScreenBase extends Component {
    /*
        This class is defined to show the list of videos present inside a course.
        Props received by this class-
        1. paymentSuccessCallback - It's a function which is called to refresh the L2 page after purchase
        2. folder_id - It's value depends on the parent component:
            (i) null - when received from L2Page or from VideoCourseScreen component because in these cases, it is obvious that video course has no folders in it.
            (ii) not null - when received from ParentFolderScreen component.
        3. video_course_api_response - DS of 'video_course_api_response.video_course_details' is mentioned below:
            0 - course_id
            1 - course name
            2 - course logo desktop
            3 - course logo mobile
            4 - original price
            5 - current price
            6 - [
                    [
                        video_id,
                        video_name,
                        video_duration,
                        video_thumbnail_link,
                        is_video_free,
                        study_material_data,
                        folder_id,
                        folder_name
                    ]
            ]
            7 - is_course_purchased
            8 - course_validity
    */
    constructor(props) {
        super(props);

        this.state = {
            api_call_data_loading: isAppUpdatedToLatestVersion(5.5) && !isIosMwebOpened() ? true : false,
            show_iframe_loader_video_player: false,
            show_iframe_modal_video_player: false,
            show_video_player_error_dialog: null,
            iframe_url_cart_page: null,
            vc_play_resume_cookie_data: this.getLatestVideoPlayDataFromCookies(),
            study_material_data: null,
            show_loader_pdf_viewer: false,
            show_api_call_error_msg: null,
            loader_text: null,
            downloaded_videos_data: [],
            iframe_video_player_url: null,
            // As the search parameter is empty and it should have all the data that need to be listed, it is initialised with the initial data that need to be rendered. This search_filter_data variable will have filtered data from Search component
            search_filter_data: this.props.video_course_api_response.video_course_details[6]
        };
        this.ref_iframe_video_player = createRef();
        this.ref_modal_video_player = createRef();
        this.ref_cart_page = createRef();
        if (isAppUpdatedToLatestVersion(5.5)) {
            // Only get executed when app is updated.
            this.updateDownloadedData();
        }
    }

    updateDownloadedData = () => {
        // Get the downloaded data and remove loader.
        getDownloadedData('video_ds', this.props.video_course_api_response.video_course_details[0], (downloaded_videos_data) => {
            this.setState({ 
                downloaded_videos_data: downloaded_videos_data,
                // Loader state will set to true if 'video_id' is present in URL as it implies the case of playing video from URL
                api_call_data_loading: getParamValueOrPathNameFromMwebURL('video_id') ? true : false
            });
        })
    }

    getCookieJSONVideoKeyName = (video_course_id, video_id) => {
        return `${video_course_id}_${video_id}`;
    }

    getLatestVideoPlayDataFromCookies = () => {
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

    showStudyMaterialModal = (data) => {
        // DS of data = [pdf_id, pdf_name, video_id, video_name]
        this.setState({ study_material_data: data });
    }

    errorStateHandler = (error_msg = null, return_error_msg = false) => {
        // It will either set/reset the error message state or return the error message based on the arguments it received.
        if (return_error_msg) { return this.state.show_api_call_error_msg; }
        this.setState({ show_api_call_error_msg: error_msg });
    }

    updateIframeVideoPlayerStates = (loader_state, modal_state, video_url = null, callback = null) => {
        this.setState({
            show_iframe_loader_video_player: loader_state,
            show_iframe_modal_video_player: modal_state,
            iframe_video_player_url: video_url
        }, () => {
            if (callback) callback();
        });
    }

    openCartPage = (cart_page_url) => {
        // Open the cart page when to purchase the course.
        this.setState({
            iframe_url_cart_page: cart_page_url
        }, () => {
            this.ref_cart_page.current.cartPageToggleModal();
        });
    }

    // Forward the 'calculateDescriptionHeight' function to the course highlight and description(child compoennt)
    calculateDescriptionHeight = () => {
        if (this.childRef) {
            this.childRef.calculateDescriptionHeight();
        }
    };

    updateLoaderState = (loader_state) => {
        this.setState({ api_call_data_loading: loader_state });
    }

    render() {
        return (
            <div className='h-100'>
                {this.state.api_call_data_loading
                    ? <Loader />
                    : null
                }
                <div className='d-flex flex-column' style={{ height: '97%'}}>
                    <div className='row'>
                        <div className='col-12'>
                            <div style={banner_styles}>
                                <CardImages image_src={`${BASE_URL}${this.props.video_course_api_response.video_course_details[3]}`} />
                            </div>
                            <div className={styles.video_module_info}>
                                <span className='d-flex align-items-center' style={{ fontWeight: '520', fontSize: '0.75em', background: '#FFC224', padding: '0 5px', borderRadius: '5px'}}><img style={{height: '13px', marginInlineEnd: '3px'}} src={video_icon} alt="video_icon_vdo_courses" /> {this.props.video_course_api_response.video_course_details[6].filter(video_ds => video_ds[6] === this.props.folder_id).length} <span style={{ fontWeight: '400', marginInlineStart: '3px'}}>{ this.props.video_course_api_response.video_course_details[6].length > 1 ? this.props.translate('courses.video_course.videos') : this.props.translate('courses.video_course.video') }</span></span>
                                {this.props.video_course_api_response.video_course_details[8] !== null
                                    ? <span style={{ fontWeight: '520', fontSize: '0.75em' }}>
                                        {this.props.video_course_api_response.video_course_details[7]
                                            ? `${this.props.translate('courses.video_course.valid_till')}: \u200E${formatDate(this.props.video_course_api_response.video_course_details[8])}`
                                            : <> {this.props.translate('courses.video_course.validity')}: <span style={{color: '#995229'}}>{this.props.video_course_api_response.video_course_details[8]} {this.props.video_course_api_response.video_course_details[8] > 1 ? this.props.translate('courses.video_course.days') : this.props.translate('courses.video_course.day')}</span></>
                                        }
                                    </span>
                                    : null
                                }
                            </div>
                            {/*  
                                1. - "ref={(ref) => this.childRef = ref}"" Pass reference to Parent Component
                                2. - refrence = https://stackoverflow.com/questions/37647061/how-do-i-access-refs-of-a-child-component-in-the-parent-component#answer-46467721
                            */}
                            <CourseHighLightsAndDescription translate={this.props.translate} course_api_response = {this.props.video_course_api_response.video_course_details} course_key="video_course_key" ref={(ref) => this.childRef = ref}/>
                        </div>
                    </div>
                    <div className='flex-grow-1' style={{ margin: '0.83em 0.7em' }}>
                        <div className='d-flex justify-content-between my-2 mx-1'>
                            <div className='' style={{ fontSize: '12px'}}><b>{this.props.translate('courses.video_course.modules_completed')}</b></div>
                            <div style={{ fontWeight: '520', fontSize: '0.85em' }}>
                                {Object.values(this.state.vc_play_resume_cookie_data).filter(node => node[1] === 100).length < 10 
                                    ? `${Object.values(this.state.vc_play_resume_cookie_data).filter(node => node[1] === 100).length > 0 
                                        ? `0${Object.values(this.state.vc_play_resume_cookie_data).filter(node => node[1] === 100).length}` 
                                        : '0'
                                    }` 
                                    : `${Object.values(this.state.vc_play_resume_cookie_data).filter(node => node[1] === 100).length}`
                                }
                            </div>
                        </div>
                        <div className='row' style={{ ...(this.state.search_filter_data?.length === 0 && { height: '90%' }) }}>
                            {this.props.video_course_api_response.video_course_details[6].length > 1 
                                ? <Search data_to_be_filtered={this.props.video_course_api_response.video_course_details[6]} setFilteredData={(data) => this.setState({ search_filter_data: data })} is_folder_screen={false} search_placeholder={this.props.translate('courses.search_placeholder.video')}/>
                                : null
                            }
                            {this.state.search_filter_data.filter(video_ds => video_ds[6] === this.props.folder_id).map((data, index) => {
                                return (
                                    <div className={`col-12 col-md-6 col-sm-6 ${index % 2 === 1 ? 'ps-md-0 ps-sm-0' : ''}`} key={data[0]}>
                                        <VideoListCard
                                            video_course_api_response={this.props.video_course_api_response}
                                            data={data}
                                            getLatestVideoPlayDataFromCookies={this.getLatestVideoPlayDataFromCookies}
                                            getCookieJSONVideoKeyName={this.getCookieJSONVideoKeyName}
                                            updateIframeVideoPlayerStates={this.updateIframeVideoPlayerStates}
                                            openCartPage={this.openCartPage}
                                            updateLoaderState={this.updateLoaderState}
                                            updateVideoCoursePlayResumeCookieData={() => this.setState({ vc_play_resume_cookie_data: this.getLatestVideoPlayDataFromCookies() })}
                                            showVideoPlayerErrorDialogMsg={
                                                (duration) => this.setState({ show_video_player_error_dialog: <>{'We are optimizing your video for a better experience.'}<br />{`Please try again after ${duration + ' hrs'}.`}</> })
                                            }
                                            showStudyMaterialModal={this.showStudyMaterialModal}
                                            refs={{
                                                ref_iframe_video_player: this.ref_iframe_video_player,
                                                ref_modal_video_player: this.ref_modal_video_player
                                            }}
                                            errorStateHandler={this.errorStateHandler}
                                            updateLoaderText={this.updateLoaderText}
                                            downloaded_videos_data={this.state.downloaded_videos_data}
                                            updateDownloadedData={this.updateDownloadedData}
                                            translate={this.props.translate}
                                        />
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                </div>
                <Modal ref={this.ref_modal_video_player} show={this.state.show_iframe_modal_video_player} fullscreen={true}>
                    <Modal.Body style={{ padding: "0" }}>
                        {this.state.show_iframe_loader_video_player
                            ? <Loader />
                            : null
                        }
                        <iframe src={this.state.iframe_video_player_url} ref={this.ref_iframe_video_player} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} />
                    </Modal.Body>
                </Modal>
                <Modal show={this.state.show_video_player_error_dialog !== null} centered={true}>
                    <Modal.Body style={{ textAlign: 'center' }}>{this.state.show_video_player_error_dialog}</Modal.Body>
                    <Modal.Footer style={{ padding: '0.4rem', justifyContent: 'center' }}>
                        <button style={error_dialog_button} onClick={() => { this.setState({ show_video_player_error_dialog: null }) }}>OK</button>
                    </Modal.Footer>
                </Modal>
                {/* Modal for study material pdfs */}
                {this.state.study_material_data !== null
                    ? <ShowStudyMaterialModal app_language={this.props.app_language} course_api_response={this.props.video_course_api_response.video_course_details} study_material_data={this.state.study_material_data} hideStudyMaterialModal={() => this.setState({ study_material_data: null })} is_video_pdf={true} />
                    : null
                }
                {this.state.iframe_url_cart_page ? <CartPage translate={this.props.translate} ref={this.ref_cart_page} iframe_url_cart_page={this.state.iframe_url_cart_page} paymentSuccessCallback={this.props.paymentSuccessCallback} /> : null}
                {this.state.show_api_call_error_msg !== null
                    ? <ErrorHandling errorStateHandler={this.errorStateHandler} />
                    : null
                }
            </div>
        )
    }
}

class VideoListCard extends Component {
    /*
        This class is defined to show the video list cards.
        Props:
            1. video_course_api_response - video course api data
            2. data - video list card data
            3. getLatestVideoPlayDataFromCookies - Function to get video play resume time from cookie
            4. getCookieJSONVideoKeyName - Function to get cookie name which stored resume time of the video
            5. updateIframeVideoPlayerStates - Function to show/hide loader and modal of video player
            6. openCartPage - Function to open the cart page
            7. updateLoaderState - Function to show/hide api call loader
            8. updateVideoCoursePlayResumeCookieData - Function to update the state of resume cookie data
            9. showVideoPlayerErrorDialogMsg - Function to show the webm video alert modal 
            10. showStudyMaterialModal -  Function to show the study material modal
            11. refs - Video player refs of modal and iframe
    */
    constructor(props) {
        super(props);

        this.state = {
            video_download_completed: false,
            show_progress_bar: false,
            download_percent: 0
        };
        this.cookie_for_iphone_version_4 = getCookie('eg_version_4');
        this.show_download_icon = (isAppUpdatedToLatestVersion(5.5) && (this.props.video_course_api_response.video_course_details[7] || this.props.data[4]) && !isIosMwebOpened());
        this.is_three_column_layout = this.show_download_icon || this.props.data[5];
    }

    async handleVideoClick(video_id, is_video_free, video_duration) {
        const openVideoPlayer = (video_url, video_id, video_duration) => {
            // Getting cookie key to fetch the 'start_time' if available
            let current_video_cookie_key_name = this.props.getCookieJSONVideoKeyName(this.props.video_course_api_response.video_course_details[0], video_id);
            let current_video_cookie_key_value = this.props.getLatestVideoPlayDataFromCookies()[current_video_cookie_key_name];
            let start_time = 0;
            if (current_video_cookie_key_value !== undefined && video_duration - current_video_cookie_key_value[0] > 4 && video_duration !== current_video_cookie_key_value[0]) {
                start_time = current_video_cookie_key_value[0];
            }
            // Calling function to fetch relevant video data.
            fetchVideoData(video_url, () => {
                this.props.showVideoPlayerErrorDialogMsg(Math.ceil(video_duration / 3600) + 2);
                this.props.updateLoaderState(false);
            }, start_time, video_id, this.props.video_course_api_response.video_course_details[0])
            // Global function called from Swift to store start_time of video in cookie and hide the loader.
            window.videoPlayerClosed = (data) => {
                 // This function receives either data as 0 or json string. So, if data is not 0 and is not of number type, then it implies the success case.
                if (data && isNaN(data)) {
                    let video_data = JSON.parse(data);
                    let play_resume_cookie_value = getCookie('eg_vc_play_resume');
                    if (play_resume_cookie_value !== null) {
                        play_resume_cookie_value = JSON.parse(atob(play_resume_cookie_value));
                    } else {
                        play_resume_cookie_value = {};
                    }
                    // Storing start time of the video.
                    play_resume_cookie_value[this.props.getCookieJSONVideoKeyName(video_data.course_id, video_data.video_id)] = video_data.start_time;
                    // Set the cookie for storing video player start time.
                    // Cookie value is set as json object - {<cousre_id>_<video_id>: start_time}.
                    setCookie('eg_vc_play_resume', btoa(JSON.stringify(play_resume_cookie_value)));
                    this.props.updateVideoCoursePlayResumeCookieData();
                } else {
                    this.props.errorStateHandler("An error occurred while playing the video.");
                }
                this.props.updateLoaderState(false);
            }
        }

        if (this.cookie_for_iphone_version_4 !== null && isAppUpdatedToLatestVersion(6.4) && Object.keys(this.props.downloaded_videos_data).includes(`${video_id}`)) {
            // If video is downloaded then play the downloaded video
            openVideoPlayer(this.props.downloaded_videos_data[video_id][1], video_id, video_duration);
            return;
        }

        // Show video if it is free to play or user purchase the video course package
        if (is_video_free || this.props.video_course_api_response.video_course_details[7]) {
            /* 
            We are checking the version cookie for the time being new update has not been pushed 
            to all the apps, so that old app will not break when we release this version.
            */
            if (this.cookie_for_iphone_version_4 !== null) {
                // To show the loader
                this.props.updateLoaderState(true);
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
                // Hiding global loader as of now as it's loader is not getting hide when api call completes instead relies on the swift callback function
                let resp = await egAPICall(url, null, null, opt_req_parameters, null, false);
                if (resp.status) {
                    openVideoPlayer(resp.result.data, video_id, video_duration);
                } else {
                    // Show error message and hide loader.
                    this.props.errorStateHandler(resp.msg);
                    this.props.updateLoaderState(false);
                }
            } else {
                // Change the screen orientation to landscape when clicked on video
                let msg_wv = {
                    'wv_action': 'change_screen_orientation',
                    'wv_data': 'landscape'
                }
                window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                // To show the video player loader and modal
                this.props.updateIframeVideoPlayerStates(true, true)
                // Getting cookie key to fetch the 'start_time' if available
                let current_video_cookie_key_name = this.props.getCookieJSONVideoKeyName(this.props.video_course_api_response.video_course_details[0], video_id);
                let start_time = this.props.getLatestVideoPlayDataFromCookies()[current_video_cookie_key_name];
                let opt_req_parameters = {
                    data: {
                        'action': 'get_video_course_selected_video_play_url',
                        'course_id': this.props.video_course_api_response.video_course_details[0],
                        'video_id': video_id
                    },
                    method: 'POST'
                };
                // Pass 'start_time' only when it is relevant
                if (start_time !== undefined) {
                    opt_req_parameters['data']['start_time'] = start_time[0];
                }
                // Get url of video player
                let url = '/api/v1/android/generic_handler';
                // Hiding global loader as of now as it's loader is not getting hide when api call completes instead relies on the swift callback function
                let resp = await egAPICall(url, null, null, opt_req_parameters, null, false);
                // Set video URL so that modal will show
                if (resp.status) {
                    this.props.updateIframeVideoPlayerStates(true, true, resp.result.data, () => {
                        // Set iframe event listener
                        const ev_sign = randString(); this.props.refs.ref_iframe_video_player.current.setAttribute('ev_sign', ev_sign);
                        getIframeEventHandler(this.props.refs.ref_modal_video_player, this.props.refs.ref_iframe_video_player, ev_sign, async (e) => {
                            if (e.data.if_action === 'close_video_player') {
                                // Change the screen orientation back to portrait when video closed
                                let msg_wv = {
                                    'wv_action': 'change_screen_orientation',
                                    'wv_data': 'portrait'
                                }
                                window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                                if (e.data.if_data !== undefined) {
                                    // As we are receiving this event in two cases
                                    // Get the data from the cookie if present and append new data
                                    let play_resume_cookie_value = getCookie('eg_vc_play_resume');
                                    if (play_resume_cookie_value !== null) {
                                        play_resume_cookie_value = JSON.parse(atob(play_resume_cookie_value));
                                    } else {
                                        play_resume_cookie_value = {};
                                    }
                                    play_resume_cookie_value[current_video_cookie_key_name] = e.data.if_data;
                                    // Set the cookie for storing video player resume time
                                    // Cookie value is set as json object - {<cousre_id>_<video_id>: resume_time}
                                    setCookie('eg_vc_play_resume', btoa(JSON.stringify(play_resume_cookie_value)));
                                    this.props.updateVideoCoursePlayResumeCookieData();
                                }
                                // Reset all the states of iframe video player
                                this.props.updateIframeVideoPlayerStates(false, false);
                            } else if (e.data.if_action === 'video_playing') {
                                // In some cases video player gets loaded but took some milliseconds in start playing and in that interval, 'JS player' gets visible
                                // So delay of 2 seconds will hide the 'JS Player' behind loader
                                // Here we are only hiding the loader so arguments for all other parameters are passed as before
                                setTimeout(() => {
                                    this.props.updateIframeVideoPlayerStates(false, true, resp.result.data)
                                }, 2000)
                            } else if (e.data.if_action === 'webm_video_format') {
                                let conversion_waiting_time = (Math.ceil(video_duration / 3600) + 2);
                                // Open the 'webm' alert modal while video getting converted to 'mp4' format
                                this.props.showVideoPlayerErrorDialogMsg(conversion_waiting_time);
                            }
                        });
                    });
                } else {
                    // Show error message and hide loader and video player modal
                    this.props.errorStateHandler(resp.msg);
                    this.props.updateIframeVideoPlayerStates(false, false);
                }
            }
        } else {
            // If video is not free then open the cart page
            this.props.openCartPage(BASE_URL + `/cart/exam_package/0?vdco_id=${this.props.video_course_api_response.video_course_details[0]}&l2_id=${getL2IdAndNameFromCOICookie()[0]}`);
        }

        // If parameter 'video_id' is present then it means user navigates here from URL and after playing video, we need to update the loader counter and update URL
        if (getParamValueOrPathNameFromMwebURL('video_id')) {
            removeAllQueryParameterFromURL();
        }
    }

    updateProgressBarState = (show_progress_bar) => {
        this.setState({ show_progress_bar: show_progress_bar });
    }

    async downloadVideo(course_id, course_name, download_item_id, download_item_name, video_duration, override_function_definition_to_resume_download = false) {
         /*
            1. This function is invoked in two scenarios:
                (i) When the user taps the download icon.
                (ii) When the user returns to the screen and the download is still in progress.
            
            2. The 'override_function_definition_to_resume_download' parameter indicates the context in which the function is called.
                - If true, it means the function is being called to resume an ongoing download and we need to override the global window functions defined in Constant.js.
        */
        this.updateProgressBarState(true);
        let opt_req_parameters = {
            data: {
                'action': 'get_video_course_selected_video_play_url',
                'course_id': course_id,
                'video_id': download_item_id,
                'request_for_download': 'download_video'
            },
            method: 'POST'
        };
        // Get url of video player
        let url = '/api/v1/android/generic_handler';
        // Hiding global loader as of now as it's loader is not getting hide when api call completes instead relies on the swift callback function
        let resp = await egAPICall(url, null, null, opt_req_parameters, null, false);
        if (resp.status) {
            const download_video_api_response = JSON.parse(atob(new URLSearchParams(new URL(resp.result.data).search).get('digest')));
            let download_video_url = download_video_api_response.temp_link;
            // If multi_temp_links_ds is not available and video is of webm format then show the alert modal and return.
            if (download_video_api_response.multi_temp_links_ds === undefined && download_video_api_response.container_format === 'webm') {
                this.props.showVideoPlayerErrorDialogMsg(Math.ceil(video_duration / 3600) + 2);
                this.updateProgressBarState(false);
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
            const download_data_name_list = getL2CourseAndItemNameForDownload(`${download_video_api_response.l2_name}`, `${course_name}`, `${download_item_name}`);
            // Message send to Swift to start the download and execute post download function.
            downloadData(download_video_api_response.l2_id, download_data_name_list[0], course_id, download_data_name_list[1], download_item_id, download_data_name_list[2], download_video_url, 'video_ds', this.updateProgressBarState, this.props.errorStateHandler, () => {
                this.setState({ video_download_completed: true }, () => {
                    // Update state with downloaded data
                    this.props.updateDownloadedData();
                });
            }, (percent) => {
                this.setState({ download_percent: percent });
            }, null, null, override_function_definition_to_resume_download);
        } else {
            this.props.errorStateHandler(resp.msg);
            this.updateProgressBarState(false);
        }
    }

    componentDidMount() {
        // To check whether we need to play the video or not. This case implies that user navigates here from URL.
        const video_id = getParamValueOrPathNameFromMwebURL('video_id');
        if (video_id !== null && `${this.props.data[0]}` === video_id) {
            this.handleVideoClick(this.props.data[0], this.props.data[4], this.props.data[2])
        }

        // Call the "downloadVideo" function if 'ongoing_download_data' is present and it contains the same course and video course id to update the download progress percent.
        if (window.ongoing_download_data && window.ongoing_download_data[2] === this.props.video_course_api_response.video_course_details[0] && window.ongoing_download_data[4] === this.props.data[0]) {
            this.downloadVideo(window.ongoing_download_data[2], window.ongoing_download_data[3], window.ongoing_download_data[4], window.ongoing_download_data[5], 0, true);
        } 
    }

    render() {
        return (
            <Card className={styles.video_list_card} key={this.props.data[0]}>
                <Card.Body style={{ padding: '0rem' }}>
                    <div className="row m-0">
                        <div className={`col-3 p-0 ${styles.video_list_card_img_container}`} onClick={() => this.handleVideoClick(this.props.data[0], this.props.data[4], this.props.data[2])}>
                            <VideoListImages video_thumbnail={this.props.data[3]} vc_cookie_value={this.props.getLatestVideoPlayDataFromCookies()[this.props.getCookieJSONVideoKeyName(this.props.video_course_api_response.video_course_details[0], this.props.data[0])]} show_play_button={this.props.video_course_api_response.video_course_details[7] || this.props.data[4]} />
                        </div>
                        {/* If is_three_column_layout variable true, this div will have className col-6 else col-9 */}
                        <div className={`${this.is_three_column_layout ? "col-6" : "col-9"}`} style={{ margin: 'auto 0' }}>
                            <div className="row">
                                <span className={`col-12 ${styles.video_list_card_section}`} style={{ fontWeight: '500', fontSize: '0.9em',  ...overflow_multiline_text_style }}>{this.props.data[1]}</span>
                            </div>
                            <div className="row">
                                <span className={`col-12 ${styles.video_list_card_section}`} style={{ fontSize: '0.75em', color: '#995229', marginTop: '-2%' }}>{convertTimeIntoHrsMinsOrSecs(this.props.data[2], true)}</span>
                            </div>
                            {(this.props.data[4] || this.props.video_course_api_response.video_course_details[7])
                                ? <div>
                                    <div className="row">
                                        <span >
                                            <div style={{ backgroundColor: '#c5c5c5a6' }}>
                                                <div style={{ width: this.props.getLatestVideoPlayDataFromCookies()[`${this.props.video_course_api_response.video_course_details[0]}_${this.props.data[0]}`] !== undefined ? `${this.props.getLatestVideoPlayDataFromCookies()[`${this.props.video_course_api_response.video_course_details[0]}_${this.props.data[0]}`][1]}%` : '0%', height: '2px', backgroundColor: '#bd122d' }} />
                                            </div>
                                        </span>
                                    </div>
                                    <div className="row">
                                        {(this.props.getLatestVideoPlayDataFromCookies()[`${this.props.video_course_api_response.video_course_details[0]}_${this.props.data[0]}`] !== undefined) && (this.props.getLatestVideoPlayDataFromCookies()[`${this.props.video_course_api_response.video_course_details[0]}_${this.props.data[0]}`][1] === 100)
                                            ? <span className={`col-12 ${styles.video_list_card_section}`} style={{ fontSize: '0.8em', color: '#4a4440', display: 'flex' }}>
                                                <img src={video_completed} alt='video-completed'></img>
                                                <span style={{ marginLeft: '4px' }}>{this.props.translate('courses.video_course.completed')}</span>
                                            </span>
                                            : <span className={`col-12 ${styles.video_list_card_section}`} style={{ fontSize: '0.8em', color: '#4a4440' }}>
                                                {this.props.getLatestVideoPlayDataFromCookies()[`${this.props.video_course_api_response.video_course_details[0]}_${this.props.data[0]}`] !== undefined
                                                    ? this.props.getLatestVideoPlayDataFromCookies()[`${this.props.video_course_api_response.video_course_details[0]}_${this.props.data[0]}`][1]
                                                    : 0}
                                                % {this.props.translate('courses.video_course.completed')}
                                            </span>
                                        }
                                    </div>
                                </div>
                                : null}
                        </div>
                        {/* If is_three_column_layout variable true, this div will render else it will not render */}
                        { this.is_three_column_layout 
                            ?   <div className='col-3'>
                                    <div className='d-flex h-100 justify-content-center align-items-center'>
                                        {this.props.data[5] !== null
                                            ? <img loading='lazy' src={study_material} alt='study_material' style={{ width: '32px', height: '32px' }} onClick={() => this.props.showStudyMaterialModal([ this.props.data[5][0][0], this.props.data[5][0][1], this.props.data[0], this.props.data[1] ])}></img>
                                            : null
                                        }
                                        {this.show_download_icon
                                            ? this.state.video_download_completed || Object.keys(this.props.downloaded_videos_data).includes(`${this.props.data[0]}`)
                                                ? <img loading='lazy' src={images['download_completed.svg']} alt='download-completed' style={{ width: '32px', marginLeft: '6px' }} ></img>
                                                : !this.state.show_progress_bar
                                                    ? <img loading='lazy' src={images['download.svg']} alt='download' style={{ width: '32px', marginLeft: '6px' }} onClick={() => this.downloadVideo(this.props.video_course_api_response.video_course_details[0], this.props.video_course_api_response.video_course_details[1], this.props.data[0], this.props.data[1], this.props.data[2])}></img>
                                                    : <div style={{ width: '30px', height: '30px', marginLeft: '6px' }}>
                                                        <CircularProgressbar value={this.state.download_percent} text={`${Math.round(this.state.download_percent)}%`}
                                                            styles={buildStyles({
                                                                pathColor: '#a31818',
                                                                textColor: '#a31818',
                                                                textSize: '26px',
                                                            })}
                                                        />
                                                    </div>
                                            : null
                                        }
                                    </div>
                                </div>
                            : null
                        }
                    </div>
                </Card.Body>
            </Card>
        )
    }
}