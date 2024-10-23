import { Component, useState, useEffect } from 'react';
import { Carousel } from 'react-bootstrap';
import './SliderLayout.css';
import Lottie from "lottie-react";
import Slide1 from './slide1.json';
import Slide2 from './slide2.json';
import Slide3 from './slide3.json';
import Slide4 from './slide4.json';
import { useNavigate } from 'react-router-dom';
import { HOSTED_URL, isIosMwebOpened, isPWAApp, removeCookie, setCookie } from './../Constant';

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
    }

    openApplication = () => {
        if (!isIosMwebOpened()) {
            // We are setting an expiry date of cookie to be 10 years, because without expiry, the cookie becomes a session cookie.
            // "pextn" cookie is to tell AngularJS to update UI as per iPhone.
            setCookie('pextn', 1, 10);
            // Navigate to root page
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
            <Carousel className="slider_indicators" indicators={true} interval={null} controls={true} wrap={false}>
                {
                    // As 1st slide has EduGorilla branding we are hiding it for whitelabel client cases
                    window.location.hostname === 'testseries.edugorilla.com'
                        ? <Carousel.Item>
                            <Lottie animationData={Slide1} style={this.lottie_custom_style} />
                          </Carousel.Item>
                        : ""
                }
                <Carousel.Item>
                    <Lottie animationData={Slide2} style={this.lottie_custom_style} />
                </Carousel.Item>
                <Carousel.Item>
                    <Lottie animationData={Slide3} style={this.lottie_custom_style} />
                </Carousel.Item>
                <Carousel.Item >
                    <Lottie animationData={Slide4} style={this.lottie_custom_style} />
                    <Carousel.Caption>
                        <button className="crousel_button" onClick={() => this.openApplication()} >START LEARNING</button>
                    </Carousel.Caption>
                </Carousel.Item>
            </Carousel>
        )
    }
}

function SliderLayout(props) {
    const [show, setShow] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        if (getCookie("eg_fto") === "1") {
            // Control here implies that the app is not being opened for the first time. Hence we navigate to root page directly.
            navigate(`${HOSTED_URL}/l2_page`);
        } else {
            setShow(true);
            setTimeout(() => {
                // When opened for the first time, then sending this event to Swift is necessary otherwise LaunchScreenView will not get hide. 
                // "setTimeout" has been used to avoid the blank whitescreen which is coming, as slider json is taking some time to get render in UI.
                let msg_wv = {
                    'wv_action': 'react_page_loaded'
                }
                window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
            }, 800);
        }
    }, [navigate]);

    return (
        show ? <SliderLayoutMaster {...props} navigate={navigate} /> : null
    );
}

export default SliderLayout;