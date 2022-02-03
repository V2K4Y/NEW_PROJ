import React, { Component } from 'react';
import $ from 'jquery';
import './DesktopGibbonFormContainer.css'
import DesktopIcon from '../../../assets/form_top_element.png'
import DesktopForm from '../../general_components/desktop/DesktopForm'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));
const date = new Date();
const time = date.getMonth();
const DESKTOP_TEXT_IMAGE_CHANGE_GROUP = [
    ['Tutoring', images['tutoring.png'].default],
    ['College', images['college.png'].default],
    ['Institute', images['institute.png'].default],
    ['School', images['school.png'].default],
    ['Training Center', images['training_center.png'].default],
    ['Academy', images['academy.png'].default],
    ['Coaching Classes', images['coaching.png'].default]
]
const DESKTOP_FORM_TOP_ELEMENT_TEXT_ARRAY = [
    ['Master Minds', '4 Lakh+'],
    ['MCQ Zone', '2.75 Lakh+'],
    ['Tayari Adda', '10 Lakh+'],
    ['Parth Academy', '8 Lakh+'],
    ['Target with PS Parihar', '9.75 Lakh+'],
    ['VS Classes', '5 Lakh+']
]
//Adding offer ribbon image
const DESKTOP_CHANGING_IMG_RIBBON_ARRAY = [
    images['1.png'].default,
    images['2.png'].default,
    images['3.png'].default,
    images['4.png'].default,
    images['5.png'].default,
    images['6.png'].default,
    images['7.png'].default,
    images['8.png'].default,
    images['9.png'].default,
    images['10.png'].default,
    images['11.png'].default,
    images['12.png'].default
]

class DesktopGibbonFormContainer extends Component {
    constructor(props) {
        super(props)
        this.state = {
            text_idx: 0,
            ribbon_image_idx: '',
        }
    }

    componentDidMount() {
        this.timeout = setInterval(() => {
            let currentIdx = this.state.text_idx;
            $(".first_fold_text_and_image_change").fadeOut(400, () => {
                this.setState({ text_idx: currentIdx + 1 });
                $(".first_fold_text_and_image_change").fadeIn();
            });
        }, 3000);
    }

    componentWillMount() {
        clearInterval(this.timeout);

    }

    componentWillMount() {
        this.setState({ ribbon_image_idx: DESKTOP_CHANGING_IMG_RIBBON_ARRAY[time] })
    }

    render() {

        return (
            <div className="desktop_banner">
                <div className="desktop_main_container">
                    <div className="container-fluid">
                        <div className="row item-center">
                            <div className="col-md-3 col-xl-5">
                                <div className="heading_container">
                                    <p className="desktop_banner_heading1"> Earn Up To<br /> ₹3 Lakh+ Per<br /> Month From your<br />
                                        <span className="desktop_underline first_fold_text_and_image_change"> {DESKTOP_TEXT_IMAGE_CHANGE_GROUP[this.state.text_idx % DESKTOP_TEXT_IMAGE_CHANGE_GROUP.length][0]}</span>
                                    </p>
                                    <p className="desktop_banner_heading2">Using the Complete<br /> Educational<br /> Solution by
                                        <span className="desktop_underLine"> Gibbon</span>
                                    </p>
                                </div>
                            </div>
                            <div className="col-md-4 col-xl-4" style={{ marginLeft: "-10em" }}>
                                <div className="desktop_brand_img_container">
                                    <img width="100%" src={DESKTOP_TEXT_IMAGE_CHANGE_GROUP[this.state.text_idx % DESKTOP_TEXT_IMAGE_CHANGE_GROUP.length][1]} alt='brand' className='desktop_brand_img first_fold_text_and_image_change' />
                                </div>
                            </div>
                            <div className="col-md-5 col-xl-3" style={{ marginLeft: "8%" }}>
                                <div className="desktop_form_container" id="getStarted">
                                    <div className="desktop_form_wrapper">
                                        <img src={this.state.ribbon_image_idx} className="desktop_ribbon ribbon_img" alt='ribbon' />
                                        <p className='desktop_formHeading'>Yes, I’d Like To Start My <br />Online Educational Academy</p>
                                        <DesktopForm />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="desktop_solution_card_top_heading_container">
                        <p className="desktop_solution_card_heading2">Start Your <span className="desktop_solution_card_heading2_red">Online Educational Academy <br /></span>in just
                            <span className="desktop_solution_card_heading2_red desktop_solution_card_text_underline"> 30 Minutes</span>
                        </p>
                        <div className="desktop_solution_card_arrow_container">
                            <div className="desktop_solution_card_arrow"></div>
                        </div>
                        <div className='desktop_form_top_element' >
                            <img src={DesktopIcon} alt='desktop_brand' className='desktop_img' />
                            <p className='desktop_content_xyz'><span className="first_fold_text_and_image_change">{DESKTOP_FORM_TOP_ELEMENT_TEXT_ARRAY[this.state.text_idx % DESKTOP_FORM_TOP_ELEMENT_TEXT_ARRAY.length][0]}</span><br />
                                <span className='desktop_static'> has earned </span> <span className='desktop_dynamic1 first_fold_text_and_image_change'>{DESKTOP_FORM_TOP_ELEMENT_TEXT_ARRAY[this.state.text_idx % DESKTOP_FORM_TOP_ELEMENT_TEXT_ARRAY.length][1]}</span><br />
                                <span className='desktop_static'>with</span> <span className='desktop_dynamic2'>Gibbon</span>
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        )
    }
}

export default DesktopGibbonFormContainer
