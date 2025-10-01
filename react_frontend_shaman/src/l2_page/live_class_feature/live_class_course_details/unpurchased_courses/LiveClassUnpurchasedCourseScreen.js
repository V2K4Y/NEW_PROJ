import { useState } from 'react';
import { convertTimeIntoHrsMinsOrSecs, formatDate, formatTimeWithLocalizedAMPM, overflow_multiline_text_style } from '../../../../Constant';
import { Card, Accordion } from 'react-bootstrap';
import styles from './LiveClassUnpurchasedCourseScreen.module.css';
import video_arrow from '../../../../assests/video_arrow.svg';
import { AiOutlineHourglass, AiFillPlayCircle } from "react-icons/ai";
import image_loader from "../../../../general_components/loader/iPhone_loading.gif";
import LiveClassLectures from './LiveClassLectures';
import CustomToggleAccordionButton from '../CustomToggleAccordionButton';
import { useTranslation } from 'react-i18next';
import useLiveClassUnpurchasedCourseScreen from '../../../../hooks/useLiveClassUnpurchasedCourseScreen';
import show_study_material_icon from '../../../../assests/study_material.svg';
import ShowStudyMaterialModal from '../../../../general_components/ShowStudyMaterialModal';
import separator_img from '../../../../assests/separator.svg';

