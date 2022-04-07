import DesktopHeader from '../../general_components/desktop/DesktopHeader';
import './DesktopSchoolLandingPageHome.css';
import DesktopSchoolBookDemo from './DesktopSchoolBookDemo';
import DesktopSolutionCards from '../../general_components/desktop/DesktopSolutionCards';
import DesktopCoachingEducators from '../../coaching/desktop/DesktopCoachingEducators';
import DesktopVideoSection from '../../general_components/desktop/DesktopVideoSection';
import DesktopExplainedCardShow from '../../general_components/desktop/DesktopExplainedCardShow';


function DesktopSchoolLandingPageHome() {
    return (
        <div className="container-fluid school_home_container">
            <DesktopHeader />
            <DesktopSchoolBookDemo />
            <DesktopSolutionCards
                heading_6="Create & Sell Video Course"
                content_6="Upload your videos in advance or Go LIVE & sell it at your own marked price."
                content_1="Get ready-made content from Kindergarten to Class 12th with robust technology & dedicated support."
                content_3="Conduct tests like Scholarships through our LIVE Proctoring Feature & increase your admissions."
                content_5="Get your School Future-Ready & reach out to the mass audience even while you sleep!"
                image_6="scroller6_2.png"
                image_6_1="scroller_blue6_2.png"
            />
            <DesktopCoachingEducators />
            <DesktopVideoSection />
            <DesktopExplainedCardShow 
             content_1 = "Higher Admissions for your School using Digital Classrooms, Live Classes, Online Tests & Video Lectures."
            />
        </div>

    )
}

export default DesktopSchoolLandingPageHome
