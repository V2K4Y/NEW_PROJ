import { Component } from 'react'
import Header from '../../general_components/mobile/Header'
import GibbonBookDemo from '../../homepage/mobile/GibbonBookDemo'
import { Helmet } from "react-helmet"
import TrustedByV2 from '../../general_components/mobile/TrustedByV2'
import ScrollerSolutionV2 from '../../homepage/mobile/ScrollerSolutionV2'
import FringeBenifits from '../../homepage/mobile/fringe_benifits/FringeBenifits'
import CoachingEducators from '../../coaching/mobile/CoachingEducators'
import GibbonFAQ from '../../homepage/mobile/faq/GibbonFAQ'
import TestimonialV2 from '../../homepage/mobile/testimonial_v2/TestimonialV2'
import Footer from '../../general_components/mobile/Footer'
import GetStartedContainer from '../../general_components/mobile/get_started_container/GetStartedContainer'
import GetStartedText from '../../general_components/mobile/get_started_text/GetStartedText'

class PPCLandingPage extends Component {
    constructor(props) {
        super(props);

        this.style_get_started = {
            get_started_text: { background: '#F0502E', color: '#FFFFFF' },
            get_started_arrow: { color: '#FFFFFF' }
        }
    }

    render() {
        return (
            <>
                <Helmet>
                    <title>Make your Brand Online-Ready with Gibbon by EduGorilla</title>
                    <meta name="description" content="noindex" />
                </Helmet>
                <div className="container-fluid home_container">
                    <Header />
                    <GibbonBookDemo />
                    <TestimonialV2 />
                    <TrustedByV2 />
                    <ScrollerSolutionV2 />
                    <FringeBenifits />
                    <CoachingEducators />
                    <GetStartedText get_started_text_style={this.style_get_started.get_started_text} get_started_arrow_style={this.style_get_started.get_started_arrow}/>
                    <GibbonFAQ />
                    <GetStartedContainer />
                    <Footer />
                </div>
            </>
        )
    }
}

export default PPCLandingPage