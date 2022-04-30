import DesktopHeader from '../../general_components/desktop/DesktopHeader'
import DesktopCoachingBookDemo from './DesktopCoachingBookDemo'
import DesktopSolutionCards from '../../general_components/desktop/DesktopSolutionCards'
import DesktopVideoSection from '../../general_components/desktop/DesktopVideoSection'
import DesktopExplainedCardShow from '../../general_components/desktop/DesktopExplainedCardShow'
import DesktopCoachingEducators from './DesktopCoachingEducators'
import DesktopTestimonial from '../../general_components/desktop/DesktopTestimonial'
import DesktopCoachingForm from './DesktopCoachingForm'
import DesktopFooter from '../../general_components/desktop/DesktopFooter'
import DesktopFeaturedIn from '../../general_components/desktop/DesktopFeaturedIn'
import { Helmet } from "react-helmet"

const url_query_arg_v = new URLSearchParams(window.location.search).get("v")

function DesktopCoachingLandingPageHome() {
    return (
        <>
            <Helmet>
                <title>Start an Online Coaching Business & Earn Up To 3 Lakh+ Per Month With Gibbon</title>
                <meta name="description" content="Are you planning to start an online coaching business or center or institute or classes? Go live in just 30 minutes with Gibbon" />
                {/* facebook meta start  */}
                <meta property="og:url" content="https://gibbon.edugorilla.com/coaching" />  {/*Page URL*/}
                <meta property="og:site_name" content="Start an Online Coaching Business & Earn Up To 3 Lakh+ Per Month With Gibbon" /> {/*Meta Title*/}
                <meta property="og:image" content="../../../assets/og_coaching.jpg" />  {/*og:image URL*/}
                <meta property="og:image:secure_url" content="../../../assets/og_coaching.jpg" /> {/*og:image URL*/}
                {/* facebook meta end */}
                {/* twitter meta start */}
                <meta name="twitter:url" content="https://gibbon.edugorilla.com/coaching" /> {/* Page URL*/}
                <meta name="twitter:image:src" content="../../../assets/og_coaching.jpg" />   {/*og:image URL*/}
                {/* twitter meta end */}
            </Helmet>
            {(() => {
                if (url_query_arg_v === "planning-coaching") {
                    return (
                        <Helmet>
                            <title>Planning to Start an Online Coaching Business? Go Live in 30 Minutes with Gibbon</title>
                            <meta name="description" content="Are you planning to start an online coaching business or center or institute? Gibbon can help you scale your business & earn up to 3 Lakh+ Per Month" />
                            {/* facebook meta start  */}
                            <meta property="og:url" content="https://gibbon.edugorilla.com/coaching?v=planning-coaching" />  {/*Page URL*/}
                            <meta property="og:site_name" content="Planning to Start an Online Coaching Business? Go Live in 30 Minutes with Gibbon" /> {/*Meta Title*/}
                            {/* facebook meta end */}
                            {/* twitter meta start */}
                            <meta name="twitter:url" content="https://gibbon.edugorilla.com/coaching?v=planning-coaching" /> {/* Page URL*/}
                            {/* twitter meta end */}
                        </Helmet>
                    )
                }
                if (url_query_arg_v === "starting-planning-coaching") {
                    return (
                        <Helmet>
                            {/* facebook meta start  */}
                            <meta property="og:url" content="https://gibbon.edugorilla.com/coaching?v=starting-planning-coaching" />  {/*Page URL*/}
                            {/* facebook meta end */}
                            {/* twitter meta start */}
                            <meta name="twitter:url" content="https://gibbon.edugorilla.com/coaching?v=starting-planning-coaching" /> {/* Page URL*/}
                            {/* twitter meta end */}
                        </Helmet>
                    )
                }
            })()}
            <div className="container-fluid desktop_home_container">
                <DesktopHeader />
                <DesktopCoachingBookDemo />
                <DesktopSolutionCards />
                <DesktopCoachingEducators />
                <DesktopVideoSection />
                <DesktopExplainedCardShow />
                <DesktopTestimonial />
                <DesktopCoachingForm />
                <DesktopFeaturedIn />
                <DesktopFooter />
            </div>
        </>
    )
}

export default DesktopCoachingLandingPageHome
