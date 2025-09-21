import { useState } from 'react';
import styles from './DailyNewsAndCurrentAffairs.module.css'
import { error_dialog_button, importAllImages } from '../Constant';
import { Modal } from 'react-bootstrap';
import CurrentAffairs from './current_affairs/CurrentAffairs';
import DailyNews from './daily_news/DailyNews';
import { useTranslation } from 'react-i18next';

const images = importAllImages(require.context('./l2_assets/da_ca_assets', false, /\.(gif|jpe?g|svg|webp)$/));

const DailyNewsAndCurrentAffairs = () => {
    const {t, i18n} = useTranslation();
    const [error_msg, setErrorMsg] = useState(null);
    const [show_full_ca_list, setFullCaList] = useState(false);
    const [show_da_list, setDaList] = useState(false);

    const showDailyNewsCurrentAffairsErrorDialog = (feature_name) => {
        // To show the message dialog if no daily news or current affairs available
        setErrorMsg(feature_name);
        // Resetting the DA/CA list state as we don't need to mount it if data not available
        setDaList(false);
        setFullCaList(false);
    }

    const toggleDailyNewsPage = () => {
        setDaList(!show_da_list);
    }

    const toggleCaListPage = () => {
        setFullCaList(!show_full_ca_list);
    }

    const getImage = (lang_code, image_idx) => {
        // Return the image based on language
        const images_dict = {
            "en": [images['daily_news.webp'], images['current_affairs.webp']],
            "ar": [images['arabic_daily_news.webp'], images['arabic_current_affairs.webp']],
            "hi": [images['hindi_daily_news.webp'], images['hindi_current_affairs.webp']],
            "es": [images['esp_daily_news.webp'], images['esp_current_affairs.webp']]
        }
        return images_dict[lang_code][image_idx];
    }

    return (
        <>
            <div className={styles.dn_ca_heading}> {t('courses.dn_ca.title')} </div>
            <div className={`row flex-nowrap overflow-auto ${styles.daily_news_current_affairs_container}`} style={{ minHeight: '100px'}}>
                <div className="col-11 col-md-6 col-sm-6 text-center">
                    <div onClick={toggleDailyNewsPage}>
                        <img className={styles.image} src={getImage(i18n.language, 0)} width="100%" height="100%" loading='lazy' alt="daily_news" ></img>
                    </div>
                </div>
                <div className="col-11 col-md-6 col-sm-6 text-center" onClick={toggleCaListPage} >
                    <div>
                        <img className={styles.image} width="100%" height="100%" src={getImage(i18n.language, 1)} loading='lazy' alt="current_affairs"></img>
                    </div>
                </div>
            </div>
            {show_full_ca_list &&
                <CurrentAffairs 
                    hide_ca_mini_list={true}
                    show_full_ca_list={show_full_ca_list}
                    resetShowFullCaList={toggleCaListPage}
                    showErrorDialog={(feature_name) => showDailyNewsCurrentAffairsErrorDialog(feature_name)}
                />
            }
            {show_da_list && 
                <DailyNews 
                    show_da_list={show_da_list}
                    resetShowDaList={toggleDailyNewsPage}
                    showErrorDialog={(feature_name) => showDailyNewsCurrentAffairsErrorDialog(feature_name)}
                />
            }
            <Modal show={error_msg !== null} centered={true}>
                <Modal.Body style={{ textAlign: 'center' }}>No {error_msg} are available currently. Please check back later.</Modal.Body>
                <Modal.Footer style={{ padding: '0.4rem', justifyContent: 'center' }}>
                    <button style={error_dialog_button} onClick={() => setErrorMsg(null) }>OK</button>
                </Modal.Footer>
            </Modal>
        </>
    )

}

export default DailyNewsAndCurrentAffairs