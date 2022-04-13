import Header from "../../general_components/mobile/Header";
import CoachingBookDemo from "../../coaching/mobile/CoachingBookDemo";
import ScrollerSolution from "../../general_components/mobile/ScrollerSolution";
import CoachingTrustedBy from "../../coaching/mobile/CoachingTrustedBy";
import CoachingEducators from '../../coaching/mobile/CoachingEducators';
import VedioSection from '../../general_components/mobile/VedioSection';
import FeaturedIn from '../../general_components/mobile/FeaturedIn';
import ExplainedCardShow from '../../general_components/mobile/ExplainedCardShow';
import ScrollerTestimonial from '../../general_components/mobile/ScrollerTestimonial';
import CoachingForm from '../../coaching/mobile/CoachingForm';
import Footer from '../../general_components/mobile/Footer';
import { Helmet } from "react-helmet";

const url_query_arg_v = new URLSearchParams(window.location.search).get("v")

function CoachingLandingPageHome() {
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
            <div className="container_fluid home_container" >
                <Header />
                <CoachingBookDemo />
                <CoachingTrustedBy />
                <ScrollerSolution />
                <CoachingEducators />
                <VedioSection />
                <FeaturedIn />
                <ExplainedCardShow />
                <ScrollerTestimonial />
                <CoachingForm />
                <Footer />
            </div>
        </>
    )
}

export default CoachingLandingPageHome;