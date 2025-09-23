import { Card } from 'react-bootstrap';
import { isAppUpdatedToLatestVersion, convertTimeIntoHrsMinsOrSecs, isIosMwebOpened, overflow_multiline_text_style, importAllImages } from '../../../Constant';
import video_completed from './assets/video-completed-check.svg'
import VideoListImages from './VideoListImages';
import study_material from './assets/study_material.png'
import { CircularProgressbar, buildStyles } from 'react-circular-progressbar';
import styles from './VideoListScreenBase.module.css';
import { useTranslation } from "react-i18next";
import useVideoListCard from "../../../hooks/useVideoListCard";

const images = importAllImages(require.context('../../../assests', false, /\.(gif|jpe?g|svg)$/));

const VideoListCard = (props) => {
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
    const { t } = useTranslation();
    const { video_course_api_response, data, getCookieJSONVideoKeyName, getLatestVideoPlayDataFromCookies, downloaded_videos_data, showStudyMaterialModal } = props;

    const show_download_icon = (isAppUpdatedToLatestVersion(5.5) && (video_course_api_response.video_course_details[7] || data[4]) && !isIosMwebOpened());
    const is_three_column_layout = show_download_icon || data[5];

    const {
        video_download_completed,
        show_progress_bar,
        download_percent,
        handleVideoClick,
        downloadVideo
    } = useVideoListCard(props);

    return (
        <Card className={styles.video_list_card} key={data[0]}>
            <Card.Body style={{ padding: '0rem' }}>
                <div className="row m-0">
                    <div className={`col-3 p-0 ${styles.video_list_card_img_container}`} onClick={() => handleVideoClick(data[0], data[4], data[2])}>
                        <VideoListImages video_thumbnail={data[3]} vc_cookie_value={getLatestVideoPlayDataFromCookies()[getCookieJSONVideoKeyName(video_course_api_response.video_course_details[0], data[0])]} show_play_button={video_course_api_response.video_course_details[7] || data[4]} />
                    </div>
                    {/* If is_three_column_layout variable true, this div will have className col-6 else col-9 */}
                    <div className={`${is_three_column_layout ? "col-6" : "col-9"}`} style={{ margin: 'auto 0' }}>
                        <div className="row">
                            <span className={`col-12 ${styles.video_list_card_section}`} style={{ fontWeight: '500', fontSize: '0.9em',  ...overflow_multiline_text_style }}>{data[1]}</span>
                        </div>
                        <div className="row">
                            <span className={`col-12 ${styles.video_list_card_section}`} style={{ fontSize: '0.75em', color: '#995229', marginTop: '-2%' }}>{convertTimeIntoHrsMinsOrSecs(data[2], true)}</span>
                        </div>
                        {(data[4] || video_course_api_response.video_course_details[7])
                            ? <div>
                                <div className="row">
                                    <span >
                                        <div style={{ backgroundColor: '#c5c5c5a6' }}>
                                            <div style={{ width: getLatestVideoPlayDataFromCookies()[`${video_course_api_response.video_course_details[0]}_${data[0]}`] !== undefined ? `${getLatestVideoPlayDataFromCookies()[`${video_course_api_response.video_course_details[0]}_${data[0]}`][1]}%` : '0%', height: '2px', backgroundColor: '#bd122d' }} />
                                        </div>
                                    </span>
                                </div>
                                <div className="row">
                                    {(getLatestVideoPlayDataFromCookies()[`${video_course_api_response.video_course_details[0]}_${data[0]}`] !== undefined) && (getLatestVideoPlayDataFromCookies()[`${video_course_api_response.video_course_details[0]}_${data[0]}`][1] === 100)
                                        ? <span className={`col-12 ${styles.video_list_card_section}`} style={{ fontSize: '0.8em', color: '#4a4440', display: 'flex' }}>
                                            <img src={video_completed} alt='video-completed'></img>
                                            <span style={{ marginLeft: '4px' }}>{t('courses.video_course.completed')}</span>
                                        </span>
                                        : <span className={`col-12 ${styles.video_list_card_section}`} style={{ fontSize: '0.8em', color: '#4a4440' }}>
                                            {getLatestVideoPlayDataFromCookies()[`${video_course_api_response.video_course_details[0]}_${data[0]}`] !== undefined
                                                ? getLatestVideoPlayDataFromCookies()[`${video_course_api_response.video_course_details[0]}_${data[0]}`][1]
                                                : 0}
                                            % {t('courses.video_course.completed')}
                                        </span>
                                    }
                                </div>
                            </div>
                            : null}
                    </div>
                    {/* If is_three_column_layout variable true, this div will render else it will not render */}
                    { is_three_column_layout 
                        ?   <div className='col-3'>
                                <div className='d-flex h-100 justify-content-center align-items-center'>
                                    {data[5] !== null
                                        ? <img loading='lazy' src={study_material} alt='study_material' style={{ width: '32px', height: '32px' }} onClick={() => showStudyMaterialModal([ data[5][0][0], data[5][0][1], data[0], data[1] ])}></img>
                                        : null
                                    }
                                    {show_download_icon
                                        ? video_download_completed || Object.keys(downloaded_videos_data).includes(`${data[0]}`)
                                            ? <img loading='lazy' src={images['download_completed.svg']} alt='download-completed' style={{ width: '32px', marginLeft: '6px' }} ></img>
                                            : !show_progress_bar
                                                ? <img loading='lazy' src={images['download.svg']} alt='download' style={{ width: '32px', marginLeft: '6px' }} onClick={() => downloadVideo(video_course_api_response.video_course_details[0], video_course_api_response.video_course_details[1], data[0], data[1], data[2])}></img>
                                                : <div style={{ width: '30px', height: '30px', marginLeft: '6px' }}>
                                                    <CircularProgressbar value={download_percent} text={`${Math.round(download_percent)}%`}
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

export default VideoListCard;