const LiveClassUnpurchasedCourseScreen = ({ getZoomSDKCredentials, live_class_unpurchased_course_details, playVideo, course_data }) => {
    /*
        DS of 'free live class course_data'-
            0 - subject_id
            1 - [subject_name, teacher_name]
            2 - list of free live class data
                0 - live class course name
                1 - meeting_scheduled_date
                2 - subject_id
                3 - duration_minutes
                4 - id
                5 - zoom meeting id
                6 - zoom meeeting password
                7 - dropbox_recorded_video_id 
                8 - is_free
                9 - host_explicitly_ended_meeting 
                10 - live_stream_id
                11 - study_material
                12 - recording_enabled
    */

    const { t, i18n } = useTranslation();
    const [show_loader_img, setShowLoaderImg] = useState(true);
    const [study_material_data, setStudyMaterialData] = useState(null);

    const {subject_details, free_live_class_data} = useLiveClassUnpurchasedCourseScreen({live_class_unpurchased_course_details});

    const joinLiveClass = async (zoom_meeting_id, zoom_meeting_password, is_live_class_active, live_class_schedule_id) => {
        // To join the class if started
        if (zoom_meeting_id !== null && zoom_meeting_password !== null && is_live_class_active) {
            await getZoomSDKCredentials(zoom_meeting_id, zoom_meeting_password, live_class_schedule_id);
        }
    }

    const playDemoOrRecordedVideo = async (live_class_schedule_id = null, video_duration = null) => {
        // If live_class_schedule_id is not null then it's a recorded video else it's a demo video
        if (live_class_schedule_id !== null) {
            await playVideo(live_class_schedule_id, video_duration);
        } else {
            await playVideo();
        }
    }

    const showStudyMaterialModal = (data, e) => {
        e.stopPropagation();
        // DS of data = [pdf_id, pdf_name, video_id, video_name]
        setStudyMaterialData(data);
    }

    return (
        <>
            {live_class_unpurchased_course_details[10] !== null
                ? <Card className={styles.demo_video_card} onClick={() => { playDemoOrRecordedVideo() }}>
                    <Card.Body style={{ padding: '0rem' }}>
                        <div className="row">
                            <div className={`col-3 col-sm-2 col-md-2 ${styles.demo_video_img_container}`}>
                                <img className={styles.img_loader} loading='lazy' src={image_loader} alt='img-loader' style={{ display: show_loader_img ? 'block' : 'none', width: '1.7em' }}></img>
                                <img className={styles.demo_video_img} loading='lazy' src={live_class_unpurchased_course_details[10].replace("www.dropbox.com", "dl.dropbox.com")} alt='demo-img' onLoad={() => setShowLoaderImg(false)}></img>
                            </div>
                            <div className="col-7 col-sm-9 col-md-9 d-flex flex-column justify-content-center" style={{ margin: 'auto 0' }}>
                                <span className={`${styles.demo_video_title} ${styles.overflow_text}`} style={{ fontWeight: '500', fontSize: '0.9em' }}>{JSON.parse(live_class_unpurchased_course_details[9])[0]}</span>
                                <span className={`${styles.free_demo_text}`}>{t('courses.live_class.free_demo')}</span>
                            </div>
                            <div className="col-2 col-sm-1 col-md-1 m-auto">
                                <img style={{ width: '1.5em', transform: i18n.language === 'ar' ? 'rotate(180deg)' : '' }} src={video_arrow} alt='video-arrow'></img>
                            </div>
                        </div>
                    </Card.Body>
                </Card>
                : null
            }
            {free_live_class_data.length !== 0
                ? <>
                    <div style={{ marginBottom: '0.8rem', fontWeight: '600', fontFamily: 'poppins' }}>{t('courses.live_class.free_class')}</div>
                    <div className={` d-flex ${styles.free_live_class_container}`} >
                        {free_live_class_data.map((data) => {
                            return (
                                data.slice(-1)[0].map((lecture_data, lecture_idx) => {
                                    return (
                                        <Card className={styles.free_live_class} key={`idx_lecture${lecture_idx}`} onClick={() => { !lecture_data[7] && joinLiveClass(lecture_data[5], lecture_data[6], lecture_data[9], lecture_data[4]) }}>
                                            <Card.Body className='d-flex align-items-center' style={{ padding: '0rem' }}>
                                                <div className='d-flex flex-column w-100'>
                                                    {lecture_data[5] !== null && lecture_data[6] !== null && lecture_data[9]
                                                        ? <span className={styles.live_class_started}>
                                                            <span className={styles.live_class_text}></span>
                                                            <span> {t('courses.live_class.live')}</span>
                                                        </span>
                                                        : <div style={{ fontSize: '0.8rem' }}>
                                                            {(new Date() < new Date(lecture_data[1].replace(' ', 'T')))
                                                                ? t('courses.live_class.starts_on') + ' '
                                                                : t('courses.live_class.started_at') + ' '}
                                                            <div className={`d-inline-block ${styles.free_live_class_date_time}`}>
                                                                <div className="d-inline-block" style={{ backgroundColor: 'rgba(247, 200, 200, 0.75)', padding: '0px 4px' }}>
                                                                    {formatDate(lecture_data[1])}
                                                                </div>
                                                                <div className="d-inline-block" style={{ padding: '0px 4px' }}>
                                                                    {formatTimeWithLocalizedAMPM(lecture_data[1])}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    }
                                                    {data[1] !== null && data[1][0] !== null ? <div className={`${styles.free_live_class_subject} ${styles.overflow_text}`}>{data[1][0]}</div> : null}
                                                    <div className={styles.free_live_class_lecture_name} style={overflow_multiline_text_style}>{lecture_data[0]}</div>
                                                    <div className='row' style={{ lineHeight: '1.2', marginTop: '6px' }}>
                                                        <div className='col-8 d-flex flex-column justify-content-center'>
                                                            {data[1] !== null && data[1][1] !== null
                                                                ? <div className={styles.overflow_text} style={{ fontSize: '0.8rem' }}>{t('courses.live_class.by')} {data[1][1]}</div>
                                                                : null
                                                            }
                                                            <div>
                                                                <AiOutlineHourglass style={{ marginInlineStart: '-3px', color: '#9f1d1d' }} />
                                                                <span style={{ fontSize: '0.8rem', marginInlineStart: '2px' }}>
                                                                    {t('courses.live_class.duration')}: {convertTimeIntoHrsMinsOrSecs(lecture_data[3])}
                                                                </span>
                                                            </div>
                                                        </div>
                                                        <div className='col-4 d-flex justify-content-end align-items-center'>
                                                            {lecture_data[7]
                                                                    ? <AiFillPlayCircle style={{ color: 'rgb(182, 34, 34)', fontSize: '2.2rem' }} onClick={() => playDemoOrRecordedVideo(lecture_data[4], lecture_data[3])} />
                                                                    : lecture_data[12] && !lecture_data[7] && !lecture_data[9]
                                                                        ? (<div className='d-flex flex-column'>
                                                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 50" width="20" height="20" style={{ margin: 'auto' }}> <circle cx="25" cy="25" r="20" fill="none" stroke="#D1D5DB" strokeWidth="8"></circle> <circle cx="25" cy="25" r="20" fill="none" stroke="#EF4444" strokeWidth="8" strokeDasharray="125.6" stroke-dashoffset="62.8"> <animateTransform attributeName="transform" type="rotate" from="0 25 25" to="360 25 25" dur="1s" repeatCount="indefinite" /> </circle> </svg>
                                                                            <span style={{ fontSize: '8.5px', fontWeight: '500', textAlign: 'center' }}>{t('courses.live_class.video_is_processing_text')}</span>
                                                                        </div>)
                                                                        : null
                                                            }
                                                            {/* Study Material Block */}
                                                            {lecture_data[11]
                                                                ? <>
                                                                    {/* Show separator if lecture has a play button, OR lecture is still processing (and not playable or live */}
                                                                    {lecture_data[7] || (lecture_data[12] && !lecture_data[7] && !lecture_data[9])
                                                                        ? <img src={separator_img} alt='icon' style={{ margin: '0 7px 0 5px' }} />
                                                                        : null
                                                                    }
                                                                    <img src={show_study_material_icon} alt='icon' onClick={(e) => showStudyMaterialModal([lecture_data[11][0][0], lecture_data[11][0][1], lecture_data[4], lecture_data[0]], e)} width={25} height="auto" />
                                                                </>
                                                                : null
                                                            }
                                                        </div>
                                                    </div>
                                                </div>
                                            </Card.Body>
                                        </Card>
                                    )
                                })
                            )
                        })}
                        {/* Modal for study material pdfs */}
                        {study_material_data !== null
                            ? <ShowStudyMaterialModal course_api_response={course_data} study_material_data={study_material_data} hideStudyMaterialModal={() => setStudyMaterialData(null)} is_video_pdf={false} />
                            : null
                        }
                    </div>
                </>
                : null
            }
            {subject_details.length !== 0
                ? <>
                    <div className={styles.subject_lecture_title}>{t('courses.live_class.sub')}</div>
                    <Accordion defaultActiveKey={subject_details.length === 1 ? '0' : ''} alwaysOpen={subject_details.length === 1 ? false : true}>
                        {subject_details.map((data, idx) => {
                            return (
                                <div className={styles.accordion_container} key={data[0]} style={{ marginBottom: '0.8rem', borderRadius: '0.25rem', boxShadow: '1.5px 1.5px 6px 0px rgba(0, 0, 0, 0.1)' }}>
                                    <div className={styles.accordion_button_container}>
                                        <CustomToggleAccordionButton translate={t} app_language={i18n.language} eventKey={`${idx}`} subject_name={data[1][0]} teacher_name={data[1][1]} />
                                    </div>
                                    {data.slice(-1)[0].map((lecture_data, lecture_idx) => {
                                        return (
                                            <Accordion.Collapse eventKey={`${idx}`} key={`idx_sub${lecture_idx}`}>
                                                <LiveClassLectures lecture_idx={lecture_idx} lecture_name={lecture_data[0]} lecture_date={lecture_data[1]} lecture_duration={lecture_data[3]} />
                                            </Accordion.Collapse>
                                        )
                                    })}
                                </div>
                            )
                        })}
                    </Accordion>
                </>
                : <>
                    <div className={styles.subject_lecture_title}>{t('courses.live_class.lecture')}</div>
                    <div style={{ boxShadow: '1.5px 1.5px 6px 0px rgba(0, 0, 0, 0.1)' }}>
                        {live_class_unpurchased_course_details[11].map((lecture_data, lecture_idx) => {
                            return (
                                <div className={styles.accordion_container} key={`lec_ind${lecture_idx}`}>
                                    <LiveClassLectures lecture_idx={lecture_idx} lecture_name={lecture_data[0]} lecture_date={lecture_data[1]} lecture_duration={lecture_data[3]} />
                                </div>
                            )
                        })}
                    </div>
                </>
            }
        </>
    )
}

export default LiveClassUnpurchasedCourseScreen