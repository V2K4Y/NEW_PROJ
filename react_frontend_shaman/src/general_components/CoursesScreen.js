import { useCallback, useState } from 'react'
import { BASE_URL, formatDate, overflow_multiline_text_style } from '../Constant';
import { Card } from 'react-bootstrap';
import styles from './CoursesScreen.module.css';
import arrow from '../assests/video_arrow.svg';
import CardImages from './CardImage';
import Search from './Search/Search';
import { useTranslation } from 'react-i18next';

const CoursesScreen = ({ courses_data, course_feature, courseClickHandler }) => {
    const { t, i18n } = useTranslation();
    const [search_filter_data, setSearchFilterData] = useState(courses_data);

    const handleSetFilteredData = useCallback((data) => {
        setSearchFilterData(data);
    }, []);

    return (
        <>
            <div className='row' style={{ margin: '0 0.1em', height: search_filter_data?.length === 0 ? '65%' : '' }} >
                {courses_data.length > 1
                    ? <Search data_to_be_filtered={courses_data} setFilteredData={handleSetFilteredData} is_folder_screen={false} search_placeholder={t('courses.search_placeholder.course')} />
                    : null
                }
                {search_filter_data?.map((data) => {
                    return (
                        <div className='col-12 col-md-6 col-sm-6' key={data[0]}>
                            <Card className={styles.course_cards} onClick={() => { courseClickHandler(data[0]) }}>
                                <Card.Body style={{ padding: '0.4rem' }}>
                                    <div className="row" style={{minHeight: '3.85em', alignItems: 'center'}}>
                                        <div className={`col-3 ${styles.course_cards_img_container}`}>
                                            <CardImages image_src={`${BASE_URL}${data[2]}`} />
                                        </div>
                                        <div className="col-7" style={{ margin: 'auto 0' }}>
                                            <div className="row">
                                                <span className={`col-12 ${styles.course_section}`} style={{...overflow_multiline_text_style}}>{data[1]}</span>
                                            </div>
                                            <div className="row">
                                                <span className={`col-12 ${styles.course_section}`} style={{ color: '#9f1d1d', fontWeight: '400', fontSize: '0.75em' }}>
                                                    {data[3]} {data[3] > 1 ? course_feature + (i18n.language === 'en' ? 's' : '') : course_feature}&nbsp;
                                                    {data[4] !== undefined && data[4] !== null && [t('courses.video_course.video')].includes(course_feature)
                                                        ? data[5]
                                                            ? `| ${t('courses.video_course.valid_till')}: ${formatDate(data[4])}`
                                                            : `| ${t('courses.video_course.validity')}: ${data[4]} ${data[4] > 1 ? ' ' + t('courses.video_course.days') : ' ' + t('courses.video_course.day')}`
                                                        : null
                                                    }
                                                </span>
                                            </div>
                                        </div>
                                        <div className="col-2 m-auto">
                                            <img style={{ width: '1.8em', transform: i18n.language === 'ar' ? 'rotate(180deg)' : '' }} src={arrow} alt='arrow'></img>
                                        </div>
                                    </div>
                                </Card.Body>
                            </Card>
                        </div>
                    )
                })}
            </div>
        </>
    )
}

export default CoursesScreen;