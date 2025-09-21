import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import LanguageSelector from '../l2_page/LanguageSelector';
import { useTranslation } from "react-i18next";
import useSliderLogic from '../hooks/useSliderLogic';
import SliderLayoutMaster from './SliderLayoutMaster';

function SliderLayout(props) {
    const [showSliders, setShowSliders] = useState(false);
    const [show_language_selector, setShowLanguageSelector] = useState(false);
    const navigate = useNavigate();
    const {t, i18n} = useTranslation();

    useSliderLogic({ setShowSliders, setShowLanguageSelector, navigate })

    const setLanguageAndShowSliders = () => {
        setShowLanguageSelector(false);
        setShowSliders(true);
    }

    return (
        <>
            {show_language_selector ? <LanguageSelector setLanguageCallback={(a, b) => setLanguageAndShowSliders()}/> : null}
            {showSliders ? <SliderLayoutMaster {...props} navigate={navigate} translate={t} is_rtl={i18n.language === "ar"} /> : null}
        </>
    );
}

export default SliderLayout;