import React, { Component } from 'react'
import GibbonFormContainer from './GibbonFormContainer'
import Header from '../../general_components/mobile/Header'
import ScrollerSolution from '../../general_components/mobile/ScrollerSolution'
import ExplainedCardShow from '../../general_components/mobile/ExplainedCardShow'
import GibbonFaqContainer from './GibbonFaqContainer'
import ScrollerTestimonial from '../../general_components/mobile/ScrollerTestimonial'
import FeaturedIn from '../../general_components/mobile/FeaturedIn'
import VedioSection from '../../general_components/mobile/VedioSection'
import Footer from '../../general_components/mobile/Footer'
import './GibbonLandingPageHome.css'
import $ from 'jquery';

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));
const TEXT_IMAGE_CHANGE_GROUP = [
    ['Tutoring', images['tutoring.png'].default],
    ['College', images['college.png'].default],
    ['Institute', images['institute.png'].default],
    ['School', images['school.png'].default],
    ['Training Center', images['training_center.png'].default],
    ['Academy', images['academy.png'].default],
    ['Coaching Classes', images['coaching.png'].default]
]

class GibbonLandingPageHome extends Component {
    constructor() {
        super();
        this.state = { text_idx: 0 };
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

    render() {
        return (
            <div className="home_container">
                <Header />
                <div>
                    <p className='heading'>Earn Up To ₹3 Lakh+ Per Month From your
                        <span style={{ textDecoration: "underline", WebkitTextDecorationColor: "#929292", textDecorationColor: "#929292", WebkitTextDecorationStyle: "wavy", textDecorationStyle: "wavy" }}
                            className="first_fold_text_and_image_change"> {TEXT_IMAGE_CHANGE_GROUP[this.state.text_idx % TEXT_IMAGE_CHANGE_GROUP.length][0]}
                        </span>
                    </p>
                    <div className="changing_img_grid_Container">
                        <div className="changing_img_grid_item">Using the Complete <br />Educational Solution  <br />by <span className="under_line"> Gibbon</span></div>
                        <div className="changing_img_grid_item">
                            <div className="brand_img_container">
                                <img src={TEXT_IMAGE_CHANGE_GROUP[this.state.text_idx % TEXT_IMAGE_CHANGE_GROUP.length][1]} alt='brand' className='Brand_img first_fold_text_and_image_change' />
                            </div>
                        </div>
                    </div>
                </div>
                <GibbonFormContainer />
                <ScrollerSolution />
                <VedioSection />
                <ExplainedCardShow />
                <div className="talk_to_expert_container">
                    <a href="#get_started" style={{ textDecoration: "none" }}>
                        <div className="talk_to_expert_text" style={{ marginTop: "23%" }}>Get Started</div>
                    </a>
                </div>
                <div className="get_started_text" style={{ textDecoration: "none", fontSize: "7vw", marginTop: "8%" }}>FAQs</div>
                <GibbonFaqContainer />
                <ScrollerTestimonial />
                <FeaturedIn />
                <Footer />
            </div>
        )
    }
}

export default GibbonLandingPageHome
