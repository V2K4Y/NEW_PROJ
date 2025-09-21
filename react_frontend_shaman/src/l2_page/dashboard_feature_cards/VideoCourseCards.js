import { useRef, useState } from 'react';
import { Card } from 'react-bootstrap';
import styles from './VideoCourseCards.module.css';
import playIcon from './assets/play_icon.svg'
import cameraIcon from './assets/camera_icon.svg'
import CardImages from '../../general_components/CardImage.js';
import { BASE_URL, formatDate, overflow_multiline_text_style } from '../../Constant';
import ShowParentOrListScreenModal from '../../general_components/ShowParentOrListScreen.js';
import { useTranslation } from 'react-i18next';

const VideoCourseCards = ({ state, handlers }) => {

    const {t, i18n} = useTranslation();
    const [show_next_modal, setShowNextModal] = useState(false);
    const video_course_id_ref = useRef(null);
    const {video_courses_data, video_course_api_response} = state;
    const {paymentSuccessCallback, updateVideoCourseDataInState} = handlers;

    const toggleNextModal = (video_course_id) => {
        // Checking sameness of "video_course_id" will prevent extra API call when the same video course is being opened twice consecutively
        if (video_course_id_ref.current === video_course_id) {
            setShowNextModal(true);
            return;
        }
        video_course_id_ref.current = video_course_id;
        updateVideoCourseDataInState(video_course_id, () => {
            setShowNextModal(true);
        });
    }

    return (
        <>
            {video_courses_data !== null
                ? <div className='mb-3'>
                    <div className='row'>
                        <div className='col-12'>
                            <div className={styles.course_heading}>{t('courses.video_course.title')}</div>
                            <div className={styles.course_sub_heading}>{t('courses.video_course.sub_title')}</div>
                        </div>
                    </div>
                    <div className='row m-0' style={{ overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: '0.5em', minHeight: '210px' }}>
                        {video_courses_data.map((data, index) => {
                            return (
                                <div className='col-5 col-sm-4 col-md-3 p-0 d-flex align-items-stretch' key={data[0]}>
                                    <Card className={styles.custom_video_card} onClick={() => toggleNextModal(data[0])}>
                                        <Card.Body className='d-flex flex-column align-items-center'>
                                            <div className='position-relative text-center' style={{ height: '4em', width: '100%' }}>
                                                <CardImages image_src={`${BASE_URL}${video_courses_data.length === 1 ? data[3] : data[2]}`} />
                                                <img className={styles.play_btn} src={playIcon} width={17} height={17} loading='lazy' alt="icon" />
                                            </div>
                                            <div className='d-flex align-items-center justify-content-center' style={{ minHeight: '40px', margin: '12px 3px 0' }}>
                                                <div className={styles.video_course_name} style={overflow_multiline_text_style}>{data[1]}</div>
                                            </div>
                                            {(video_courses_data.length === 1 ? data[8] : data[4]) !== null
                                                ? (video_courses_data.length === 1 ? data[7] : data[5]) === true
                                                    ? <div className={styles.video_course_validity}><span style={{ fontWeight: '600' }}>{t('courses.video_course.valid_till')} :&nbsp;</span>{video_courses_data.length === 1 ? formatDate(data[8]).split(',')[0] : formatDate(data[4]).split(',')[0]}</div>
                                                    : <div className={styles.video_course_validity}><span style={{ fontWeight: '600' }}>{t('courses.video_course.validity')} :&nbsp;</span>
                                                    {video_courses_data.length === 1 
                                                        ? (data[8] > 1 
                                                            ? data[8] + ' ' + t('courses.video_course.days') 
                                                            : data[8] + ' ' + t('courses.video_course.day')) 
                                                        : (data[4] > 1 
                                                            ? data[4] + ' ' + t('courses.video_course.days') 
                                                            : data[4] + ' ' + t('courses.video_course.day'))
                                                    }</div>
                                                : <span className={styles.video_course_validity}><span style={{ fontWeight: '600' }}>{t('courses.video_course.validity')}:&nbsp;</span> {t('courses.video_course.validity_unlimited')}</span>
                                            }
                                            <div className={`${styles.total_videos} d-flex align-items-center justify-content-center`}>
                                                <img src={cameraIcon} width={12} height={12} loading='lazy' alt="icon" />
                                                <span className={styles.total_videos_count}>{video_courses_data.length === 1 ? data[6].length : data[3]}</span>
                                                <span className={styles.videos_heading}>{video_courses_data.length === 1 ? (data[6].length > 1 ? t('courses.video_course.videos') : t('courses.video_course.video')) : data[3] > 1 ? t('courses.video_course.videos') : t('courses.video_course.video')}</span>
                                            </div>
                                            <div className={styles.view_course_btn}>{t('courses.common_btn_txt.view_course')}</div>
                                        </Card.Body>
                                    </Card>
                                </div>
                            )
                        })}
                    </div>
                </div>
                : null
            }
            {show_next_modal
                ? <ShowParentOrListScreenModal translate={t} app_language={i18n.language} paymentSuccessCallback={paymentSuccessCallback} course_api_response={video_course_api_response} hideModal={() => setShowNextModal(false)} is_video_course={true} />
                : null
            }
        </>
    )
}

export default VideoCourseCards;