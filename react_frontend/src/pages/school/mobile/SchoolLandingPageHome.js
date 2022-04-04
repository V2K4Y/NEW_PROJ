import Header from "../../general_components/mobile/Header";
import './SchoolLandingPageHome.css';
import SchoolBookDemo from './SchoolBookDemo';
import CoachingTrustedBy from "../../coaching/mobile/CoachingTrustedBy";
import ScrollerSolution from '../../general_components/mobile/ScrollerSolution';
import CoachingEducators from '../../coaching/mobile/CoachingEducators';
import VedioSection from '../../general_components/mobile/VedioSection';
import ExplainedCardShow from '../../general_components/mobile/ExplainedCardShow';
import FeaturedIn from '../../general_components/mobile/FeaturedIn'

function SchoolLandingPageHome() {
    return (
        <div className="container-fluid school_home_container">
            <Header />
            <SchoolBookDemo />
            <CoachingTrustedBy
                text_1="School"
                text_2="Cities"
                text_3="1000+" />
            <ScrollerSolution
                heading_6="Create & Sell Video Course"
                content_6="Upload your videos in advance or Go LIVE & sell it at your own marked price."
                content_1="Get ready-made content from Kindergarten to Class 12th with robust technology & dedicated support."
                content_3="Conduct tests like Scholarships through our LIVE Proctoring Feature & increase your admissions."
                content_5="Get your School Future-Ready & reach out to the mass audience even while you sleep!"
                image_6="scroller6_2.png"
            />
            <CoachingEducators />
            <VedioSection />
            <FeaturedIn />
            <ExplainedCardShow
                content_1="Higher Admissions for your School using Digital Classrooms, Live Classes, Online Tests & Video Lectures."
            />
        </div>
    )
}

export default SchoolLandingPageHome;
