import DesktopHeader from '../../general_components/desktop/DesktopHeader'
import './DesktopGibbonLandingPageHome.css'
import { Helmet } from "react-helmet"
import DesktopGibbonBookDemo from './desktop_book_demo/DesktopGibbonBookDemo'
import DesktoSolutionV2 from './desktop_solution_v2/DesktopSolutionV2'
import DesktopFringeBenifits from './desktop_fringe_benifits/DesktopFringeBenifits'
import CoachingEducators from '../../coaching/desktop/DesktopCoachingEducators'
import DesktopFeaturedIn from '../../general_components/desktop/DesktopFeaturedIn'
import DesktopExplainedCardShowV2 from './desktop_explain_why_v2/DesktopExplainedCardShowV2'
import DesktopHighestEarners from './desktop_highest_earners/DesktopHighestEarners'
import DesktopTestimonialV2 from './desktop_testimonial_v2/DesktopTestimonialV2'
import DesktopGibbonFormContainer from './desktop_gibbon_form_container/DesktopGibbonFormContainer'
import DesktopFooter from '../../general_components/desktop/DesktopFooter'
import GibbonFAQ from '../mobile/faq/GibbonFAQ'

function DesktopGibbonLandingPageHome() {
    return (
        <>
            <Helmet>
                <title>Gibbon by EduGorilla | Start your own Online Education Platform</title>
                <meta name="description" content="Gibbon by EduGorilla, empowers Creators, Educators, Educational Institutions, and Schools with their own branded App & Website and features like Live Streaming & Recording, Create & Sell Video Course etc." />
                {/* facebook meta start  */}
                <meta property="og:url" content="https://gibbon.edugorilla.com/" />  {/*Page URL*/}
                <meta property="og:title" content="Gibbon by EduGorilla | Start your own Online Education Platform" /> {/*Meta Title*/}
                <meta property="og:site_name" content="Gibbon by EduGorilla | Start your own Online Education Platform" /> {/*Meta Title*/}
                <meta property="og:description" content="Gibbon by EduGorilla, empowers Creators, Educators, Educational Institutions, and Schools with their own branded App & Website and features like Live Streaming & Recording, Create & Sell Video Course etc."  />
                <meta property="og:image"  content="https://drive.google.com/uc?export=view&id=17RIr2dgqiLuMOp1WD5_0HNYeEMz4LHqt" />  {/*og:image URL*/}
                <meta property="og:image:secure_url"  content="https://drive.google.com/uc?export=view&id=17RIr2dgqiLuMOp1WD5_0HNYeEMz4LHqt" /> {/*og:image URL*/}
                {/* facebook meta end */}
                {/* twitter meta start */}
                <meta name="twitter:url" content="https://gibbon.edugorilla.com/" /> {/* Page URL*/}
                <meta name="twitter:image:src" content="https://drive.google.com/uc?export=view&id=17RIr2dgqiLuMOp1WD5_0HNYeEMz4LHqt" />   {/*og:image URL*/}
                <meta property="twitter:title" content="Gibbon by EduGorilla | Start your own Online Education Platform" /> {/*Meta Title*/}
                <meta property="twitter:description" content="Gibbon by EduGorilla, empowers Creators, Educators, Educational Institutions, and Schools with their own branded App & Website and features like Live Streaming & Recording, Create & Sell Video Course etc." />
                {/* twitter meta end */}
            </Helmet>
            <div className="container-fluid desktop_home_container desktop_main_container">
                <DesktopHeader />
                <DesktopGibbonBookDemo />
                <DesktoSolutionV2 />
                <DesktopFringeBenifits />
                <CoachingEducators />
                <DesktopFeaturedIn />
                <DesktopExplainedCardShowV2 />
                <DesktopHighestEarners />
                <DesktopTestimonialV2 />
                <GibbonFAQ />
                <DesktopGibbonFormContainer />
                <DesktopFooter />
            </div>
        </>
    )
}

export default DesktopGibbonLandingPageHome
