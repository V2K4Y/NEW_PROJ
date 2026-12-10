import { useTranslation } from 'react-i18next';
import { Modal } from 'react-bootstrap';
import { Dashboard } from './Dashboard';
import ElibraryCourseComponent from './ElibraryCourseComponent';
import LiveClassCoursesScreen from '../live_class_feature/live_class_courses/LiveClassCoursesScreen';
import BottomNavigation from '../bottom_navigation/BottomNavigation';
import { custom_modal_styles } from '../../Constant';
import { getCOISavedInCookie } from '../../utils/getCOISavedInCookie';
import TestShimmerLoader from '../../general_components/loader/CourseListShimmerLoader';
import Header from '../HeaderL2';
import VideoCourseComponents from './VideoCourseComponents';
import CartPage from '../cart_page/cart_page';
import useElibraryCourseData from '../../hooks/useElibraryCourseData';
import useVideoCourseData from '../../hooks/useVideoCourseData';
import useLiveClassCourseData from '../../hooks/useLiveClassCourseData';
import useTestSeriesData from '../../hooks/useTestSeriesData';
import useLanguagesJSON from '../../hooks/useLanguageJson';

const L2Modal = ({ state, handlers, preserve_modal_show_state }) => {
    const { t } = useTranslation();
    const {l2_id, l2_name, app_features_data, user_data, is_live_class_enabled, app_data} = state;
    const {toggleModal, updateUserDataState, toggleLoginModal, testAppToggleModal} = handlers
    const currency = app_features_data.currency !== undefined ? app_features_data.currency : '₹';
    const language_json = useLanguagesJSON();
console.log('l2 modal render');
    // For test series and bottom navigation
    const {
        show_shimmer_test_page_modal,
        iframe_url_test_tab,
        iframe_url_cart_page,
        ref_l2_modal,
        ref_test_page_iframe,
        ref_bottom_navigation,
        ref_bottom_navigation_tabs,
        elibrary_ref,
        video_ref,
        tabSwitch,
        updateTestPageLangauge,
        setIframeUrlCartPage,
        postPurchaseTestSeriesCallback
    } = useTestSeriesData({l2_id, l2_name, app_features_data, user_data, preserve_modal_show_state, testAppToggleModal});

    // For elibrary data
    const {
        elibrary_courses_data,
        elibrary_course_api_response,
        updateELibraryCourseDataInState
    } = useElibraryCourseData({ app_features_data, l2_id });

    // For video course data
    const {
        video_courses_data,
        video_course_api_response,
        updateVideoCourseDataInState
    } = useVideoCourseData({ app_features_data, l2_id });

    // For live class data
    const {
        live_class_course_cards_data,
        upcoming_live_class_card_data,
    } = useLiveClassCourseData({ app_features_data, l2_id });

    return (
        <>
            <Modal ref={ref_l2_modal} show={true} fullscreen={true}>
                {show_shimmer_test_page_modal 
                    ? <TestShimmerLoader show_hide_banner={false} is_curved_header={true} is_bottom_nav={true} is_test_section={true} />
                    : null
                }
                <Header
                    state={{
                        l2_id,
                        l2_name,
                        user_data,
                        app_features_data,
                        app_data,
                        is_live_class_enabled
                    }}
                    handlers={{
                        updateTestPageLangauge: (lang_id) => updateTestPageLangauge(lang_id),
                        toggleL2Modal: toggleModal,
                        toggleLoginModal: toggleLoginModal,
                        testAppToggleModal: testAppToggleModal,
                        updateUserDataState: updateUserDataState
                    }}
                />
                <Modal.Body style={custom_modal_styles.modal_body}>
                    <div ref={ref_bottom_navigation_tabs[0]} className="container" style={{ display: 'none' }}>
                        <Dashboard
                            state={{
                                l2_id,
                                l2_name,
                                currency,
                                user_data,
                                app_features_data,
                                language_json,
                                elibrary_courses_data,
                                elibrary_course_api_response,
                                video_courses_data,
                                video_course_api_response,
                                live_class_course_cards_data,
                                upcoming_live_class_card_data
                            }}
                            handlers={{
                                paymentSuccessCallback: () => { toggleModal(...getCOISavedInCookie(), true) },
                                tabSwitch: (idx, l3_id) => tabSwitch(idx, l3_id),
                                updateELibraryCourseDataInState,
                                updateVideoCourseDataInState
                            }}
                        />
                    </div>
                    <div ref={ref_bottom_navigation_tabs[1]} style={{ display: 'none', height: '100%' }}>
                        <iframe ref={ref_test_page_iframe} src={iframe_url_test_tab} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} ></iframe>
                    </div>
                    <div ref={ref_bottom_navigation_tabs[2]} style={{ display: 'none', height: '100%' }}>
                        {/*  
                            1. - "ref={(ref) => this.parentRef = ref}"" Pass reference to Parent Component
                            2. - refrence = https://stackoverflow.com/questions/37647061/how-do-i-access-refs-of-a-child-component-in-the-parent-component#answer-46467721
                        */}
                        <ElibraryCourseComponent
                            state={{
                                app_features_data,
                                elibrary_courses_data,
                                elibrary_course_api_response,
                            }}
                            handlers={{ 
                                toggleModal: () => { toggleModal(...getCOISavedInCookie(), true) },
                                updateELibraryCourseDataInState
                            }}
                            elibrary_ref={elibrary_ref}
                        />
                    </div>
                    <div ref={ref_bottom_navigation_tabs[3]} style={{ display: 'none', height: '100%' }}>
                        <VideoCourseComponents
                            state={{ app_features_data, l2_id, video_courses_data, video_course_api_response }}
                            handlers={{ 
                                toggleModal: () => { toggleModal(...getCOISavedInCookie(), true) },
                                updateVideoCourseDataInState
                            }}
                            video_ref={video_ref}
                        />
                    </div>
                    {/* Height 100% is necessary here to show the images of courses not available in center on live class screen */}
                    <div ref={ref_bottom_navigation_tabs[4]} style={{ display: 'none', height: '100%' }}>
                        { app_features_data.ft_allow_live_classes && live_class_course_cards_data !== null
                            ? <LiveClassCoursesScreen
                                state={{
                                    username: user_data.name,
                                    currency,
                                    live_class_course_cards_data,
                                    language_json
                                }}
                                handlers={{ 
                                    paymentSuccessCallback: () => { toggleModal(...getCOISavedInCookie(), true) },
                                }}
                            />
                            : null
                        }
                    </div>
                </Modal.Body>
                <BottomNavigation translate={t} tabSwitchL2Page={(idx_tab) => { tabSwitch(idx_tab) }} ref={ref_bottom_navigation} app_features_data={app_features_data} />
            </Modal>
            {iframe_url_cart_page 
                ? <CartPage
                    translate={t}
                    iframe_url_cart_page={iframe_url_cart_page} 
                    resetCartPageModalState={() => setIframeUrlCartPage(null)}
                    paymentSuccessCallback={() => { 
                        toggleModal(...getCOISavedInCookie(), true)
                        postPurchaseTestSeriesCallback()
                    }} 
                />
                : null
            }
        </>
    )
}

export default L2Modal