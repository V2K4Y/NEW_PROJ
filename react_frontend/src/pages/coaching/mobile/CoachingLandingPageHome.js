import Header from "../../general_components/mobile/Header";
import CoachingBookDemo from "../../coaching/mobile/CoachingBookDemo";
import ScrollerSolution from "../../general_components/mobile/ScrollerSolution";
import CoachingEducators from '../../coaching/mobile/CoachingEducators';
import VedioSection from '../../general_components/mobile/VedioSection';
import FeaturedIn from '../../general_components/mobile/FeaturedIn';
import ExplainedCardShow from '../../general_components/mobile/ExplainedCardShow';
import ScrollerTestimonial from '../../general_components/mobile/ScrollerTestimonial';
import CoachingForm from '../../coaching/mobile/CoachingForm';
import Footer from '../../general_components/mobile/Footer';
import { Helmet } from "react-helmet";
import TrustedByV2 from "../../general_components/mobile/TrustedByV2";
import FringeBenifits from "../../homepage/mobile/fringe_benifits/FringeBenifits";

const url_query_arg_v = new URLSearchParams(window.location.search).get("v")

function CoachingLandingPageHome() {
    return (
        <>
            <Helmet>
                <title>Get your Coaching Institute Online-Ready with Gibbon</title>
                <meta name="description" content="Get your Coaching Institute Online-ready with Gibbon's Plug and Play Solution, available with 24*7 Tech and Content Support, Mock Tests. Also, host your own LIVE Classes and Video Courses. Schedule your demo today!" />
                {/* facebook meta start  */}
                <meta property="og:url" content="https://gibbon.edugorilla.com/coaching" />  {/*Page URL*/}
                <meta property="og:site_name" content="Get your Coaching Institute Online-Ready with Gibbon" /> {/*Meta Title*/}
                <meta property="og:title" content="Get your Coaching Institute Online-Ready with Gibbon" /> {/*Meta Title*/}
                <meta property="og:description" content="Get your Coaching Institute Online-ready with Gibbon's Plug and Play Solution, available with 24*7 Tech and Content Support, Mock Tests. Also, host your own LIVE Classes and Video Courses. Schedule your demo today!" />
                <meta property="og:image" content="https://drive.google.com/uc?export=view&id=1A3LA5BrbZmIgQaIoQ_9o_AX8Kk0AlAAO" />  {/*og:image URL*/}
                <meta property="og:image:secure_url" content="https://drive.google.com/uc?export=view&id=1A3LA5BrbZmIgQaIoQ_9o_AX8Kk0AlAAO" /> {/*og:image URL*/}
                {/* facebook meta end */}
                {/* twitter meta start */}
                <meta name="twitter:url" content="https://gibbon.edugorilla.com/coaching" /> {/* Page URL*/}
                <meta name="twitter:image:src" content="https://drive.google.com/uc?export=view&id=1A3LA5BrbZmIgQaIoQ_9o_AX8Kk0AlAAO" />   {/*og:image URL*/}
                <meta property="twitter:title" content="Get your Coaching Institute Online-Ready with Gibbon" /> {/*Meta Title*/}
                <meta property="twitter:description" content="Get your Coaching Institute Online-ready with Gibbon's Plug and Play Solution, available with 24*7 Tech and Content Support, Mock Tests. Also, host your own LIVE Classes and Video Courses. Schedule your demo today!" />
                {/* twitter meta end */}
            </Helmet>
            {(() => {
                if (url_query_arg_v === "planning-coaching") {
                    return (
                        <Helmet>
                            {/* facebook meta start  */}
                            <meta property="og:url" content="https://gibbon.edugorilla.com/coaching?v=planning-coaching" />  {/*Page URL*/}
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
                <Header logo='logo_institute.png'/>
                <CoachingBookDemo />
                <TrustedByV2 />
                <ScrollerSolution />
                <FringeBenifits />
                <CoachingEducators />
                <VedioSection />
                <FeaturedIn />
                <ExplainedCardShow />
                <ScrollerTestimonial
                    sub_heading_1= "Managing Director, iPrep"
                    sub_heading_2= "Director, Eduinfy Academy"
                    sub_heading_3= "President"
                    sub_heading_4= "CEO, E Vikasam"
                    sub_heading_5= "Founder, UPSC KUROOKSHETRA" />
                <CoachingForm />
                <Footer />
            </div>
        </>
    )
}

export default CoachingLandingPageHome;