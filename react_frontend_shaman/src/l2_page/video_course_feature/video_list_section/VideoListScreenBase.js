import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { BASE_URL, getCookie, banner_styles, error_dialog_button, formatDate, isAppUpdatedToLatestVersion } from '../../../Constant';
import { Loader } from '../../../general_components/loader/Loader';
import { Modal } from 'react-bootstrap';
import CartPage from '../../cart_page/cart_page';
import styles from './VideoListScreenBase.module.css';
import CardImages from '../../../general_components/CardImage';
import ErrorHandling from '../../../general_components/ErrorHandling';
import ShowStudyMaterialModal from '../../../general_components/ShowStudyMaterialModal';
import CourseHighLightsAndDescription from '../../../general_components/CourseHighLightsAndDescription';
import video_icon from './assets/vdo_icon.png';
import Search from '../../../general_components/Search/Search';
import VideoListCard from './VideoListCard';
import { useTranslation } from 'react-i18next';
import useVideosListScreenBase from '../../../hooks/useVideosListScreenBase';

const VideosListScreenBase = forwardRef(({ video_course_api_response, folder_id, paymentSuccessCallback }, ref) => {
    /*
        This function is defined to show the list of videos present inside a course.
        Props received by this function-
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

    const getCookieJSONVideoKeyName = (video_course_id, video_id) => {
        return `${video_course_id}_${video_id}`;
    }

    const getLatestVideoPlayDataFromCookies = () => {
        // This function is called in constructor so that data will persist even after refresh
        let currently_relevant_videos_data = {}, play_resume_cookie_value = getCookie('eg_vc_play_resume');
        if (play_resume_cookie_value !== null) {
            play_resume_cookie_value = JSON.parse(atob(play_resume_cookie_value));
            // Keep only those keys which are relevant to current course/folder
            video_course_api_response.video_course_details[6].filter(video_ds => video_ds[6] === folder_id).forEach((data) => {
                let key = getCookieJSONVideoKeyName(video_course_api_response.video_course_details[0], data[0]);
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

    const { t } = useTranslation();
    const [show_video_player_error_dialog, setShowVideoPlayerErrorDialog] = useState(null);
    const [vc_play_resume_cookie_data, setVcPlayResumeCookieData] = useState(getLatestVideoPlayDataFromCookies());
    const [search_filter_data, setSearchFilterData] = useState(video_course_api_response.video_course_details[6]);

    const ref_iframe_video_player = useRef(null);
    const ref_modal_video_player = useRef(null);
    const child_ref = useRef(null);

    const {
        api_call_data_loading,
        iframe_url_cart_page,
        study_material_data,
        downloaded_videos_data,
        show_iframe_modal_video_player,
        show_iframe_loader_video_player,
        iframe_video_player_url,
        show_api_call_error_msg,
        updateLoaderState,
        openCartPage,
        updateIframeVideoPlayerStates,
        errorStateHandler,
        showStudyMaterialModal,
        updateDownloadedData,
        setStudyMaterialData
    } = useVideosListScreenBase({ video_course_api_response, folder_id, paymentSuccessCallback });

    const handleSetFilteredData = useCallback((data) => {
        setSearchFilterData(data);
    }, []);

    useImperativeHandle(ref, () => ({
        calculateDescriptionHeight() {
            if (child_ref.current?.calculateDescriptionHeight) {
                child_ref.current.calculateDescriptionHeight();
            }
        }
    }));

    useEffect(() => {
        if (child_ref.current?.calculateDescriptionHeight) {
            child_ref.current.calculateDescriptionHeight();
        }
        if (isAppUpdatedToLatestVersion(5.5)) {
            // Only get executed when app is updated.
            updateDownloadedData();
        }
    }, [updateDownloadedData]);

    return (
        <div className='h-100'>
            {api_call_data_loading
                ? <Loader />
                : null
            }
            <div className='d-flex flex-column' style={{ height: '97%' }}>
                <div className='row'>
                    <div className='col-12'>
                        <div style={banner_styles}>
                            <CardImages image_src={`${BASE_URL}${video_course_api_response.video_course_details[3]}`} />
                        </div>
                        <div className={styles.video_module_info}>
                            <span className='d-flex align-items-center' style={{ fontWeight: '520', fontSize: '0.75em', background: '#FFC224', padding: '0 5px', borderRadius: '5px' }}><img style={{ height: '13px', marginInlineEnd: '3px' }} src={video_icon} alt="video_icon_vdo_courses" /> {video_course_api_response.video_course_details[6].filter(video_ds => video_ds[6] === folder_id).length} <span style={{ fontWeight: '400', marginInlineStart: '3px' }}>{video_course_api_response.video_course_details[6].length > 1 ? t('courses.video_course.videos') : t('courses.video_course.video')}</span></span>
                            {video_course_api_response.video_course_details[8] !== null
                                ? <span style={{ fontWeight: '520', fontSize: '0.75em' }}>
                                    {video_course_api_response.video_course_details[7]
                                        ? `${t('courses.video_course.valid_till')}: \u200E${formatDate(video_course_api_response.video_course_details[8])}`
                                        : <> {t('courses.video_course.validity')}: <span style={{ color: '#995229' }}>{video_course_api_response.video_course_details[8]} {video_course_api_response.video_course_details[8] > 1 ? t('courses.video_course.days') : t('courses.video_course.day')}</span></>
                                    }
                                </span>
                                : null
                            }
                        </div>
                        {/*  
                            1. - "ref={(ref) => child_ref.current = ref}"" Pass reference to Parent Component
                            2. - refrence = https://stackoverflow.com/questions/37647061/how-do-i-access-refs-of-a-child-component-in-the-parent-component#answer-46467721
                        */}
                        <CourseHighLightsAndDescription translate={t} course_api_response={video_course_api_response.video_course_details} course_key="video_course_key" ref={child_ref} />
                    </div>
                </div>
                <div className='flex-grow-1' style={{ margin: '0.83em 0.7em' }}>
                    <div className='d-flex justify-content-between my-2 mx-1'>
                        <div className='' style={{ fontSize: '12px' }}><b>{t('courses.video_course.modules_completed')}</b></div>
                        <div style={{ fontWeight: '520', fontSize: '0.85em' }}>
                            {Object.values(vc_play_resume_cookie_data).filter(node => node[1] === 100).length < 10
                                ? `${Object.values(vc_play_resume_cookie_data).filter(node => node[1] === 100).length > 0
                                    ? `0${Object.values(vc_play_resume_cookie_data).filter(node => node[1] === 100).length}`
                                    : '0'
                                }`
                                : `${Object.values(vc_play_resume_cookie_data).filter(node => node[1] === 100).length}`
                            }
                        </div>
                    </div>
                    <div className='row' style={{ ...(search_filter_data?.length === 0 && { height: '90%' }) }}>
                        {video_course_api_response.video_course_details[6].length > 1
                            ? <Search data_to_be_filtered={video_course_api_response.video_course_details[6]} setFilteredData={handleSetFilteredData} is_folder_screen={false} search_placeholder={t('courses.search_placeholder.video')} />
                            : null
                        }
                        {search_filter_data.filter(video_ds => video_ds[6] === folder_id).map((data, index) => {
                            return (
                                <div className={`col-12 col-md-6 col-sm-6 ${index % 2 === 1 ? 'ps-md-0 ps-sm-0' : ''}`} key={data[0]}>
                                    <VideoListCard
                                        video_course_api_response={video_course_api_response}
                                        data={data}
                                        getLatestVideoPlayDataFromCookies={getLatestVideoPlayDataFromCookies}
                                        getCookieJSONVideoKeyName={getCookieJSONVideoKeyName}
                                        updateIframeVideoPlayerStates={updateIframeVideoPlayerStates}
                                        openCartPage={openCartPage}
                                        updateLoaderState={updateLoaderState}
                                        updateVideoCoursePlayResumeCookieData={() => setVcPlayResumeCookieData(getLatestVideoPlayDataFromCookies())}
                                        showVideoPlayerErrorDialogMsg={(duration) => {
                                            setShowVideoPlayerErrorDialog(
                                                <>
                                                    {'We are optimizing your video for a better experience.'}
                                                    <br />
                                                    {`Please try again after ${duration} hrs.`}
                                                </>
                                            );
                                        }}
                                        showStudyMaterialModal={showStudyMaterialModal}
                                        refs={{
                                            ref_iframe_video_player: ref_iframe_video_player,
                                            ref_modal_video_player: ref_modal_video_player
                                        }}
                                        errorStateHandler={errorStateHandler}
                                        downloaded_videos_data={downloaded_videos_data}
                                        updateDownloadedData={updateDownloadedData}
                                    />
                                </div>
                            )
                        })}
                    </div>
                </div>
            </div>
            <Modal ref={ref_modal_video_player} show={show_iframe_modal_video_player} fullscreen={true}>
                <Modal.Body style={{ padding: "0" }}>
                    {show_iframe_loader_video_player
                        ? <Loader />
                        : null
                    }
                    <iframe src={iframe_video_player_url} ref={ref_iframe_video_player} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} />
                </Modal.Body>
            </Modal>
            <Modal show={show_video_player_error_dialog !== null} centered={true}>
                <Modal.Body style={{ textAlign: 'center' }}>{show_video_player_error_dialog}</Modal.Body>
                <Modal.Footer style={{ padding: '0.4rem', justifyContent: 'center' }}>
                    <button style={error_dialog_button} onClick={() => { setShowVideoPlayerErrorDialog(null) }}>OK</button>
                </Modal.Footer>
            </Modal>
            {/* Modal for study material pdfs */}
            {study_material_data !== null
                ? <ShowStudyMaterialModal course_api_response={video_course_api_response.video_course_details} study_material_data={study_material_data} hideStudyMaterialModal={() => setStudyMaterialData(null)} is_video_pdf={true} />
                : null
            }
            {iframe_url_cart_page ? <CartPage translate={t} iframe_url_cart_page={iframe_url_cart_page} paymentSuccessCallback={paymentSuccessCallback} resetCartPageModalState={() => openCartPage(null)} /> : null}
            {show_api_call_error_msg !== null
                ? <ErrorHandling errorStateHandler={errorStateHandler} />
                : null
            }
        </div>
    )
})

export default VideosListScreenBase;