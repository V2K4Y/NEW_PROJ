import OfferBanner from "../offer_banner/OfferBanner";
import Stats from "../Stats";
import UpcomingLiveClassCard from "../dashboard_feature_cards/UpcomingLiveClassCard";
import LiveClassCourseCardsDashboard from "../dashboard_feature_cards/LiveClassCourseCardsDashboard";
import VideoCourseCards from "../dashboard_feature_cards/VideoCourseCards";
import ELibraryCourseCards from "../dashboard_feature_cards/ELibraryCourseCards";
import ProgressList from "../progress_list/ProgressList";
import DailyNewsAndCurrentAffairs from "../DailyNewsAndCurrentAffairs";
import Quizzes from "../latest_quizzes/Quizzes";
import CurrentAffairs from "../current_affairs/CurrentAffairs";
import Articles from "../articles/Articles";
import { isAppOpenedByAppleUserLooseCheck } from "../../Constant";
import { useTranslation } from "react-i18next";
import useArticlesData from "../../hooks/useArticlesData";
import useDashboardQuizAndTestInsights from "../../hooks/useDashboardQuizAndTestInsights";

export function Dashboard({ state, handlers }) {
    const {t} = useTranslation();
    const {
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
    } = state;

    const {
        paymentSuccessCallback,
        tabSwitch,
        updateELibraryCourseDataInState,
        updateVideoCourseDataInState
    } = handlers;

    const {article_url, article_exam_page_data} = useArticlesData({ l2_id, l2_single_allowed: app_features_data.ft_allow_l2_single });

    const {
        l2_details_ds,
        l3_insight,
        quiz_insight,
        refreshQuizzesData
    } = useDashboardQuizAndTestInsights(l2_id);

    return (
        <>
            {/* Display offer banners only in live apps, as clients may include banners promoting other platforms, which can lead to Apple rejecting the app */}
            {!isAppOpenedByAppleUserLooseCheck() && (
                <OfferBanner paymentSuccessCallback={paymentSuccessCallback} l2_id={l2_id} />
            )}
            {/* Show fetaure Stats */}
            <Stats
                translate={t}
                app_features_data={app_features_data}
                l2_details_ds={l2_details_ds}
                currency={currency}
            />
            {/* Show Upcoming Live class cards */}
            {app_features_data.ft_allow_live_classes !== 0 && upcoming_live_class_card_data && language_json !== null && (
                <UpcomingLiveClassCard
                    state={{
                        username : user_data.name,
                        upcoming_live_class_card_data,
                        language_json,
                        live_class_course_cards_data,
                        currency
                    }}
                    handlers={{ tabSwitchL2Page: tabSwitch, paymentSuccessCallback }}
                />
            )}
            {/* Show Live Course Cards */}
            {app_features_data.ft_allow_live_classes !== 0 && live_class_course_cards_data && language_json !== null && (
                <LiveClassCourseCardsDashboard
                    state={{
                        username: user_data.name,
                        language_json,
                        live_class_course_cards_data,
                        currency
                    }}
                    handlers={{ paymentSuccessCallback }}
                />
            )}
            {/* Show Video Course Cards */}
            {app_features_data.video_course_ids?.length > 0 && (
                <VideoCourseCards
                    state={{ video_courses_data, video_course_api_response }}
                    handlers={{ 
                        paymentSuccessCallback,
                        updateVideoCourseDataInState
                    }}
                />
            )}
            {/* Show E-Library Course Cards */}
            {app_features_data.ft_allow_e_library !== 0 && (
                <ELibraryCourseCards
                    state={{
                        l2_id,
                        elibrary_courses_data,
                        elibrary_course_api_response,
                    }}
                    handlers={{ 
                        paymentSuccessCallback,
                        updateELibraryCourseDataInState
                    }}
                />
            )}
            {/* Test Cards showing progress */}
            <ProgressList
                translate={t}
                l3_insight={l3_insight}
                tabSwitch={tabSwitch}
            />
            {/* Daily News and Current Affairs Cards */}
            {app_features_data.ft_show_news_and_current_affairs && (
                <DailyNewsAndCurrentAffairs />
            )}
            {/* Quiz list */}
            {language_json !== null && (
                <Quizzes
                    translate={t}
                    refreshQuizzesData={refreshQuizzesData}
                    quiz_insight={quiz_insight}
                    language_json={language_json}
                />
            )}
            {/* Current Affairs List */}
            {app_features_data.ft_show_news_and_current_affairs && (
                <CurrentAffairs />
            )}
            {/* Article Section */}
            {(article_exam_page_data.length > 0 || article_url) && (
                <Articles
                    translate={t}
                    article_url={article_url}
                    l2_name={l2_name}
                    article_data={article_exam_page_data}
                />
            )}
        </>
    );
}