import DesktopHeader from '../../general_components/desktop/DesktopHeader';
import './DesktopSchoolLandingPageHome.css';
import DesktopSchoolBookDemo from './DesktopSchoolBookDemo';
import DesktopSolutionCards from '../../general_components/desktop/DesktopSolutionCards';
import DesktopCoachingEducators from '../../coaching/desktop/DesktopCoachingEducators';
import DesktopVideoSection from '../../general_components/desktop/DesktopVideoSection';
import DesktopExplainedCardShow from '../../general_components/desktop/DesktopExplainedCardShow';
import DesktopTestimonial from '../../general_components/desktop/DesktopTestimonial';
import DesktopCoachingForm from '../../coaching/desktop/DesktopCoachingForm';
import DesktopFooter from '../../general_components/desktop/DesktopFooter';
import DesktopFeaturedIn from "../../general_components/desktop/DesktopFeaturedIn";
import DesktopFringeBenifits from "../../homepage/desktop/desktop_fringe_benifits/DesktopFringeBenifits"
import { Helmet } from "react-helmet";


function DesktopSchoolLandingPageHome() {
    return (
        <>
            <Helmet>
                <title>Make your School Future-Ready with Gibbon by EduGorilla</title>
                <meta name="description" content="It's your time to take your School to new heights and make it future-ready with Gibbon. Get Tech, Content, Support, Conduct Tests & Classes, Live Proctoring & more." />
                {/* facebook meta start  */}
                <meta property="og:url" content="https://gibbon.edugorilla.com/school" />  {/*Page URL*/}
                <meta property="og:site_name" content="Make your School Future-Ready with Gibbon by EduGorilla" /> {/*Meta Title*/}
                <meta property="og:title" content="Make your School Future-Ready with Gibbon by EduGorilla" /> {/*Meta Title*/}
                <meta property="og:description" content="It's your time to take your School to new heights and make it future-ready with Gibbon. Get Tech, Content, Support, Conduct Tests & Classes, Live Proctoring & more." />
                <meta property="og:image" content="https://drive.google.com/uc?export=view&id=1TGqiu5dOeXPFDomSmYoL9-M-Mw_CGQyT" />  {/*og:image URL*/}
                <meta property="og:image:secure_url" content="https://drive.google.com/uc?export=view&id=1TGqiu5dOeXPFDomSmYoL9-M-Mw_CGQyT" /> {/*og:image URL*/}
                {/* facebook meta end */}
                {/* twitter meta start */}
                <meta name="twitter:url" content="https://gibbon.edugorilla.com/school" /> {/* Page URL*/}
                <meta name="twitter:image:src" content="https://drive.google.com/uc?export=view&id=1TGqiu5dOeXPFDomSmYoL9-M-Mw_CGQyT" />   {/*og:image URL*/}
                <meta property="twitter:title" content="Make your School Future-Ready with Gibbon by EduGorilla" /> {/*Meta Title*/}
                <meta property="twitter:description" content="It's your time to take your School to new heights and make it future-ready with Gibbon. Get Tech, Content, Support, Conduct Tests & Classes, Live Proctoring & more." />
                {/* twitter meta end */}
            </Helmet>
            <div className="container-fluid school_home_container">
                <DesktopHeader logo='logo_school.png'/>
                <DesktopSchoolBookDemo />
                <DesktopSolutionCards
                    heading_6="Create & Sell Video Courses"
                    content_6="Upload your content in advance or Go LIVE and sell it at your own marked price."
                    content_1="Get ready-made content from Kindergarten to Class 12th with robust technology & dedicated support."
                    content_3="Conduct tests like Scholarships through our LIVE Proctoring Feature & increase your admissions."
                    content_5="Get your School Future-Ready & reach out to the mass audience even while you sleep!"
                    image_6="scroller6_2.png"
                    image_6_1="scroller_blue6_2.png"
                    image_5 = "Scroller5_school.png"
                    image_5_1 = "scroller_blue5_school.png"
                    heading_5 = "Reach More Students Online"
                />
                <DesktopFringeBenifits fringe_benifits_Container_padding= "5% 11% 5% 11%" />
                <DesktopCoachingEducators />
                <DesktopVideoSection />
                <DesktopExplainedCardShow
                    content_1="Higher Admissions for your School using Digital Classrooms, Live Classes, Online Tests & Video Lectures."
                    heading3_2="Online School"
                    heading4_1="Optimized for"
                    heading4_2="Video Classes"
                    content_2="Get India’s Largest Question Bank of 30 Lakhs++ Questions for Academic & Entrance Exams, accompanied with explanations & automated report cards."
                    content_3="Become EduGorilla’s partner & get a completely customizable website & app for your School. Conduct Online Tests, Create & Upload your own Tests."
                    content_4="Our Portal has been optimized for Safe & Secure Video Hosting and Streaming. Create and Host Unlimited Video Courses and LIVE Classes."
                    content_6="Our R&D team excels in steadfast research, to create Content for Curriculum as well as for additional Upskilling Courses."
                    image_4="studio_school.png"
                />
                <DesktopTestimonial
                    image_1="client_logo_school_1.png"
                    heading_1="DPS Farrukhabad"
                    content_1="Belonging to a lower-tier city, we required a system to provide education online to our students. Through Gibbon we provided education online and were also able to get more admissions and encompass more subjects and exams."
                    image_2="client_logo_school_2.png"
                    heading_2="Doon Valley High School"
                    content_2="Gibbon’s scrapbooks and animated videos are very captivating for young minds and provide an all-around experience for students. We were not only able to resume teaching our primary level students but also the pre-primary ones as well, especially during the pandemic."
                    image_3="client_logo_school_3.png"
                    heading_3="VS Public School"
                    content_3="Being affiliated with UP Board our needs included the ability to provide education to our Hindi medium students. Thankfully, Gibbon is vernacular language friendly and provides content that is available in the Hindi language."
                    image_4="client_logo_school_4.png"
                    heading_4="Golden Bird Inter College"
                    content_4="We were a newly opened school and were hit hard during the pandemic. We needed to go online fast and provide our students with good quality education. So, we opted for the elementary plan by Gibbon and we loved it so much that now we aim to opt for the Master Plan."
                    image_5="client_logo_school_5.png"
                    heading_5="ML International School"
                    content_5="We didn’t just want a layman setup, we wanted an advanced online classroom setup. That is exactly what Gibbon provided. Top-notch LIVE classes, video courses, quizzes and online mock tests. Thanks to Gibbon, we increased our admissions as well."
                />
                <DesktopCoachingForm />
                <DesktopFeaturedIn />
                <DesktopFooter />
            </div>
        </>
    )
}

export default DesktopSchoolLandingPageHome
