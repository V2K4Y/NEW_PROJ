import { Component } from 'react'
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
class GibbonLandingPageHome extends Component {
  
    render() {
        return (
            <div className="container-fluid home_container">
                <div className="row">
                    <div className="col-12">
                        <Header />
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
                </div>
            </div>
        )
    }
}

export default GibbonLandingPageHome
