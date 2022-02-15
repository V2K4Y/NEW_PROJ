import React, { Component } from 'react'
import Icon from '../../../assets/form_top_element.png'
import './CoachingBookDemo.css'
import $ from 'jquery'
import Figure from '../../../assets/coaching_mobile_top_figure.png'
import CoachingFormPopupButton from './CoachingFormPopupButton'

const FORM_TOP_ELEMENT_TEXT_ARRAY = [
    ['Master Minds', '4 Lakh+'],
    ['MCQ Zone', '2.75 Lakh+'],
    ['Tayari Adda', '10 Lakh+'],
    ['Parth Academy', '8 Lakh+'],
    ['Target with PS Parihar', '9.75 Lakh+'],
    ['VS Classes', '5 Lakh+']
]

const COACHING_FORM_HEADING_AARAY = ['Center', 'Institute', 'Business', 'Classes']
const url_query_arg_v = new URLSearchParams(window.location.search).get("v")

class CoachingBookDemo extends Component {
    constructor(props) {
        super(props)
        this.state = {
            text_idx: 0,
        }
    }

    componentDidMount() {
        if (url_query_arg_v === "planning-coaching") {
            //changing meta tittle and meta description conditionally.
            document.title = "Planning to Start an Online Coaching Business? Go Live in 30 Minutes with Gibbon"
            document.head.querySelector('meta[name="description"]').content = "Are you planning to start an online coaching business or center or institute or classes? Go live in just 30 minutes with Gibbon"
            //changing main-heading according to versions.
            $(".gibbon_lp_v2").css('display', 'block');
        }
       else {
           //changing meta tittle and meta description conditionally.
            document.title = " Start an Online Coaching Business & Earn Up To 3 Lakh+ Per Month With Gibbon"
            document.head.querySelector('meta[name="description"]').content = "Are you planning to start an online coaching business or center or institute? Gibbon can help you scale your business & earn up to 3 Lakh+ Per Month"
            //changing main-heading according to versions.
            $(".gibbon_lp_v1").css('display', 'block');
        }
        this.timeout = setInterval(() => {
            let current_idx = this.state.text_idx;
            $(".first_fold_text_and_image_change").fadeOut(400, () => {
                this.setState({ text_idx: current_idx + 1 });
                $(".first_fold_text_and_image_change").fadeIn();
            });
        }, 3000);
    }

    componentDidUnmount() {
        clearInterval(this.timeout);

    }
    render() {
        return (
            <div>
                <p className="coaching_top_heading gibbon_lp_v1" style={{ display: "none" }}>
                    <span style={{ fontSize: "1.5em" }}>Starting an Online</span><br />
                    <span style={{ fontSize: "1.7em", color: "#2B5AA9" }}>Coaching <span className="first_fold_text_and_image_change">{COACHING_FORM_HEADING_AARAY[this.state.text_idx % COACHING_FORM_HEADING_AARAY.length]}</span></span>
                    <span style={{ fontSize: "1.7em", color: "#F0512C" }}>?</span><br />
                    <span style={{ fontSize: "1.2em" }}>Earn Up To 3 Lakh+ Per Month With Gibbon</span>
                </p>
                <p className="coaching_top_heading gibbon_lp_v2" style={{ display: "none" }}>
                    <span style={{ fontSize: "1.5em" }}>Planning to Start an Online</span><br />
                    <span style={{ fontSize: "1.7em", color: "#2B5AA9" }}>Coaching <span className="first_fold_text_and_image_change">{COACHING_FORM_HEADING_AARAY[this.state.text_idx % COACHING_FORM_HEADING_AARAY.length]}</span></span>
                    <span style={{ fontSize: "1.7em", color: "#F0512C" }}>?</span><br />
                    <span style={{ fontSize: "1.2em" }}>Earn Up To 3 Lakh+ Per Month With Gibbon</span>
                </p>
                <img src={Figure} alt='figure' width="100%" />
                <div className='coaching_form_top_element' >
                    <img src={Icon} alt='brand' className='coaching_img' />
                    <p className='coaching_content_xyz' >{FORM_TOP_ELEMENT_TEXT_ARRAY[this.state.text_idx % FORM_TOP_ELEMENT_TEXT_ARRAY.length][0]}<br />
                        <span className='coaching_static'> has earned </span> <span className='coaching_dynamic1'>{FORM_TOP_ELEMENT_TEXT_ARRAY[this.state.text_idx % FORM_TOP_ELEMENT_TEXT_ARRAY.length][1]}</span><br />
                        <span className='coaching_static'>with</span> <span className='coaching_dynamic2'>Gibbon</span></p>
                </div>
                <CoachingFormPopupButton />
                <div className="container_arrow" style={{ marginTop: "3%", marginBottom: "3%" }}>
                    <div className="arrow"></div>
                </div>
            </div>
        )
    }
}

export default CoachingBookDemo