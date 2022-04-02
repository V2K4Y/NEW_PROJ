import React, { Component } from 'react'
import './GibbonFormContainer.css'
import MobileForm from '../../general_components/mobile/MobileForm'
import $ from 'jquery';

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));
const current_month = new Date().getMonth();
// Adding offer ribbon image
const MOBILE_CHANGING_IMG_RIBBON_ARRAY = [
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
const TEXT_IMAGE_CHANGE_GROUP = [
    ['Tutoring', images['tutoring.png'].default],
    ['College', images['college.png'].default],
    ['Institute', images['institute.png'].default],
    ['School', images['school.png'].default],
    ['Training Center', images['training_center.png'].default],
    ['Academy', images['academy.png'].default],
    ['Coaching Classes', images['coaching.png'].default]
]
class GibbonFormContainer extends Component {
    constructor(props) {
        super(props)
        this.state = {
            text_idx: 0,
            ribbon_image_idx: '',
        }
    }

    componentDidMount() {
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

    componentWillMount() {
        this.setState({ ribbon_image_idx: MOBILE_CHANGING_IMG_RIBBON_ARRAY[current_month] })
    }


    render() {
        return (
            <div id="get_started" className='row'>
                <div className="col-12">
                    <p className='heading'>Earn Up To ₹3 Lakh+ Per Month From your
                        <span style={{ textDecoration: "underline", WebkitTextDecorationColor: "#929292", textDecorationColor: "#929292", WebkitTextDecorationStyle: "wavy", textDecorationStyle: "wavy" }}
                            className="first_fold_text_and_image_change"> {TEXT_IMAGE_CHANGE_GROUP[this.state.text_idx % TEXT_IMAGE_CHANGE_GROUP.length][0]}
                        </span>
                    </p>
                    <div className="changing_img_grid_Container">
                        <div className="changing_img_grid_item"> Using the PLUG {'&'} PLAY Solution by<span className="under_line"> Gibbon</span></div>
                        <div className="changing_img_grid_item">
                            <div className="brand_img_container">
                                <img src={TEXT_IMAGE_CHANGE_GROUP[this.state.text_idx % TEXT_IMAGE_CHANGE_GROUP.length][1]} alt='brand' className='Brand_img first_fold_text_and_image_change' />
                            </div>
                        </div>
                    </div>
                    <div className="form_main-container wrapper_form">
                        <img src={this.state.ribbon_image_idx} alt='ribbon' className="ribbon" />
                        <h1 className='form_heading1'>Yes, I’d Like To Start <br /> My Online <br /><span className="form_heading2">Educational Academy</span></h1>
                        <MobileForm />
                    </div>
                </div>
            </div>
        )
    }
}

export default GibbonFormContainer

