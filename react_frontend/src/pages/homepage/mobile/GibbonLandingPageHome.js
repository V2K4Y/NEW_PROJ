import { Component } from 'react'
import Header from '../../general_components/mobile/Header'
import GibbonBookDemo from './GibbonBookDemo'
import ScrollerSolutionV2 from './ScrollerSolutionV2'
import FringeBenifits from './fringe_benifits/FringeBenifits'
import CoachingEducators from '../../coaching/mobile/CoachingEducators'
import GibbonExplained from './gibbon_explained/GibbonExplained'
import FeaturedIn from '../../general_components/mobile/FeaturedIn'
import ExplainedCardShowV2 from './why_gibbon_v2/ExplainedCardShowV2'
import HighestEarners from './highest_earners/HighestEarners'
import TestimonialV2 from './testimonial_v2/TestimonialV2'
import GibbonFAQ from './faq/GibbonFAQ'
import GibbonFormContainer from './GibbonFormContainer'
import Footer from '../../general_components/mobile/Footer'
import './GibbonLandingPageHome.css'
import { Helmet } from "react-helmet"
class GibbonLandingPageHome extends Component {

    render() {
        return (
            <>
                <Helmet>
                    <title>Make your Brand Online-Ready with Gibbon by EduGorilla</title>
                    <meta name="description" content="Start your Educational Brand in just 30 Minutes with Gibbon and get Online-Ready. Get 24*7 Support for Tech and Content, upload LIVE classes and video courses. Host mock tests from our collection for 1400+ exams." />
                    {/* facebook meta start  */}
                    <meta property="og:url" content="https://gibbon.edugorilla.com/" />  {/*Page URL*/}
                    <meta property="og:title" content="Gibbon by EduGorilla | Start your own Online Education Platform" /> {/*Meta Title*/}
                    <meta property="og:site_name" content="Make your Brand Online-Ready with Gibbon by EduGorilla" /> {/*Meta Title*/}
                    <meta property="og:description" content="Gibbon by EduGorilla, empowers Creators, Educators, Educational Institutions, and Schools with their own branded App & Website and features like Live Streaming & Recording, Create & Sell Video Course etc." />
                    <meta property="og:image" content="https://drive.google.com/uc?export=view&id=17RIr2dgqiLuMOp1WD5_0HNYeEMz4LHqt" />  {/*og:image URL*/}
                    <meta property="og:image:secure_url" content="https://drive.google.com/uc?export=view&id=17RIr2dgqiLuMOp1WD5_0HNYeEMz4LHqt" /> {/*og:image URL*/}
                    {/* facebook meta end */}
                    {/* twitter meta start */}
                    <meta name="twitter:url" content="https://gibbon.edugorilla.com/" /> {/* Page URL*/}
                    <meta name="twitter:image:src" content="https://drive.google.com/uc?export=view&id=17RIr2dgqiLuMOp1WD5_0HNYeEMz4LHqt" />   {/*og:image URL*/}
                    <meta property="twitter:title" content="Gibbon by EduGorilla | Start your own Online Education Platform" /> {/*Meta Title*/}
                    <meta property="twitter:description" content="Gibbon by EduGorilla, empowers Creators, Educators, Educational Institutions, and Schools with their own branded App & Website and features like Live Streaming & Recording, Create & Sell Video Course etc." />
                    {/* twitter meta end */}
                </Helmet>
                <div className="container-fluid home_container">
                    <Header />
                    <GibbonBookDemo />
                    <ScrollerSolutionV2 />
                    <FringeBenifits />
                    <CoachingEducators />
                    <GibbonExplained />
                    <FeaturedIn />
                    <ExplainedCardShowV2 />
                    <HighestEarners />
                    <TestimonialV2 />
                    <GibbonFAQ />
                    <GibbonFormContainer />
                    <Footer />
                </div>
            </>
        )
    }
}

export default GibbonLandingPageHome
