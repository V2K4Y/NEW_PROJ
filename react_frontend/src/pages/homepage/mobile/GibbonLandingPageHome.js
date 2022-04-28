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
import { Helmet } from "react-helmet"
class GibbonLandingPageHome extends Component {

    render() {
        return (
            <>
                <Helmet>
                    <title>Make your Brand Online-Ready with Gibbon by EduGorilla</title>
                    <meta name="description" content="Start your Educational Brand in just 30 Minutes with Gibbon and get Online-Ready. Get 24*7 Support for Tech and Content, upload LIVE classes and video courses. Host mock tests from our collection for 1600+ exams." />
                    {/* facebook meta start  */}
                    <meta property="og:url" content="https://gibbon.edugorilla.com/" />  {/*Page URL*/}
                    <meta property="og:title" content="Make your Brand Online-Ready with Gibbon by EduGorilla" /> {/*Meta Title*/}
                    <meta property="og:site_name" content="Make your Brand Online-Ready with Gibbon by EduGorilla" /> {/*Meta Title*/}
                    <meta property="og:description" content="Start your Educational Brand in just 30 Minutes with Gibbon and get Online-Ready. Get 24*7 Support for Tech and Content, upload LIVE classes and video courses. Host mock tests from our collection for 1600+ exams." />
                    <meta property="og:image" content="https://drive.google.com/uc?export=view&id=17RIr2dgqiLuMOp1WD5_0HNYeEMz4LHqt" />  {/*og:image URL*/}
                    <meta property="og:image:secure_url" content="https://drive.google.com/uc?export=view&id=17RIr2dgqiLuMOp1WD5_0HNYeEMz4LHqt" /> {/*og:image URL*/}
                    {/* facebook meta end */}
                    {/* twitter meta start */}
                    <meta name="twitter:url" content="https://gibbon.edugorilla.com/" /> {/* Page URL*/}
                    <meta name="twitter:image:src" content="https://drive.google.com/uc?export=view&id=17RIr2dgqiLuMOp1WD5_0HNYeEMz4LHqt" />   {/*og:image URL*/}
                    <meta property="twitter:title" content="Make your Brand Online-Ready with Gibbon by EduGorilla" /> {/*Meta Title*/}
                    <meta property="twitter:description" content="Start your Educational Brand in just 30 Minutes with Gibbon and get Online-Ready. Get 24*7 Support for Tech and Content, upload LIVE classes and video courses. Host mock tests from our collection for 1600+ exams." />
                    {/* twitter meta end */}
                </Helmet>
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
            </>
        )
    }
}

export default GibbonLandingPageHome
