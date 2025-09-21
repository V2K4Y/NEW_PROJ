import { useEffect, useState } from 'react';
import { BASE_URL, getParamValueOrPathNameFromMwebURL, overflow_multiline_text_style, removeAllQueryParameterFromURL, addCommaInPrice, formatDate } from '../../../Constant';
import { Card } from 'react-bootstrap';
import styles from './LiveClassCoursesCards.module.css';
import LiveClassCourseDetails from '../live_class_course_details/LiveClassCourseDetails';
import CardImages from '../../../general_components/CardImage';
import { useTranslation } from 'react-i18next';

 const LiveClassCoursesCards = ({ data,currency, paymentSuccessCallback, username, language_json }) => {

    const {t, i18n} = useTranslation();
    const [live_class_course_data, setLiveClassCourseData] = useState(null);

    useEffect(() => {
         const course_id = getParamValueOrPathNameFromMwebURL('lcco_id');
         if (course_id != null) {
            if (`${data[0]}` === course_id) {
                setLiveClassCourseData(data);
                // Removing query parameter from url once consumed so that further flow will not get affect due to the presence of it
                removeAllQueryParameterFromURL();
            }
         }
    }, [data])

    return (
        <>
            <Card className={styles.live_class_course_cards} onClick={() => { setLiveClassCourseData(data) }}>
                <Card.Body className='position-relative' style={{ padding: '0rem 1rem' }}>
                    {!data[10] && data[11]
                        ? <span className={`${styles.free_demo_tag} ${i18n.language === 'ar' ? styles.rtl_demo_tag_position : styles.ltr_demo_tag_position}`}>{t('courses.live_class.free_demo')}</span>
                        : null
                    }
                    <div className="row align-items-center m-0 w-100 h-100 position-absolute" style={{ top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }}>
                        <div className={`col-3 d-flex align-items-center ${styles.live_class_course_cards_img_container}`}>
                            <CardImages image_src={`${BASE_URL}${data[5]}`} />
                        </div>
                        <div className="col-9 d-flex flex-column justify-content-center" style={{ height: '100%', fontFamily: 'poppins', padding: '0 0.6rem' }}>
                            <span className={styles.live_class_course_name} style={overflow_multiline_text_style}>{data[1]}</span>
                            <span className={styles.live_class_course_cards_section}>{t('courses.live_class.available_in')}: {language_json?.[parseInt(data[3])]?.fullname || ''}</span>
                            <span className={styles.live_class_course_cards_section}>{t('courses.live_class.batch')}: {formatDate(data[8])} {t('courses.live_class.to')} {formatDate(data[9])}</span>
                            {!data[10]
                                ? <div style={{ fontSize: '0.9em' }}>
                                    {data[7] !== data[6] ? <span className={`d-inline-block ${styles.live_class_original_price}`}><del>{addCommaInPrice(currency, Math.ceil(data[7]))}</del></span> : null}
                                    {data[7] !== data[6] ? <span className={`d-inline-block ${styles.live_class_discount}`}>{Math.ceil(((data[7] - data[6]) / data[7]) * 100)}% {t('courses.live_class.off')}</span> : null}
                                    <span className={`d-inline-block ${styles.live_class_discount_price}`}>{addCommaInPrice(currency, Math.ceil(data[6]))}</span>
                                </div>
                                : null
                            }
                        </div>
                    </div>
                </Card.Body>
            </Card>
            {live_class_course_data !== null && language_json !== null
                ? <LiveClassCourseDetails translate={t} app_language={i18n.language} paymentSuccessCallback={paymentSuccessCallback} course_data={live_class_course_data} language_json={language_json} currency={currency} username={username} hideCourseDetailsScreen={() => setLiveClassCourseData(null)}/>
                : null
            }
        </>
    )
}

export default LiveClassCoursesCards;