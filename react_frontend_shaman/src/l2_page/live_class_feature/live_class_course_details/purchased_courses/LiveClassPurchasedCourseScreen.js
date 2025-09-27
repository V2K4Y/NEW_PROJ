import { importAllImages } from '../../../../Constant';
import styles from './LiveClassPurchasedCourseScreen.module.css';
import LiveClassScheduleData from './LiveClassScheduleData';
import { Form } from 'react-bootstrap';
import LiveClassGroupBySubjectAccordion from './LiveClassGroupBySubjectAccordion';
import Search from '../../../../general_components/Search/Search';
import { useTranslation } from 'react-i18next';
import useLiveClassPurchasedCourseScreen from '../../../../hooks/useLiveClassPurchasedCourseScreen';

const images = importAllImages(require.context('../../assets', false, /\.(gif|jpe?g|svg)$/));

const LiveClassPurchasedCourseScreen = (props) => {

    const { t } = useTranslation();

    const { live_class_purchased_course_details } = props;

    const {
        active_live_class_data,
        inactive_live_class_data,
        is_active_live_class_tab,
        subject_wise_sorting,
        search_filter_data,
        toggleLiveClassScreen,
        toggleSubjectAndDateWiseData,
        checkLiveClassScheduleAvailability,
        getCommonProps,
        getSearchProps,
        showSearch
    } = useLiveClassPurchasedCourseScreen(props);

    return (
        <div className=' d-flex flex-column' style={{ height: '84%' }}>
            <div className={`row  ${styles.live_class_header_tab}`}>
                <div className={`col text-center ${is_active_live_class_tab ? styles.active_tab_list : styles.inactive_tab_list}`} onClick={() => toggleLiveClassScreen(true, active_live_class_data)}>{t('courses.live_class.upcoming_classes')}</div>
                <div className={`col text-center ${!is_active_live_class_tab ? styles.active_tab_list : styles.inactive_tab_list}`} onClick={() => toggleLiveClassScreen(false, inactive_live_class_data)}>{t('courses.live_class.past_classes')}</div>
            </div>
            <div style={{ flexGrow: '1' }}>
                {checkLiveClassScheduleAvailability()
                    ? Object.entries(JSON.parse(live_class_purchased_course_details.course_description).subjects).length > 0
                        ? <div className="toggle_data_conatainer">
                            <div className='d-flex justify-content-between' style={{ margin: '10px 0', borderRadius: '8px', padding: '6px 6px', backgroundColor: 'rgba(128, 128, 128, 0.07)' }}>
                                <div className='d-flex align-items-center' style={{ fontSize: '16px', fontWeight: '600' }}>{t('courses.live_class.group_by_subject')}</div>
                                <Form><Form.Switch checked={subject_wise_sorting} onChange={toggleSubjectAndDateWiseData} /></Form>
                            </div>
                        </div>
                        : null
                    : null
                }
                <div style={{ display: is_active_live_class_tab ? 'block' : 'none', height: '100%' }}>
                    <div className={`row ${search_filter_data['active']?.length === 0 ? 'h-100' : ''}`}>
                        {showSearch('active_live_class_data')
                            ? <Search {...getSearchProps('active_live_class_data')} />
                            : null
                        }
                        {search_filter_data['active']?.length !== 0 && search_filter_data['active']?.map((data, index) => {
                            return (
                                <div className={`${subject_wise_sorting ? 'col-12' : 'col-md-6 col-sm-6'} ${!subject_wise_sorting && index % 2 === 1 ? 'ps-md-0 ps-sm-0' : ''}`} key={data[0]}>
                                    {subject_wise_sorting
                                        ? <LiveClassGroupBySubjectAccordion {...getCommonProps(data, true)} />
                                        : <LiveClassScheduleData {...getCommonProps(data, true)} />
                                    }
                                </div>
                            )
                        })}
                    </div>
                </div>
                <div style={{ display: !is_active_live_class_tab ? 'block' : 'none', height: '100%' }}>
                    <div className={`row ${search_filter_data['inactive']?.length === 0 ? 'h-100' : ''}`}>
                        {showSearch('inactive_live_class_data')
                            ? <Search {...getSearchProps('inactive_live_class_data')} />
                            : null
                        }
                        {search_filter_data['inactive']?.length !== 0 && search_filter_data['inactive']?.map((data, index) => {
                            return (
                                <div className={`${subject_wise_sorting ? 'col-12' : 'col-md-6 col-sm-6'} ${!subject_wise_sorting && index % 2 === 1 ? 'ps-md-0 ps-sm-0' : ''}`} key={data[0]}>
                                    {subject_wise_sorting
                                        ? <>
                                            <LiveClassGroupBySubjectAccordion {...getCommonProps(data)} />
                                        </>
                                        : <>
                                            <LiveClassScheduleData {...getCommonProps(data)} />
                                        </>
                                    }
                                </div>
                            )
                        })}
                    </div>
                </div>
            </div>
            {!checkLiveClassScheduleAvailability()
                ? <div className={`d-flex justify-content-center align-items-center h-100 ${styles.live_class_not_available}`}>
                    <div>
                        <img className={styles.live_class_not_available_img} loading='lazy' src={images['unpurchased_course.svg']} alt='course not availabe'></img>
                        <div className={styles.live_class_not_available_msg}>
                            {is_active_live_class_tab ? t('courses.live_class.no_upcoming_class') : t('courses.live_class.no_past_class')}!
                        </div>
                    </div>
                </div>
                : null
            }
        </div>
    )
}

export default LiveClassPurchasedCourseScreen