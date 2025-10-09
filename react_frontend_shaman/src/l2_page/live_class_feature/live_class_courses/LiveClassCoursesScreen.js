import { useCallback, useEffect, useState } from 'react';
import LiveClassCoursesCards from './LiveClassCoursesCards';
import CourseBanners from '../../../general_components/CourseBanners';
import LiveClassCourseDetails from '../live_class_course_details/LiveClassCourseDetails';
import Search from '../../../general_components/Search/Search';
import { useTranslation } from 'react-i18next';

const LiveClassCoursesScreen = ({ state, handlers }) => {
    const { currency, username, live_class_course_cards_data, language_json } = state;
    const { paymentSuccessCallback } = handlers;

    const {t} = useTranslation();
    const [live_class_course_data, setLiveClassCourseData] = useState(null);
    const [search_filter_data, setSearchFilterData] = useState(live_class_course_cards_data);

    const handleSetFilteredData = useCallback((data) => {
        setSearchFilterData(data);
    }, []);

    useEffect(() => {
        // 'search_filter_data' is initialized only once from live_class_course_cards_data. 
        // So if 'live_class_course_cards_data' changes later, search_filter_data does not automatically update, because React state doesn’t "sync" with props/state unless explicitly handled.
        setSearchFilterData(live_class_course_cards_data);
    }, [live_class_course_cards_data])

    return (
        live_class_course_cards_data !== null && language_json !== null
            ? <>
                <div className="h-100" style={{  padding: '0.8em' }}>
                    <div className={`row ${search_filter_data?.length === 0 ? 'h-100' : ''}`}>
                        <div className="col-12">
                            <CourseBanners banner_data={live_class_course_cards_data} bannerClickHandler={(course_data) => setLiveClassCourseData(course_data)} is_live_class_banner={true} />
                            <div className="row" style={{ ...(search_filter_data?.length === 0 && { flexGrow: 1, height: '68%', }) }}>
                                {live_class_course_cards_data.length > 1
                                    ? <Search data_to_be_filtered={live_class_course_cards_data} setFilteredData={handleSetFilteredData} is_folder_screen={false} search_placeholder={t('courses.search_placeholder.course')} />
                                    : null
                                }
                            </div >
                        </div>
                        {search_filter_data?.map((data, index) => {
                            return (
                                <div className={`col-md-6 col-sm-6 ${index % 2 === 1 ? 'ps-md-0 ps-sm-0' : ''}`} key={data[0]}>
                                    <LiveClassCoursesCards paymentSuccessCallback={paymentSuccessCallback} data={data} currency={currency} username={username} language_json={language_json} />
                                </div>
                            )
                        })}
                    </div>
                </div>
                {live_class_course_data !== null
                    ? <LiveClassCourseDetails paymentSuccessCallback={paymentSuccessCallback} course_data={live_class_course_data} language_json={language_json} currency={currency} username={username} hideCourseDetailsScreen={() => setLiveClassCourseData(null)} />
                    : null
                }
            </>
            : null
    )
}

export default LiveClassCoursesScreen