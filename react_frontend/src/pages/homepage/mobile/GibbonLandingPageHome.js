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
                    <title>Start your Online Educational Academy & Earn Up To 3 Lakh+ Per Month</title>
                    <meta name="description" content="Onboard with Gibbon and take your Online Educational Academy live in just 30 mins. Get Tech, Content, Support, Conduct Tests & Classes, Live Proctoring & more." />
                    {/* facebook meta start  */}
                    <meta property="og:url" content="https://gibbon.edugorilla.com/" />  {/*Page URL*/}
                    <meta property="og:site_name" content="Start your Online Educational Academy & Earn Up To 3 Lakh+ Per Month" /> {/*Meta Title*/}
                    <meta property="og:image" content="../../../assets/og_gibbon.jpg" />  {/*og:image URL*/}
                    <meta property="og:image:secure_url" content="../../../assets/og_gibbon.jpg" /> {/*og:image URL*/}
                    {/* facebook meta end */}
                    {/* twitter meta start */}
                    <meta name="twitter:url" content="https://gibbon.edugorilla.com/" /> {/* Page URL*/}
                    <meta name="twitter:image:src" content="../../../assets/og_gibbon.jpg" />   {/*og:image URL*/}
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
