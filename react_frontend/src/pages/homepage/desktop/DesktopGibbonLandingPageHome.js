import DesktopHeader from '../../general_components/desktop/DesktopHeader'
import DesktopGibbonFormContainer from './DesktopGibbonFormContainer'
import './DesktopGibbonLandingPageHome.css'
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
