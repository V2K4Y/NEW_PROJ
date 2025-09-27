import { useState } from 'react';
import styles from './HeaderL2.module.css';
import { RiArrowDownSLine } from 'react-icons/ri';
import { AiOutlineHome } from "react-icons/ai";
import { BASE_URL, DISABLE_HOMEPAGE_WEBVIEW, getAvailableLangauges, isAppOpenedByAppleUserLooseCheck, isIosOrAndroidOpened, isIosMwebOpened } from '../Constant';
import Coi from '../course_of_interest/Coi';
import Sidebar from './l2_sidebar/L2Sidebar'
import LanguageSelector from './LanguageSelector';
import { useTranslation } from 'react-i18next';

const HeaderL2 = ({ state, handlers }) => {
    const {t, i18n} = useTranslation();
    const [show_coi, setShowCoi] = useState(false);

    const available_languages_length = getAvailableLangauges() !== null ? Object.entries(getAvailableLangauges()).length : 0;
    const {l2_id, l2_name, user_data, app_features_data, app_data, is_live_class_enabled} = state;
    const {updateTestPageLangauge, toggleL2Modal, toggleLoginModal, testAppToggleModal, updateUserDataState} = handlers;

    const toggleCoiModal = (toggle_state) => {
        setShowCoi(toggle_state)
    }

    const openHomepage = () => {
        if (!isIosMwebOpened()) {
            window.redirectToPassedURLOrOpenL2AsPerCOICookie(null, true);
            return;
        }
        // If key is present then execute the back functionality else open the URL
        if (sessionStorage.getItem('is_homepage_visited')) {
            window.history.back();
        } else {
            let target_url = BASE_URL;
            if ((window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: minimal-ui)').matches)) {
                // If PWA, then as per its flow of making UI same as that of iPhone app, we need to pass this query argument. In-fact the first URL which PWA app opens after login, is that of homepage with the same query argument.
                target_url += '?app_homepage=1';
            }
            window.open(target_url, '_self');
        }
    }

    return (
        <div className="row">
            <div className="col-12">
                <div className={`d-flex ${styles.l2_header}`}>
                    <Sidebar translate={t} app_language={i18n.language} pageWrapId={'page-wrap'} outerContainerId={'outer-container'} toggleLoginModal={toggleLoginModal} toggleL2Modal={toggleL2Modal} app_features_data={app_features_data} user_data={user_data} app_data={app_data} testAppToggleModal={testAppToggleModal} is_live_class_enabled={is_live_class_enabled} updateUserDataState={updateUserDataState} l2_id={l2_id} l2_name={l2_name} />
                    <div onClick={() => toggleCoiModal(true)} className={styles.l2_name}> <span>{l2_name}</span> <RiArrowDownSLine className={styles.down_arrow}></RiArrowDownSLine> </div>
                    {!isAppOpenedByAppleUserLooseCheck() && !DISABLE_HOMEPAGE_WEBVIEW.includes(BASE_URL)
                        ? <div className='d-flex' style={{ marginInlineEnd: isIosOrAndroidOpened() || available_languages_length <= 1 ? '10px' : '0' }}
                                onClick={(e) => {
                                    // prevents click from bubbling to parent or neighbor elements
                                    e.stopPropagation();
                                    openHomepage();
                                }}
                            >
                            <div className='m-auto' style={{ width: '1.5em', height: '1.5em' }}>
                                <AiOutlineHome style={{ fontSize: '1.4em' }} />
                            </div>
                        </div>
                        : null
                    }
                    {isIosMwebOpened() && available_languages_length > 1 ? <LanguageSelector updateTestPageLangauge={updateTestPageLangauge} /> : null}
                </div>
                {show_coi 
                    ? <Coi toggleL2Modal={toggleL2Modal} l2_id={l2_id} user_data={user_data} toggleCoiModal={() => toggleCoiModal(false)}></Coi>
                    : null
                }
            </div>
        </div>
    )
}

export default HeaderL2