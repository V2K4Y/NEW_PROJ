import { useRef } from 'react';
import { Card } from 'react-bootstrap';
import styles from './ProgressList.module.css';
import 'react-circular-progressbar/dist/styles.css';
import { getCourseOrExamKeyword, overflow_multiline_text_style } from '../../Constant';
import totalIcons from './assets/total_test_icons.webp'
import examBanner from './assets/exam_banner.webp'
import { useTranslation } from 'react-i18next';

const ProgressList = ({tabSwitch, l3_insight}) => {
    const {t} = useTranslation();
    const ref_progress_card_container = useRef(null);

    const openTestTab = (l3_id) => {
        tabSwitch(1, l3_id);
    }

    return (
        <div className="row">
            <div className="col-12">
                <div className={styles.test_series_heading}>{t('courses.testseries.title')}</div>
                <div className={styles.test_series_sub_content}>{t('courses.testseries.sub_title_part_1')} {t(`courses.course_or_exam_keyword.${getCourseOrExamKeyword(true)}`)} {t('courses.testseries.sub_title_part_2')}</div>
                <div className="row">
                    <div className={`text-center d-flex flex-row flex-nowrap overflow-auto ${styles.progress_card_container}`} ref={ref_progress_card_container}>
                        {l3_insight.map((data, idx) => {
                            return (
                                <div key={`progress_list${idx}`}>
                                    <Card className={`position-relative ${styles.progress_card}`}>
                                        <img className={`${styles.card_icon}`} src={examBanner} width={41} height={42} alt="icon" />
                                        <div className='d-flex align-items-center' style={{ height: '3.5em' }}>
                                            <div className={styles.progress_cards_heading_container} style={overflow_multiline_text_style}>{data[0]}</div>
                                        </div>
                                        <div className={`${styles.total_tests} d-flex align-items-center justify-content-center`}>
                                                <img src={totalIcons} width={12} height={14} alt="icon" />
                                                <span className={styles.total_test_count}>{data[2]}</span>
                                                <span style={{ marginTop: '1px' }}>{t('courses.testseries.tests')}</span>
                                            </div>
                                        <div className={styles.percent_completed}>
                                            <div style={{ margin: '3px 0px' }}><b>{Math.ceil(data[1] * 100 / data[2])}%</b> {t('courses.testseries.completed')}</div>
                                            <div>
                                                <div style={{ backgroundColor: '#efc9c1' }}>
                                                    <div style={{ width: `${data[1] * 100 / data[2]}%`, height: '2px', backgroundColor: 'rgb(189, 18, 45)' }}></div>
                                                </div>
                                            </div>
                                        </div>
                                        <button onClick={() => openTestTab(data[3])} style={{ display: data[1] === 0 ? 'block' : 'none' }} className={styles.start_button}> {t('courses.testseries.start_btn_txt')} </button>
                                        <button onClick={() => openTestTab(data[3])} style={{ display: data[1] !== 0 ? 'block' : 'none' }} className={styles.start_button}> {t('courses.testseries.start_resume_txt')} </button>
                                    </Card>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    )
}

export default ProgressList