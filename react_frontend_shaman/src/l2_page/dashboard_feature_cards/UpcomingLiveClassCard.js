import { useState } from 'react';
import styles from './UpcomingLiveClassCard.module.css';
import { Card } from 'react-bootstrap';
import clock_icon from './assets/clock_icon.png';
import gray_clock_icon from './assets/clock_icon_gray.png';
import { formatDate, formatTimeWithLocalizedAMPM } from '../../Constant';
import LiveClassCourseDetails from '../live_class_feature/live_class_course_details/LiveClassCourseDetails';
import { useTranslation } from 'react-i18next';

const UpcomingLiveClassCard = ({ state, handlers }) => {
    const {t, i18n} = useTranslation();
    const [live_class_course_data, setLiveClassCourseData] = useState(null);

    const {username, upcoming_live_class_card_data, language_json, live_class_course_cards_data, currency} = state;
    const {tabSwitchL2Page, paymentSuccessCallback} = handlers;

    const getRelativeDayType = (date_str) => {
        const date = new Date(date_str);
        const today = new Date();
        const tomorrow = new Date();
        tomorrow.setDate(today.getDate() + 1);

        // Normalize times
        today.setHours(0, 0, 0, 0);
        tomorrow.setHours(0, 0, 0, 0);
        date.setHours(0, 0, 0, 0);

        if (date.getTime() === today.getTime()) return t('courses.live_class.today');
        if (date.getTime() === tomorrow.getTime()) return t('courses.live_class.tomorrow');
        return null;
    }

    const addMinutes = (date_str, minutes) => {
        // Fix format: Replace space with 'T' and ensure proper timezone parsing
        let iso_str = date_str.replace(' ', 'T');
        // If it ends with '+00' or similar, make it ISO 8601 compatible
        if (!iso_str.endsWith('Z') && iso_str.includes('+')) {
            iso_str = iso_str.replace(/\+00$/, 'Z');
        }
        const date = new Date(iso_str);
        date.setMinutes(date.getMinutes() + minutes);
        return date.toISOString();
    }

    const openLiveClassCourse = (course_id) => {
         const matched_course = live_class_course_cards_data.find(data => data[0] === course_id);
        if (matched_course) {
            setLiveClassCourseData(matched_course);
        }
    }

    const getDayOrdate = (date) => {
        const get_relative_date_type = getRelativeDayType(date);
        return [t('courses.live_class.today'), t('courses.live_class.tomorrow')].includes(get_relative_date_type)
            ? get_relative_date_type
            : formatDate(date);
    }

    return (
        <div>
            {upcoming_live_class_card_data && upcoming_live_class_card_data.length > 0
                ? <div className='row'>
                    <div className='col-12'>
                        <div className='row'>
                            <div className='col-12'>
                                <div className='row'>
                                    <div className='col-9 col-md-10 col-sm-10'>
                                        <div className={styles.course_heading}>{t('courses.live_class.upcoming_live_class_heading')}</div>
                                    </div>
                                    <div className='col-3 col-md-2 col-sm-2'>
                                        <div className={styles.view_all} onClick={() => { tabSwitchL2Page(4) }}>{t('courses.common_btn_txt.view_all')}</div>
                                    </div>
                                </div>
                                <div className={styles.course_sub_heading}>{t('courses.live_class.sub_title')}</div>
                            </div>
                        </div>
                        <div className='row m-0' style={{ overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: '0.5em', minHeight: '100px' }}>
                            {upcoming_live_class_card_data && upcoming_live_class_card_data.length > 0
                                ? upcoming_live_class_card_data.slice(0,3).map((data, index) => (
                                    <div className='col-10 col-sm-7 col-md-6 p-0 d-flex align-items-stretch' key={index}>
                                        <Card style={{ width: '95%', borderRadius: '0.5rem', marginBottom: '12px' }} onClick={() => openLiveClassCourse(data[2])}>
                                            <Card.Header className={styles.card_header} style={{ background: [t('courses.live_class.today')].includes(getRelativeDayType(data[6])) ? '#B40000' : 'gray' }}>
                                                <div className='d-flex align-items-center' style={{ color: 'white', fontSize: '12px' }}>
                                                    <img src={[t('courses.live_class.today')].includes(getRelativeDayType(data[6])) ? clock_icon : gray_clock_icon} width={20} height={15} loading="lazy" style={{ marginRight: '5px' }} alt="icon" />
                                                    <div style={{ marginRight: '5px' }}>{getDayOrdate(data[6])}<span>,</span></div>
                                                    <div>{formatTimeWithLocalizedAMPM(data[6])} {t('courses.live_class.to')} {formatTimeWithLocalizedAMPM(addMinutes(data[6], data[7]))}</div>
                                                </div>
                                            </Card.Header>
                                            <Card.Body style={{ padding: '.5rem 0.5em', fontSize: '12px' }}>
                                                <div className='row' style={{padding: data[13]?.[0] && data[13]?.[1]  ? '' : '10px 0'}}>
                                                    <div className='col-9 align-self-center'>
                                                        <div className={`${data[13]?.[0] ? 'd-block' : 'd-none'} ${styles.subject_name}`}> {data[13]?.[0]} </div>
                                                        <div className={styles.lecture_name}>{data[3]}</div>
                                                        <div className={`${data[13]?.[1] ? 'd-block' : 'd-none'} ${styles.teacher_name}`} style={{ paddingBottom: '5px' }}>{t('courses.live_class.by')} {data[13]?.[1]}</div>
                                                    </div>
                                                    <div className='col-3 text-end'>
                                                        <button type="button" style={{ borderRadius: '3px', border: '1px solid #6c757d',color: '#000000', fontSize: '10px', margin: '5px 0' }}>{language_json[parseInt(data[14])].lang_code}</button>
                                                    </div>
                                                </div>
                                            </Card.Body>
                                        </Card>
                                    </div>
                                ))
                                : null
                            }
                        </div>
                    </div>
                </div>
                : null
            }
            {live_class_course_data !== null
                ? <LiveClassCourseDetails translate={t} app_language={i18n.language} course_data={live_class_course_data} language_json={language_json} currency={currency} paymentSuccessCallback={paymentSuccessCallback} username={username} hideCourseDetailsScreen={() => setLiveClassCourseData(null)}/>
                : null
            }
        </div>
    );
}

export default UpcomingLiveClassCard;