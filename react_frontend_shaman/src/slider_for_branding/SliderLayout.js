import { Component, useState, useEffect } from 'react';
import { Carousel } from 'react-bootstrap';
import './SliderLayout.css';
import Lottie from "lottie-react";
import Slide1 from './slide1.json';
import Slide2 from './slide2.json';
import Slide3 from './slide3.json';
import Slide4 from './slide4.json';
import { useNavigate } from 'react-router-dom';
import { doASCheckOfIPAndUpdateInLocalStorage, HOSTED_URL, isAppOpenedByAppleUserHardCheck, isAppUpdatedToLatestVersion, isIosAppOpened, isPWAApp, removeCookie, setCookie, DISABLE_SLIDER_LAYOUT, BASE_URL, getAvailableLangauges, isIosOrAndroidOpened } from './../Constant';
import LanguageSelector from '../l2_page/LanguageSelector';
import { useTranslation } from "react-i18next";

function getCookie(key) {
    let key_value = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
    return key_value ? key_value[2].replace(/"/g, '') : null;
}

class SliderLayoutMaster extends Component {
    constructor(props) {
        super(props);

        this.lottie_custom_style = {
            height: '100vh',
            width: '100vw'
        };

        this.slides = [
            ...(window.location.hostname === 'testseries.edugorilla.com' ? [{ animation: Slide1 }] : []),
            { animation: Slide2 },
            { animation: Slide3 },
            { animation: Slide4, has_button: true }
        ];

        this.state = {
            // Set initial index based on direction
           index: this.props.is_rtl ? this.slides.length - 1 : 0
       };

        if (this.props.is_rtl) {
            // Reverse slide order in RTL mode
            this.slides.reverse();
        }
    }

    handleSelect = (selected_index) => {
        this.setState({ index: selected_index });
    };

    openApplication = () => {
        if (isIosAppOpened()) {
            // We are setting an expiry date of cookie to be 10 years, because without expiry, the cookie becomes a session cookie.
            // "pextn" cookie is to tell AngularJS to update UI as per iPhone.
            setCookie('pextn', 1, 10);
        }
        if (isPWAApp()) {
            // In a PWA, if the 'eg_fto' cookie is set, the user is required to log in again, even if the cookie indicates a logged-in state. 
            // Therefore, the 'eg_user' cookie is removed.
            removeCookie(["eg_user"]);
        }
        this.props.navigate(`${HOSTED_URL}/l2_page`);
    }

    render() {
        return (
            <Carousel
                className="slider_indicators rtl"
                indicators={true}
                interval={null}
                controls={true}
                wrap={false}
                activeIndex={this.state.index}
                onSelect={this.handleSelect}
            >
                {this.slides.map((slide, idx) => (
                    <Carousel.Item key={idx}>
                        <Lottie animationData={slide.animation} style={this.lottie_custom_style} />
                        {slide.has_button
                            ? <Carousel.Caption>
                                <button className="crousel_button" onClick={this.openApplication}>
                                    {this.props.translate('courses.slider.start_learning')}
                                </button>
                            </Carousel.Caption>
                            : null
                        }
                    </Carousel.Item>
                ))}
            </Carousel>
        );
    }
}

function SliderLayout(props) {
    const [showSliders, setShowSliders] = useState(false);
    const [show_language_selector, setShowLanguageSelector] = useState(false);
    const navigate = useNavigate();
    const {t, i18n} = useTranslation();

    useEffect(() => {
        isAppOpenedByAppleUserHardCheck((is_app_opened_by_apple_user) => {
            if (getCookie("eg_fto") !== null || DISABLE_SLIDER_LAYOUT.includes(BASE_URL)) {
                  /* 
                    1. Control here implies that the app is not being opened for the first time.
                    2. If iOS app of version is >= 6.7 and opened by apple user, then we will first check if app is updated and if yes, then we will do the 'AS' check of IP.
                    3. Else, we directly navigate to L2 Page.
                */
                if (isIosAppOpened() && isAppUpdatedToLatestVersion(6.7) && is_app_opened_by_apple_user) {
                    window.getAppVersionStatus = (is_new_version) => {
                        if (is_new_version) {
                            doASCheckOfIPAndUpdateInLocalStorage(() => {
                                navigate(`${HOSTED_URL}/l2_page`);
                            })
                        } else {
                            navigate(`${HOSTED_URL}/l2_page`);
                        }
                    }
                    let msg_wv = {
                        'wv_action': 'check_if_app_updated_and_set_version_in_ns_user_default'
                    };
                    window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                } else {
                    navigate(`${HOSTED_URL}/l2_page`);
                }
            } else {
                if (isIosOrAndroidOpened() && isAppUpdatedToLatestVersion(6.9) && getAvailableLangauges() !== null && Object.entries(getAvailableLangauges()).length > 1) {
                    setShowLanguageSelector(true);
                } else {
                    setShowSliders(true);
                }
                setTimeout(() => {
                    // When opened for the first time, then sending this event to Swift is necessary otherwise LaunchScreenView will not get hide. 
                    // "setTimeout" has been used to avoid the blank whitescreen which is coming, as slider json is taking some time to get render in UI.
                    let msg_wv = {
                        'wv_action': 'react_page_loaded'
                    }
                    window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                }, 800);
            }
        });
    }, [navigate]);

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