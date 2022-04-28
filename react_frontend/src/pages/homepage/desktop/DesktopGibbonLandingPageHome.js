import DesktopHeader from '../../general_components/desktop/DesktopHeader'
import DesktopGibbonFormContainer from './DesktopGibbonFormContainer'
import './DesktopGibbonLandingPageHome.css'
// import Coaching_img1 from '../../../assets/desktop_coaching_img1.png'
import DesktopSolutionCards from '../../general_components/desktop/DesktopSolutionCards'
import DesktopExplainedCardShow from '../../general_components/desktop/DesktopExplainedCardShow'
import DesktopGibbonFaqsContainer from './DesktopGibbonFaqsContainer'
import DesktopFeaturedIn from '../../general_components/desktop/DesktopFeaturedIn'
import DesktopFooter from '../../general_components/desktop/DesktopFooter'
import DesktopTestimonial from '../../general_components/desktop/DesktopTestimonial'
import DesktopVideoSection from '../../general_components/desktop/DesktopVideoSection'
import { Helmet } from "react-helmet"

function DesktopGibbonLandingPageHome() {
    return (
        <>
            <Helmet>
                <title>Make your Brand Online-Ready with Gibbon by EduGorilla</title>
                <meta name="description" content="Start your Educational Brand in just 30 Minutes with Gibbon and get Online-Ready. Get 24*7 Support for Tech and Content, upload LIVE classes and video courses. Host mock tests from our collection for 1600+ exams." />
                {/* facebook meta start  */}
                <meta property="og:url" content="https://gibbon.edugorilla.com/" />  {/*Page URL*/}
                <meta property="og:title" content="Make your Brand Online-Ready with Gibbon by EduGorilla" /> {/*Meta Title*/}
                <meta property="og:site_name" content="Make your Brand Online-Ready with Gibbon by EduGorilla" /> {/*Meta Title*/}
                <meta property="og:description" content="Start your Educational Brand in just 30 Minutes with Gibbon and get Online-Ready. Get 24*7 Support for Tech and Content, upload LIVE classes and video courses. Host mock tests from our collection for 1600+ exams."  />
                <meta property="og:image"  content="https://drive.google.com/uc?export=view&id=17RIr2dgqiLuMOp1WD5_0HNYeEMz4LHqt" />  {/*og:image URL*/}
                <meta property="og:image:secure_url"  content="https://drive.google.com/uc?export=view&id=17RIr2dgqiLuMOp1WD5_0HNYeEMz4LHqt" /> {/*og:image URL*/}
                {/* facebook meta end */}
                {/* twitter meta start */}
                <meta name="twitter:url" content="https://gibbon.edugorilla.com/" /> {/* Page URL*/}
                <meta name="twitter:image:src" content="https://drive.google.com/uc?export=view&id=17RIr2dgqiLuMOp1WD5_0HNYeEMz4LHqt" />   {/*og:image URL*/}
                <meta property="twitter:title" content="Make your Brand Online-Ready with Gibbon by EduGorilla" /> {/*Meta Title*/}
                <meta property="twitter:description" content="Start your Educational Brand in just 30 Minutes with Gibbon and get Online-Ready. Get 24*7 Support for Tech and Content, upload LIVE classes and video courses. Host mock tests from our collection for 1600+ exams." />
                {/* twitter meta end */}
            </Helmet>
            <div className="container-fluid desktop_home_container">
                <DesktopHeader />
                <DesktopGibbonFormContainer />
                <DesktopSolutionCards />
                <DesktopVideoSection />
                <DesktopExplainedCardShow />
                <DesktopGibbonFaqsContainer />
                <DesktopTestimonial />
                <DesktopFeaturedIn />
                <DesktopFooter />
            </div>
        </>
    )
}

export default DesktopGibbonLandingPageHome
