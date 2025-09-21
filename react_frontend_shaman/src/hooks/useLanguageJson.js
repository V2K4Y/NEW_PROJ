import { useState, useEffect } from 'react';
import { egAPICall, isAppOpenedByAppleUserLooseCheck, isIosMwebOpened } from '../Constant';

const useLanguagesJSON = () => {
    const [language_json, setLanguageJSON] = useState(null);

    useEffect(() => {
        const fetchLanguageJSON = async () => {
            const login_error_handling = !isIosMwebOpened() && !isAppOpenedByAppleUserLooseCheck();
            const resp = await egAPICall(
                '/static/json/languages_map.json',
                null,
                null,
                {},
                null,
                true,
                login_error_handling
            );
            setLanguageJSON(resp);
        };

        fetchLanguageJSON();
    }, []);

    return language_json;
};

export default useLanguagesJSON;
