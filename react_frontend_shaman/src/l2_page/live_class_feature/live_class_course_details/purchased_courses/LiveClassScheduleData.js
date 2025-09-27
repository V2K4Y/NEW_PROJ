import { useCallback, useEffect, useState } from 'react';
import { Card } from 'react-bootstrap';
import { convertTimeIntoHrsMinsOrSecs, isIosMwebOpened, importAllImages, isAppUpdatedToLatestVersion, overflow_multiline_text_style, formatTimeWithLocalizedAMPM, formatDate } from '../../../../Constant';
import styles from './LiveClassScheduleData.module.css';
import live_class_started from '../../../../assests/video_arrow.svg';
import { AiOutlineClockCircle, AiOutlineHourglass } from "react-icons/ai"
import ShowStudyMaterialModal from '../../../../general_components/ShowStudyMaterialModal';
import { CircularProgressbar, buildStyles } from 'react-circular-progressbar';
import { useTranslation } from 'react-i18next';

const images = importAllImages(require.context('../../../../assests', false, /\.(gif|jpe?g|svg)$/));

const LiveClassScheduleData = (props) => {
    /*
        Data details of 'live_class_data'-
        0 - id
        1 - subject_id
        2 - lecture_name
        3 - zoom_meeting_id
        4 - zoom_meeting_password
        5 - meeting_scheduled_date
        6 - duration_minutes
        7 - dropbox_video_available
        8 - attendee_count
        9 - is_schedule_active
        10 - live_stream_url
        11 - study_material_data - [[pdf_id, pdf_name]]
        12 - is_recording_enabled
        13 - ['subject_name', 'teacher_name']
    */

    const {t, i18n} = useTranslation();
    const [live_class_download_completed, setLiveClassDownloadCompleted] = useState(false);
    const [study_material_data, setStudyMaterialData] = useState(null);
    const [show_progress_bar, setShowProgressBar] = useState(false);
    const [download_percent, setDownloadPercent] = useState(0);
    const [download_live_class_schedule_id, setDownloadLiveClassScheduleId] = useState(null);

    const { live_class_data, getZoomSDKCredentials, playVideo, downloadRecordedVideo, updateDownloadedData, is_group_by_subject, lecture_idx, downloaded_videos_data, course_data } = props;

    // When live class started then we will get zoom meeting id and password, so checking that condition and also class is active or not
    const is_live_class_started = live_class_data[3] !== null && live_class_data[4] !== null && live_class_data[9];

    const joinLiveClass = async (live_class_schedule_id, zoom_meeting_id, zoom_meeting_password) => {
        // To join the class if started
        if (is_live_class_started) {
            await getZoomSDKCredentials(zoom_meeting_id, zoom_meeting_password, live_class_schedule_id);
        }
    }

    const playOrDownloadRecordedVideo = useCallback(async (live_class_schedule_id, live_class_name, duration_minutes, is_download = false, override_function_definition_to_resume_download = false) => {
        if (is_download) {
            setShowProgressBar(true);
            setDownloadLiveClassScheduleId(live_class_schedule_id);
            // Download recorded video
            await downloadRecordedVideo(live_class_schedule_id, live_class_name, duration_minutes,
                () => {
                    setLiveClassDownloadCompleted(true);
                    // Update download data so that when user try to  access content, it should fetch it from local storage
                    updateDownloadedData();
                }, 
                (percent) => setDownloadPercent(percent),
                (show_progress_bar) => setShowProgressBar(show_progress_bar),
                override_function_definition_to_resume_download
            );
        } else {
            //  To play the recorded Video
            await playVideo(live_class_schedule_id, duration_minutes);
        }
    }, [downloadRecordedVideo, playVideo, updateDownloadedData])

    const showStudyMaterialModal = (data) => {
        // DS of data = [pdf_id, pdf_name, video_id, video_name]
        setStudyMaterialData(data);
    }

    useEffect(() => {
        // If ongoing_download_data is present and if it contains the live class schedule id, then call the function to override the window's global function
        if (window.ongoing_download_data && window.ongoing_download_data[4] === live_class_data[0]) {
            playOrDownloadRecordedVideo(window.ongoing_download_data[4], window.ongoing_download_data[5], 0, true, true);
        }
    }, [live_class_data, playOrDownloadRecordedVideo])

    return (
        <>
            <Card className={`${is_group_by_subject ? styles.live_class_accordion_card : styles.live_class_card}`} style={{ minHeight: live_class_data.slice(-1)[0] !== undefined ? '7rem' : '6rem', backgroundColor: lecture_idx % 2 === 0 && is_group_by_subject ? "color(srgb 0.92 0.8878 0.8878 / 0.2)" : "white" }} onClick={() => { joinLiveClass(live_class_data[0], live_class_data[3], live_class_data[4]) }}>
                <Card.Body className='d-flex align-items-center' style={{ padding: '1rem 0rem', maxHeight: '7rem' }}>
                    <div className='row w-100 m-0'>
                        <div className='col-5 d-flex flex-column align-items-start justify-content-center' style={{ lineHeight: '1.3', fontFamily: 'poppins', padding: '0', paddingInlineStart: '12px' }}>
                            {is_live_class_started
                                ? <span className={styles.live_class_started} style={{ marginBottom: '5px' }}>
                                    <span className={styles.live_class_text}></span>
                                    <span> {t('courses.live_class.live')}</span>
                                </span>
                                : null
                            }
                            {live_class_data.slice(-1)[0] !== undefined ? <span className={styles.subject_name}>{live_class_data.slice(-1)[0][0].toUpperCase()}</span> : null}
                            <span className={styles.lecture_name} style={overflow_multiline_text_style}>{live_class_data[2]}</span>
                            {live_class_data.slice(-1)[0] !== undefined ? <span className={styles.teacher_name}>{t('courses.live_class.by')} {live_class_data.slice(-1)[0][1]}</span> : null}
                            {!live_class_data[9] && live_class_data[8] > 0
                                ? <span>
                                    <span style={{ fontSize: '0.8rem', marginInlineStart: '2px', color: 'rgba(122, 125, 142, 0.99)' }}>{live_class_data[8]} {live_class_data[8] > 1 ? t('courses.live_class.attendee') + 's' : t('courses.live_class.attendee')}</span>
                                </span>
                                : null
                            }
                        </div>
                        <div className='col-7 d-flex justify-content-end' style={{ padding: '0', paddingInlineEnd: '12px' }}>
                            <div className='d-flex flex-column justify-content-center align-items-center'>
                                {live_class_data[9]
                                    ? <>
                                        <span className={styles.live_class_scheduled_date}>{formatDate(live_class_data[5])}</span>
                                        <div style={{ marginTop: '5px' }}>
                                            <div className="d-inline-block">
                                                <AiOutlineClockCircle style={{ color: '#9f1d1d' }} />
                                                <span style={{ fontSize: '0.80rem' }}> {formatTimeWithLocalizedAMPM(live_class_data[5])}</span>
                                            </div>
                                            <div className="d-inline-block">
                                                <AiOutlineHourglass style={{ color: '#9f1d1d', marginInlineStart: '3px' }} />
                                                <span style={{ marginInlineStart: '-3px', fontSize: '0.84rem' }}> {convertTimeIntoHrsMinsOrSecs(live_class_data[6])}</span>
                                            </div>
                                            {is_live_class_started
                                                ? <span style={{ fontSize: '0.84rem', textAlign: 'center', marginTop: '5px', display: 'block' }}>
                                                    {t('courses.live_class.join')} {t('courses.live_class.class')}
                                                    <img style={{ width: '10%', marginInlineStart: '5px', transform: i18n.language === 'ar' ? 'rotate(180deg)' : '' }} src={live_class_started} alt='live_class_started'></img>
                                                </span>
                                                : null
                                            }
                                        </div>
                                    </>
                                    : <>
                                        <div className='d-flex flex-column align-items-start justify-content-center' style={{ lineHeight: '17px' }}>
                                            <div >
                                                <img src={images['calendar.svg']} alt='' style={{ margin: '0', marginInlineEnd: '5px' }} />
                                                <span style={{ color: '#838383', fontSize: '0.8rem' }}>{formatDate(live_class_data[5])}</span>
                                            </div>
                                            <div>
                                                <img src={images['clock.svg']} alt='' style={{ marginInlineStart: '0px', marginInlineEnd: '2px' }} />
                                                <span style={{ fontSize: '0.8rem', color: '#838383', marginTop: '0' }}> {convertTimeIntoHrsMinsOrSecs(live_class_data[6])}</span>
                                            </div>
                                        </div>
                                    </>
                                }
                                <div className='d-flex' style={{ marginTop: '7px' }}>
                                    {/* Play/Download icon block */}
                                    {live_class_data[7]
                                        ? <div>
                                            <img src={images['play_recorded_video.svg']} alt='play_video' onClick={() => playOrDownloadRecordedVideo(live_class_data[0], live_class_data[2], live_class_data[6])} />
                                            {isAppUpdatedToLatestVersion(5.7) && !isIosMwebOpened()
                                                ? live_class_download_completed || (downloaded_videos_data !== undefined && Object.keys(downloaded_videos_data).includes(`${live_class_data[0]}`))
                                                    ? <img src={images['download_completed.svg']} alt='download_live_class' style={{ marginInlineStart: '12px' }} />
                                                    : !(show_progress_bar && download_live_class_schedule_id !== null && download_live_class_schedule_id === live_class_data[0])
                                                        ? <img src={images['download.svg']} alt='download_live_class' style={{ marginInlineStart: '12px' }} onClick={() => playOrDownloadRecordedVideo(live_class_data[0], live_class_data[2], live_class_data[6], true)} />
                                                        : <div className='d-inline-block' style={{ width: '30px', height: '30px', marginInlineStart: '12px' }}>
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
                                        : live_class_data[12] && !live_class_data[7] && !live_class_data[9]
                                            ? (<div className="d-flex flex-column">
                                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 50" width="20" height="20" style={{ margin: 'auto' }}> <circle cx="25" cy="25" r="20" fill="none" stroke="#D1D5DB" strokeWidth="8"></circle> <circle cx="25" cy="25" r="20" fill="none" stroke="#EF4444" strokeWidth="8" strokeDasharray="125.6" strokeDashoffset="62.8"> <animateTransform attributeName="transform" type="rotate" from="0 25 25" to="360 25 25" dur="1s" repeatCount="indefinite" /> </circle> </svg>
                                                <span style={{ fontSize: '8.5px', fontWeight: '600' }}>{t('courses.live_class.video_is_processing_text')}</span>
                                            </div>)
                                            : null
                                    }
                                    {/* Study Material Block */}
                                    {live_class_data[11]
                                        ? <>
                                            {live_class_data[7]
                                                ? <img src={images['separator.svg']} alt='' style={{ margin: '0 12px' }} />
                                                : null
                                            }
                                            <img src={images['study_material.svg']} alt='' onClick={() => showStudyMaterialModal([live_class_data[11][0][0], live_class_data[11][0][1], live_class_data[0], live_class_data[2]])} />
                                        </>
                                        : null
                                    }
                                </div>
                            </div>
                        </div>
                    </div>
                </Card.Body>
            </Card>
            {/* Modal for study material pdfs */}
            {study_material_data !== null
                ? <ShowStudyMaterialModal course_api_response={course_data} study_material_data={study_material_data} hideStudyMaterialModal={() => setStudyMaterialData(null)} is_video_pdf={false} />
                : null
            }
        </>
    )
}

export default LiveClassScheduleData