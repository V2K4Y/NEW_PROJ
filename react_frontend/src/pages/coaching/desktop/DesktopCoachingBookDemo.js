import React, { Component } from 'react'
import Coaching_img1 from '../../../assets/desktop_coaching_img1.png'
import DesktopIcon from '../../../assets/form_top_element.png'
import $ from 'jquery';
import DesktopCoachingFormPopupButton from './DesktopCoachingFormPopupButton'
import './DesktopCoachingBookDemo.css'
import DesktopCoachingTrustedBy from '../desktop/DesktopCoachingTrustedBy'

const DESKTOP_FORM_TOP_ELEMENT_TEXT_ARRAY = [
    ['Master Minds', '4 Lakh+'],
    ['MCQ Zone', '2.75 Lakh+'],
    ['Tayari Adda', '10 Lakh+'],
    ['Parth Academy', '8 Lakh+'],
    ['Target with PS Parihar', '9.75 Lakh+'],
    ['VS Classes', '5 Lakh+']
]
const WHY_GIBBON_SOLUTION_COACHING_CHANGING_TEXT_ARRAY = [
    ['Center'],
    ['Institute'],
    ['Business'],
    ['Classes']
]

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
            document.title = "Planning to Start an Online Coaching Business? Go Live in 30 Minutes with Gibbon"
            document.head.querySelector('meta[name="description"]').content = "Are you planning to start an online coaching business or center or institute or classes? Go live in just 30 minutes with Gibbon"
            $(".gibbon_lp_v2").css('display', 'block');
        }
       else {
            document.title = " Start an Online Coaching Business & Earn Up To 3 Lakh+ Per Month With Gibbon"
            $(".gibbon_lp_v1").css('display', 'block');
            document.head.querySelector('meta[name="description"]').content = "Are you planning to start an online coaching business or center or institute? Gibbon can help you scale your business & earn up to 3 Lakh+ Per Month"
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
            <div className="desktop_banner">
                <div className="desktop_main_container">
                    <div className="container-fluid">
                        <div className="row coaching_book_demo_container">
                            <div className="col-md-7 col-xl-7">
                                <div className="gibbon_lp_v1 heading_container" style={{ display: "none" }}>
                                    <p className="coaching_desktop_banner_heading1"> Starting an Online</p>
                                    <p className="coaching_desktop_banner_heading2">Coaching {WHY_GIBBON_SOLUTION_COACHING_CHANGING_TEXT_ARRAY[this.state.text_idx % WHY_GIBBON_SOLUTION_COACHING_CHANGING_TEXT_ARRAY.length]} <span style={{ color: "#F0512C" }}>?</span><br /></p>
                                    <p className="coaching_desktop_banner_heading1" style={{ fontSize: "1.8em" }}>Earn Up To 3 Lakh+ Per Month <br /> With Gibbon<br /></p>
                                </div>
                                <div className="gibbon_lp_v2 heading_container" style={{ display: "none" }}>
                                    <p className="coaching_desktop_banner_heading1"> Planning to Start<br /> an Online <br /></p>
                                    <p className="coaching_desktop_banner_heading2">Coaching Business <span style={{ color: "#F0512C" }}>?</span><br /></p>
                                </div>
                                <div className="desktop_coaching_demo_button">
                                    < DesktopCoachingFormPopupButton
                                        button_style_css="desktop_coaching_button_text"
                                        button_text="Book A Free Demo" />
                                </div>
                            </div>
                            <div className="col-md-5 col-xl-5">
                                <div className="desktop_coaching_brand_img_container">
                                    <img src={Coaching_img1} alt='brand' width="100%" height="auto" />
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className='desktop_form_top_element' style={{ marginTop: "0%" }} >
                        <img src={DesktopIcon} alt='desktop_brand' className='desktop_img' />
                        <p className='desktop_content_xyz'><span className="first_fold_text_and_image_change">{DESKTOP_FORM_TOP_ELEMENT_TEXT_ARRAY[this.state.text_idx % DESKTOP_FORM_TOP_ELEMENT_TEXT_ARRAY.length][0]}</span><br />
                            <span className='desktop_static'> has earned </span> <span className='desktop_dynamic1 first_fold_text_and_image_change'>{DESKTOP_FORM_TOP_ELEMENT_TEXT_ARRAY[this.state.text_idx % DESKTOP_FORM_TOP_ELEMENT_TEXT_ARRAY.length][1]}</span><br />
                            <span className='desktop_static'>with</span> <span className='desktop_dynamic2'>Gibbon</span>
                        </p>
                    </div>
                    <div style={{ marginTop: "10em" }}>
                        <DesktopCoachingTrustedBy />
                    </div>
                    <div className="desktop_solution_card_arrow_container">
                        <a href="#educators"><div className="desktop_solution_card_arrow"></div></a>
                    </div>
                </div>
            </div>
        )
    }
}

export default DesktopCoachingBookDemo