import { useTranslation } from "react-i18next";
import CartPage from "../cart_page/cart_page";
import CurrentAffairs from "../current_affairs/CurrentAffairs";
import DailyNews from "../daily_news/DailyNews";
import L2Sidebar from "../l2_sidebar/L2Sidebar";
import OpenHomepageModal from "../OpenHomepageModal";
import TestQuizOrReportModal from "../TestQuizOrReportModal";
import AddMoreExamsScreen1 from "../../add_more_exams1/AddMoreExamsScreen1";

export default function MapMwebPage({ state, handlers }) {
    // This component opens the required page based on the mweb_page state value

    const {t, i18n} = useTranslation();
console.log("mapmwebpage renders");
    const {
        mweb_page,
        user_data,
        app_data,
        app_features_data,
        iframe_url_cart_page,
        iframe_url_test_app
    } = state;

    const {
        resetMwebPageState,
        toggleLoginModal,
        toggleL2Modal,
        paymentSuccessCallback,
        hideTestAppModal,
        testAppToggleModal,
        updateUserDataState,
        resetCartPageModalState
    } = handlers

    const map_component = {
        current_affairs: (
            <CurrentAffairs
                hide_ca_mini_list
                mweb_page={mweb_page}
            />
        ),
        daily_news: (
            <DailyNews
                mweb_page={mweb_page}
            />
        ),
        my_profile: (
            <L2Sidebar
                translate={t}
                app_language={i18n.language}
                user_data={user_data}
                app_data={app_data}
                app_features_data={app_features_data}
                mweb_page={mweb_page}
                testAppToggleModal={testAppToggleModal}
                updateUserDataState={updateUserDataState}
            />
        ),
        homepage: (
            <OpenHomepageModal
                resetMwebPageState={resetMwebPageState}
                user_data={user_data}
                app_data={app_data}
                toggleLoginModal={toggleLoginModal}
                toggleL2Modal={toggleL2Modal}
            />
        ),
        cart_page: (
            <CartPage
                translate={t}
                iframe_url_cart_page={iframe_url_cart_page}
                paymentSuccessCallback={paymentSuccessCallback}
                mweb_page={mweb_page}
                resetCartPageModalState={resetCartPageModalState}
            />
        ),
        test_or_quiz_app: (
            <TestQuizOrReportModal
                translate={t}
                iframe_url={iframe_url_test_app}
                hideTestAppModal={hideTestAppModal}
                mweb_page={mweb_page}
            />
        ),
        add_more_exams: (
            <AddMoreExamsScreen1 
                toggleL2Modal={toggleL2Modal}
                user_data={user_data}
                mweb_page={mweb_page} 
                resetMwebPageState={resetMwebPageState}
            />
        )
    };

    return map_component[mweb_page] || null;
}
