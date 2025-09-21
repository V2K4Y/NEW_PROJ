import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { egAPICall, getCookie, isIosOrAndroidOpened, getAvailableLangauges, setAvailableLangauges, isAppUpdatedToLatestVersion, setCookie } from '../Constant';

export default function useLanguageSetup() {
    const [is_language_set, setIsLanguageSet] = useState(false);
    const { i18n } = useTranslation();

    useEffect(() => {
        const updateAvailableLanguagesAndChangeLanguage = (client_meta_data) =>  {
            const parsed_client_meta_data = JSON.parse(client_meta_data);
            const available_languages = (JSON.parse(parsed_client_meta_data.allowed_languages)).map(item => JSON.parse(item));
            // Mapping of display language names to their i18n language keys and symbols
            const languages = available_languages.reduce((acc, [id, name]) => {
                let language_map = {
                    English: { key: "en", symbol: "ENG" },
                    عربي: { key: "ar", symbol: "عربي" },
                };

                if (isAppUpdatedToLatestVersion(7.0)) {
                    language_map = {
                        ...language_map,
                        हिन्दी: { key: "hi", symbol: "हिन्दी" },
                        Español: { key: "es", symbol: "ESP" },
                    };
                }
                // Check if the given language `name` exists in the mapping
                if (language_map[name]) {
                    const { key, symbol } = language_map[name];
                    acc[key] = { id: String(id), name, symbol };
                }
                return acc;
            }, {});
            setAvailableLangauges(languages);
            if (isIosOrAndroidOpened()) setIsLanguageSet(true);

            const changeLanguage = (lang_id) => {
               // Mapping of language IDs to i18n language codes
                const lang_map = {
                    '1': 'en',
                    '15': 'ar',
                    '2': 'hi',
                    '14': 'es',
                };
                // Change language if the lang_id exists in the mapping
                if (lang_map[lang_id]) {
                    i18n.changeLanguage(lang_map[lang_id]);
                }
                setCookie('lang', lang_id, 0, false);
            }

            const saved_lang_id = getCookie("lang");
            if (saved_lang_id !== null) {
                // Set the language based on 'lang' cookie.
                changeLanguage(saved_lang_id);
            } else {
                const get_available_lang_obj = getAvailableLangauges()
                if (get_available_lang_obj !== null) {
                    // Set the language that is available
                    const get_available_languages_array = Object.entries(get_available_lang_obj);
                    if (isIosOrAndroidOpened()) {
                        window.setAppLanguage = (lang_code) => {
                            changeLanguage(get_available_lang_obj[lang_code]['id']);
                        }
                        let msg_wv = {
                            'wv_action': 'get_language_code'
                        }
                        window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                    }
                    if (get_available_languages_array.length === 1) {
                        changeLanguage(get_available_languages_array[0][1]['id']);
                    }
                }
            }
        }

        const client_meta = getCookie('client_meta');
        const client_meta_data = localStorage.getItem('client_meta_data');
        if (client_meta && client_meta_data) {
            updateAvailableLanguagesAndChangeLanguage(client_meta_data);
        } else {
            // If 'client_meta_data' not present (happen in case when React page opens directly from any URL), then we will call the API to get client meta and save it in  local storage
            egAPICall("/api/v1/generic_handler?action=get_client_meta", (eg_this, resp) => {
                if (resp.status) {
                    const api_response_data = JSON.stringify(resp.result.data.local_storage_data);
                    localStorage.setItem('client_meta_data', api_response_data);
                    updateAvailableLanguagesAndChangeLanguage(api_response_data);
                } else {
                    if (isIosOrAndroidOpened()) setIsLanguageSet(true);
                }
            }, this, {}, () =>  {if (isIosOrAndroidOpened()) setIsLanguageSet(true)}, false, false);
        }

        // To set the direction of text i.e. ltr or rtl
        document.body.dir = i18n.dir();
    }, [i18n, i18n.language]);
    

    return is_language_set;
}
