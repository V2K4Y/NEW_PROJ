import { useCallback, useEffect, useRef, useState } from 'react';
import { BASE_URL, egAPICall, overflow_multiline_text_style, error_dialog_button, fetchVideoData, getCookie, randString, getIframeEventHandler, downloadData, isAppUpdatedToLatestVersion, joinZoomMeeting, addCommaInPrice, getL2IdAndNameFromCOICookie, getL2CourseAndItemNameForDownload, formatDate } from '../../../Constant';
import { Modal } from 'react-bootstrap';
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
import { useTranslation } from 'react-i18next';
import useLiveClassCourseDetails from '../../../hooks/useLiveClassCourseDetails';

const LiveClassCourseDetails = ({course_data, username, hideCourseDetailsScreen, language_json, currency, paymentSuccessCallback}) => {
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

    const {t, i18n} = useTranslation();
    const [api_call_data_loading, setApiCallDataLoading] = useState(false);
    const [iframe_url_cart_page, setIframeUrlCartPage] = useState(null);
    const [show_loader_video_player, setShowLoaderVideoPlayer] = useState(false);
    const [show_modal_video_player, setShowModalVideoPlayer] = useState(false);
    const [show_video_player_error_dialog, setShowVideoPlayerErrorDialog] = useState(null);
    const [video_player_url, setVideoPlayerUrl] = useState(null);
    const [show_api_call_error_msg, setShowApiCallErrorMsg] = useState(null);
    const [pwa_join_live_class_url, setPwaJoinLiveClassUrl] = useState(null);

    const ref_iframe_video_player = useRef(null);
    const ref_modal_video_player = useRef(null);
    const ref_video_duration = useRef(null);

    const cookie_for_iphone_version_4 = getCookie('eg_version_4');
    const {
        live_class_purchased_course_details,
        live_class_selected_course_data,
        live_class_unpurchased_course_details,
        is_text_expanded,
        show_expand_collapse_arrow,
        downloaded_videos_data,
        ref_course_description,
        ref_course_data,
        updateUnPurchasedData,
        expandCollapseDescriptionText,
        updateDownloadedData
    } = useLiveClassCourseDetails({course_data})

    const errorStateHandler = useCallback((error_msg = null, return_error_msg = false) => {
        // It will either set/reset the error message state or return the error message based on the arguments it received.
        if (return_error_msg) { return show_api_call_error_msg; }
        setShowApiCallErrorMsg(error_msg);
    }, [show_api_call_error_msg])

    const getZoomSDKCredentials = async (zoom_meeting_id, zoom_meeting_password, live_class_schedule_id) => {
        // API call for zoom sdk credentials
        joinZoomMeeting(zoom_meeting_id, zoom_meeting_password, live_class_schedule_id, username, (error_msg) => {
            errorStateHandler(error_msg);
        }, (join_lcco_url) => {
            setPwaJoinLiveClassUrl(`${BASE_URL}${join_lcco_url}`);
        });
    }

    const buyCourse = () => {
        setIframeUrlCartPage(BASE_URL + `/cart/exam_package/0?lcco_id=${ref_course_data.current[0]}&l2_id=${getL2IdAndNameFromCOICookie()[0]}`)
    }

    const openVideoPlayer = useCallback((video_url, video_duration) => {
        // Function which will get called to play demo or recorded video
        fetchVideoData(video_url, () => {
            // Currently we don't get video duration for demo video. Until API support is not ready we can't handle it.
            if (video_duration === null) {
                setShowVideoPlayerErrorDialog("Support for WebM demo video is coming soon.");
                return;
            }
            // Open the 'webm' alert modal while video getting converted to 'mp4' format and hide the loader
            setShowVideoPlayerErrorDialog(
                <>{'We are optimizing your video for a better experience.'}<br />{`Please try again after ${(Math.ceil(video_duration / 3600) + 2) + ' hrs'}.`}</>
            );
            setApiCallDataLoading(false);
        })
        // Global function called from Swift to hide the loader.
        window.videoPlayerClosed = (data) => {
            // This function receives either data as 0 or json string. So, if data is not 0 and is not of number type, then it implies the success case.
            if (!data && !isNaN(data)) {
                errorStateHandler("An error occurred while playing the live class recording.");
            }
            setApiCallDataLoading(false);
        }
    }, [errorStateHandler])

    const playVideo = async (live_class_schedule_id = null, video_duration = null) => {
        if (cookie_for_iphone_version_4 !== null && isAppUpdatedToLatestVersion(6.4) && Object.keys(downloaded_videos_data).includes(`${live_class_schedule_id}`)) {
            // If video is downloaded then play the downloaded video
            openVideoPlayer(downloaded_videos_data[live_class_schedule_id][1], video_duration);
            return;
        }

        /* 
        We are checking the version cookie for the time being new update has not been pushed 
        to all the apps, so that old app will not break when we release this version.
        */
        if (cookie_for_iphone_version_4 !== null) {
            // To show loader
            setApiCallDataLoading(true);
        } else {
            // Change the screen orientation to landscape when clicked on video
            let msg_wv = {
                'wv_action': 'change_screen_orientation',
                'wv_data': 'landscape'
            }
            window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
            // To show the video player loader and modal
            setShowLoaderVideoPlayer(true);
            setShowModalVideoPlayer(true);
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
                    'course_id': ref_course_data.current[0]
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
            setVideoPlayerUrl(resp.result.data);
            ref_video_duration.current = video_duration;
        } else {
            // Hide loader and show error message.
            errorStateHandler(resp.msg);
            if (cookie_for_iphone_version_4 !== null) {
                setApiCallDataLoading(false);
            } else {
                setShowLoaderVideoPlayer(false);
                setShowModalVideoPlayer(false);
            }
        }
    }

    const downloadRecordedVideo = async (live_class_schedule_id, live_class_schedule_name, video_duration, download_completed_callback, updateDownloadPercent, updateProgressBarState, override_function_definition_to_resume_download = false) => {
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
                errorStateHandler(<>{'We are optimizing your video for a better experience.'}<br />{`Please try again after ${(Math.ceil(video_duration / 3600) + 2) + ' hrs'}.`}</>);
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
            const download_data_name_list = getL2CourseAndItemNameForDownload(`${download_video_api_response.l2_name}`, `${ref_course_data.current[1]}`, `${live_class_schedule_name}`);
            // Message send to Swift to start the download and execute post download function.
            downloadData(download_video_api_response.l2_id, download_data_name_list[0], ref_course_data.current[0], download_data_name_list[1], live_class_schedule_id, download_data_name_list[2], download_video_url, 'live_class_recording_ds', updateProgressBarState, errorStateHandler, download_completed_callback, updateDownloadPercent, null, null, override_function_definition_to_resume_download);
        } else {
            errorStateHandler(resp.msg);
            updateProgressBarState(false);
        }
    }

    useEffect(() => {
        if (video_player_url !== null) {
            if (cookie_for_iphone_version_4 !== null) {
                openVideoPlayer(video_player_url, ref_video_duration.current);
            } else {
                // Set iframe event listener
                const ev_sign = randString(); ref_iframe_video_player.current.setAttribute('ev_sign', ev_sign);
                getIframeEventHandler(ref_modal_video_player, ref_iframe_video_player, ev_sign, async (e) => {
                    if (e.data.if_action === 'close_video_player') {
                        // Change the screen orientation back to portrait when video closed
                        let msg_wv = {
                            'wv_action': 'change_screen_orientation',
                            'wv_data': 'portrait'
                        }
                        window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                        setVideoPlayerUrl(null);
                        setShowModalVideoPlayer(false);
                        setShowLoaderVideoPlayer(false);
                    } else if (e.data.if_action === 'video_playing') {
                        // In some cases video player gets loaded but took some milliseconds in start playing and in that interval, 'JS player' gets visible
                        // So delay of 2 seconds will hide the 'JS Player' behind loader
                        setTimeout(() => {
                            setShowLoaderVideoPlayer(false);
                        }, 2000)
                    } else if (e.data.if_action === 'webm_video_format') {
                        // Currently we don't get video duration for demo video. Until API support is not ready we can't handle it.
                        if (ref_video_duration.current === null) {
                            setShowVideoPlayerErrorDialog("Support for WebM demo video is coming soon.");
                            return;
                        }
                        let conversion_waiting_time = (Math.ceil(ref_video_duration.current / 3600) + 2) + ' hrs';
                        // Open the 'webm' alert modal while video getting converted to 'mp4' format
                        setShowVideoPlayerErrorDialog(
                            <>{'We are optimizing your video for a better experience.'}<br />{`Please try again after ${conversion_waiting_time}.`}</>
                        )
                    }
                });
            }
        }
    }, [video_player_url, cookie_for_iphone_version_4, openVideoPlayer])

    return (
        <>
            <Modal show={true} fullscreen={true}>
                <Modal.Header style={{ padding: '0.8rem 0 0 0', flexDirection: 'column', alignItems: 'flex-start', border: '0' }}>
                    {api_call_data_loading
                        ? <Loader />
                        : null
                    }
                    <div className='row' style={{ width: '100%', margin: '0px', alignItems: 'center' }}>
                        <div className={`col-1 ps-0 pe-0 d-flex back_arrow ${styles.back_arrow}`}>
                            <MdArrowBackIosNew onClick={() => { hideCourseDetailsScreen() }} />
                        </div>
                        <div className={`col-2 col-md-1 col-sm-1 ${styles.live_class_course_img_container}`}>
                            <CardImages image_src={`${BASE_URL}${live_class_selected_course_data[5]}`} />
                        </div>
                        <div className='col-9 col-md-10 col-sm-10' style={{ lineHeight: '1.2' }}>
                            <div className={styles.live_class_course_name} style={overflow_multiline_text_style}>{live_class_selected_course_data[1]}</div>
                            {live_class_selected_course_data.length !== 0
                                ? <span className={styles.langauge_batch_info}><b>{t('courses.live_class.language')}:</b> {language_json[parseInt(live_class_selected_course_data[3])].fullname} | <b>{t('courses.live_class.batch')}:</b> {formatDate(live_class_selected_course_data[8])} {t('courses.live_class.to')} {formatDate(live_class_selected_course_data[9])}</span>
                                : null
                            }
                        </div>
                    </div>
                </Modal.Header>
                <Modal.Body>
                    {live_class_selected_course_data.length !== 0
                        ? <div className='row' style={{ paddingTop: '5px', paddingBottom: '0.8em' }}>
                            <div style={{ padding: '0 10px' }}>
                                <div ref={ref_course_description} style={{ overflow: 'hidden' }}><b>{t('courses.live_class.description')}: </b>{JSON.parse(live_class_selected_course_data[2]).about}</div>
                                {show_expand_collapse_arrow
                                    ? <div className='d-flex justify-content-center' onClick={() => { expandCollapseDescriptionText() }}>
                                        {is_text_expanded ? <MdOutlineExpandLess /> : <MdOutlineExpandMore />}
                                    </div>
                                    : null
                                }
                            </div>
                        </div>
                        : null
                    }
                    {live_class_purchased_course_details !== null || live_class_unpurchased_course_details.length !== 0
                        ? live_class_selected_course_data[10]
                            ? <LiveClassPurchasedCourseScreen translate={t} app_language={i18n.language} live_class_purchased_course_details={live_class_purchased_course_details} playVideo={playVideo} getZoomSDKCredentials={getZoomSDKCredentials} downloadRecordedVideo={downloadRecordedVideo} downloaded_videos_data={downloaded_videos_data} course_data={course_data} updateDownloadedData={updateDownloadedData} />
                            : <LiveClassUnpurchasedCourseScreen translate={t} app_language={i18n.language} live_class_unpurchased_course_details={live_class_unpurchased_course_details} updateUnPurchasedData={updateUnPurchasedData} playVideo={playVideo} getZoomSDKCredentials={getZoomSDKCredentials} />
                        : null
                    }
                </Modal.Body>
                {!live_class_selected_course_data[10]
                    ? <Modal.Footer style={{ padding: '0rem', border: '0px' }}>
                        <div className={`row ${styles.unpurchased_course_footer}`}>
                            <div className={`col-6 ${styles.course_price_section}`}>
                                <div style={{ margin: 'auto' }}>
                                    <div style={{ paddingTop: live_class_unpurchased_course_details[5] !== live_class_unpurchased_course_details[6] ? '6px' : '0px' }}>
                                        <div className={`d-inline-block ${styles.live_class_discount_price}`}>
                                            {addCommaInPrice(currency, Math.ceil(live_class_unpurchased_course_details[5]))}
                                        </div>
                                        {live_class_unpurchased_course_details[5] !== live_class_unpurchased_course_details[6]
                                            ? <div className={`d-inline-block ${styles.live_class_discount}`}>
                                                {Math.ceil(((live_class_unpurchased_course_details[6] - live_class_unpurchased_course_details[5]) / live_class_unpurchased_course_details[6]) * 100)}% {t('courses.live_class.off')}
                                            </div>
                                            : null
                                        }
                                    </div>
                                    {live_class_unpurchased_course_details[5] !== live_class_unpurchased_course_details[6]
                                        ? <div className={styles.live_class_original_price}><del>{addCommaInPrice(currency, Math.ceil(live_class_unpurchased_course_details[6]))}</del></div>
                                        : null
                                    }
                                </div>
                            </div>
                            <div className={`col-6 ${styles.buy_now_button_section}`} onClick={buyCourse} >{t('courses.live_class.buy_now')}</div>
                        </div>
                    </Modal.Footer>
                    : null
                }
            </Modal>
            <Modal ref={ref_modal_video_player} show={show_modal_video_player} fullscreen={true}>
                <Modal.Body style={{ padding: "0" }}>
                    {show_loader_video_player
                        ? <Loader />
                        : null
                    }
                    <iframe src={video_player_url} ref={ref_iframe_video_player} allow="fullscreen" title="iframe" style={{ display: "block", width: "100%", height: "100%" }} />
                </Modal.Body>
            </Modal>
            <Modal show={show_video_player_error_dialog !== null} centered={true}>
                <Modal.Body style={{ textAlign: 'center' }}>{show_video_player_error_dialog}</Modal.Body>
                <Modal.Footer style={{ padding: '0.4rem', justifyContent: 'center' }}>
                    <button style={error_dialog_button} onClick={() => { setShowVideoPlayerErrorDialog(null) }}>OK</button>
                </Modal.Footer>
            </Modal>
            {iframe_url_cart_page ? <CartPage translate={t} iframe_url_cart_page={iframe_url_cart_page} paymentSuccessCallback={paymentSuccessCallback} resetCartPageModalState={() => setIframeUrlCartPage(null) }/> : null}
            {show_api_call_error_msg !== null
                ? <ErrorHandling errorStateHandler={errorStateHandler} />
                : null
            }
            {pwa_join_live_class_url 
                ? <PWAJoinLiveClassModal hideLiveClassModal={() => setPwaJoinLiveClassUrl(null)} join_class_url={pwa_join_live_class_url}/>
                : null
            }
        </>
    )
}

export default LiveClassCourseDetails