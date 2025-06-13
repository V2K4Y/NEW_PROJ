import { useState } from "react";
import { useTranslation } from "react-i18next";
import { MdOutlineLanguage } from "react-icons/md";
import { Dropdown, DropdownButton, Modal } from "react-bootstrap";
import styles from "./LanguageSelector.module.css";
import MdArrowBackIosNew from '../general_components/EGBackArrow';
import { getAvailableLangauges, isAppUpdatedToLatestVersion, isIosAppOpened, setCookie } from "../Constant";

const LanguageSelector = ({ updateTestPageLangauge, setLanguageCallback, show_back_arrow }) => {

    const langauge_json = getAvailableLangauges();
    const available_languages = isAppUpdatedToLatestVersion(7.0)
        ? langauge_json
        : { en: langauge_json.en, ar: langauge_json.ar }

    const { t, i18n } = useTranslation();
    const [lang_symbol, setLangSymbol] = useState(available_languages[i18n.language].symbol);

    const changeLanguage = (code) => {
        // Function to change language.
        if (available_languages[code]) {
            if (isIosAppOpened()) {
                // Send message to swift regarding language change
                let msg_wv = {
                    'wv_action': 'update_app_language',
                    'wv_data': code
                }
                window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                if (setLanguageCallback) setLanguageCallback(code, i18n.language);
            }
            i18n.changeLanguage(code);
            setLangSymbol(available_languages[code].symbol);
            // To update language in test page
            if (updateTestPageLangauge) updateTestPageLangauge(available_languages[code].id);
            // Set the language cookie without specifying the domain to prevent duplicate 'lang' cookies with '.<domain>'. Otherwise, language will not get update in other pages except React.
            setCookie("lang", available_languages[code].id, 0, false);
            // Remove homepage visited key from session storage key if present so that homepage gets refresh after language change.
            if (sessionStorage.getItem('is_homepage_visited')) {
                sessionStorage.removeItem("is_homepage_visited");
            }
        }
    };

    return (
        isIosAppOpened()
            ? <Modal show={true} fullscreen={true}>
                <Modal.Header className={`${styles.select_language} ${show_back_arrow ? styles.style_with_back_arrow : ''}`}>
                    {show_back_arrow ? <MdArrowBackIosNew className={styles.back_arrow} onClick={() => setLanguageCallback()} /> : null}
                    <span>{t('courses.langauge_selector.text_1')}:</span>
                </Modal.Header>
                <Modal.Body style={{ padding: "0", height: "100%" }}>
                    {Object.entries(available_languages).map(([code, { name }]) => (
                        <div key={code} className={`${styles.select_language} ${styles.language_name}`} onClick={() => changeLanguage(code)}>
                            {name}
                        </div>
                    ))}
                </Modal.Body>
            </Modal>
            : <DropdownButton
            className={styles.language_dropdown}
            id="dropdown-basic-button"
            title={
                <>
                    <MdOutlineLanguage />
                    <span style={{ fontSize: "13px" }}>{lang_symbol}</span>
                </>
            }
        >
            {Object.entries(available_languages).map(([code, { name }]) => (
                <Dropdown.Item key={code} onClick={() => changeLanguage(code)}>
                    <span className={i18n.language === code ? styles.language_list : ""}>{name}</span>
                    {i18n.language === code && <span className={styles.language_list}>✔</span>}
                </Dropdown.Item>
            ))}
        </DropdownButton>
    );
};

export default LanguageSelector;
