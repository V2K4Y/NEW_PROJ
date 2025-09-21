import { useState } from "react";
import Lottie from "lottie-react";
import Slide1 from './slide1.json';
import Slide2 from './slide2.json';
import Slide3 from './slide3.json';
import Slide4 from './slide4.json';
import './SliderLayoutMaster.css';
import { Carousel } from 'react-bootstrap';
import { HOSTED_URL, isIosAppOpened, isPWAApp, removeCookie, setCookie } from './../Constant';

export default function SliderLayoutMaster({ is_rtl, translate, navigate }) {
    const lottie_custom_style = {
        height: '100vh',
        width: '100vw'
    };

    const slides = [
        ...(window.location.hostname === 'testseries.edugorilla.com' ? [{ animation: Slide1 }] : []),
        { animation: Slide2 },
        { animation: Slide3 },
        { animation: Slide4, has_button: true }
    ];

    // Set initial index based on direction
    const [index, setIndex] = useState(is_rtl ? slides.length - 1 : 0);

    if (is_rtl) {
        // Reverse slide order in RTL mode
        slides.reverse();
    }

    const openApplication = () => {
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
        navigate(`${HOSTED_URL}/l2_page`);
    }

    return (
        <Carousel
            className="slider_indicators rtl"
            indicators={true}
            interval={null}
            controls={true}
            wrap={false}
            activeIndex={index}
            onSelect={(index) => setIndex(index)}
        >
            {slides.map((slide, idx) => (
                <Carousel.Item key={idx}>
                    <Lottie animationData={slide.animation} style={lottie_custom_style} />
                    {slide.has_button
                        ? <Carousel.Caption>
                            <button className="crousel_button" onClick={openApplication}>
                                {translate('courses.slider.start_learning')}
                            </button>
                        </Carousel.Caption>
                        : null
                    }
                </Carousel.Item>
            ))}
        </Carousel>
    );
}