import './FringeBenifits.css'
import { MdOutlineSchool } from "react-icons/md";
import { BsFillArrowRightCircleFill } from "react-icons/bs"

const FringeBenifits = () => {
    const Fringe_Benifits_content = [
        "Create Unlimited Video Course",
        "Most Secured Video Hosting",
        <>{"Secure & Safe Live Streaming"}<br /><br /></>,
        "Create Unlimited Tests, Quizzes",
        "Current Affairs, E-library, Notes",
        <>{"Upload Unlimited Content"}<br /><br /></>,
        "Manage Admin Access & Roles",
        "Referral Programs",
        <>{"Promotional Discount Coupons"}<br /><br /></>,
        "Real-Time Conversion Tracking",
        "Real-Time Sales Reporting ",
        <>{"Integrated Payment Gateway"}<br /><br /></>,
        "Custom Domain",
        "Multiple Customization",
        "SEO Friendly Website & App"
    ]

    return (
        <div className="fringe_benifits_Container row">
            <div className="fringe_benifits_heading"><span style={{ color: "#F0512C" }}>Gibbon’s</span> <span style={{ color: "#000000" }}>Fringe Benefits</span></div>
            {Fringe_Benifits_content.map((fringe_items, index) =>
                <div className="fringe_benifits_points" key={index}>
                    <span className='fringe_benifits_icon'><MdOutlineSchool /></span>
                    {fringe_items}
                </div>
            )}
            <div className="get_started_v2_container">
                <div className="get_started_v2_heading">Want to see how Gibbon can  <br />help you become Online-Ready?</div>
                <a href="#get_started" className="get_started_v2_button_conatiner">
                    <span className="get_started_v2_text col-8">Get Started</span>
                    <span className="col-4"><BsFillArrowRightCircleFill className="get_started_v2_arrow_icon" /></span>
                </a>
            </div>
        </div>
    )
}

export default FringeBenifits