import Header from "../../general_components/mobile/Header";
import './SchoolLandingPageHome.css';
import SchoolBookDemo from './SchoolBookDemo';
import ScrollerSolution from '../../general_components/mobile/ScrollerSolution';
import CoachingEducators from '../../coaching/mobile/CoachingEducators';
import VedioSection from '../../general_components/mobile/VedioSection';
import ExplainedCardShow from '../../general_components/mobile/ExplainedCardShow';
import FeaturedIn from '../../general_components/mobile/FeaturedIn';
import ScrollerTestimonial from "../../general_components/mobile/ScrollerTestimonial";
import CoachingForm from "../../coaching/mobile/CoachingForm";
import Footer from "../../general_components/mobile/Footer";
import { Helmet } from "react-helmet";
import TrustedByV2 from "../../general_components/mobile/TrustedByV2";
import FringeBenifits from "../../homepage/mobile/fringe_benifits/FringeBenifits";

function SchoolLandingPageHome() {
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
                <Header logo='logo_school.png'/>
                <SchoolBookDemo />
                <TrustedByV2
                    text_1="Schools"
                    text_2="Cities"
                    text_3="1000+" />
                <ScrollerSolution
                    heading_6="Create & Sell Video Courses"
                    content_6="Upload your content in advance or Go LIVE and sell it at your own marked price."
                    content_1="Get ready-made content from Kindergarten to Class 12th with robust technology & dedicated support."
                    content_3="Conduct tests like Scholarships through our LIVE Proctoring Feature & increase your admissions."
                    content_5="Get your School Future-Ready & reach out to the mass audience even while you sleep!"
                    image_6="scroller6_2.png"
                    image_5 = "Scroller5_school.png"
                    image_5_1 = "scroller_blue5_school.png"
                    heading_5 = "Reach More Students Online"
                />
                <FringeBenifits />
                <CoachingEducators />
                <VedioSection />
                <FeaturedIn />
                <ExplainedCardShow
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
                <ScrollerTestimonial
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
                <CoachingForm />
                <Footer />
            </div>
        </>
    )
}

export default SchoolLandingPageHome;
