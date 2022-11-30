import { Component } from 'react'
import Coaching_img1 from '../../../assets/desktop_coaching_img1.png'
import $ from 'jquery';
import DesktopCoachingFormPopupButton from './DesktopCoachingFormPopupButton'
import './DesktopCoachingBookDemo.css'
import DesktopTrustedByV2 from '../../general_components/desktop/DesktopTrustedByV2';

const WHY_GIBBON_SOLUTION_COACHING_CHANGING_TEXT_ARRAY = ['Center','Institute','Business','Classes']
const url_query_arg_v = new URLSearchParams(window.location.search).get("v")

class DesktopCoachingBookDemo extends Component {
    constructor(props) {
        super(props)
        this.state = {
            text_idx: 0,
        }
    }

    componentDidMount() {
        if (url_query_arg_v === "planning-coaching") {
            $(".gibbon_lp_v2").css('display', 'block');
        }
        else {
            $(".gibbon_lp_v1").css('display', 'block');
        }

        this.timeout = setInterval(() => {
            let currentIdx = this.state.text_idx;
            $(".first_fold_text_and_image_change").fadeOut(400, () => {
                this.setState({ text_idx: currentIdx + 1 });
                $(".first_fold_text_and_image_change").fadeIn();
            });
        }, 3000);
    } 

    componentDidUnmount() {
        clearInterval(this.timeout);
    }

    render() {

        return (
            <div className="row desktop_banner desktop_main_container">
                <div className="col-12">
                    <div className="row coaching_book_demo_container">
                        <div className="col-7">
                            <div className="gibbon_lp_v1" style={{ display: "none" }}>
                                <p className="coaching_desktop_banner_heading1"> Starting an Online</p>
                                <p className="coaching_desktop_banner_heading2">Coaching <span  className="first_fold_text_and_image_change">{WHY_GIBBON_SOLUTION_COACHING_CHANGING_TEXT_ARRAY[this.state.text_idx % WHY_GIBBON_SOLUTION_COACHING_CHANGING_TEXT_ARRAY.length]}</span>  <span style={{ color: "#F0512C" }}>?</span><br /></p>
                                <p className="coaching_desktop_banner_heading1" style={{ fontSize: "1.8em" }}>Earn Up To 3 Lakhs+ Per Month <br /> With Gibbon<br /></p>
                            </div>
                            <div className="gibbon_lp_v2" style={{ display: "none" }}>
                                <p className="coaching_desktop_banner_heading1"> Planning to Start<br /> an Online <br /></p>
                                <p className="coaching_desktop_banner_heading2">Coaching Business <span style={{ color: "#F0512C" }}>?</span><br /></p>
                            </div>
                            <div className="desktop_coaching_demo_button">
                                < DesktopCoachingFormPopupButton
                                    button_style_css="desktop_coaching_button_text"
                                    button_text="Book A Free Demo" />
                            </div>
                        </div>
                        <div className="col-5 desktop_coaching_brand_img_container">
                            <img src={Coaching_img1} alt='brand' width="100%" height="auto" />
                        </div>
                    </div>
                    <div style={{ marginTop: "4em" }}>
                        <DesktopTrustedByV2 />
                    </div>
                    <div className="desktop_coaching_arrow_container">
                        <a href="#educators"><div className="desktop_coaching_arrow"></div></a>
                    </div>
                </div>
            </div>
        )
    }
}

export default DesktopCoachingBookDemo
