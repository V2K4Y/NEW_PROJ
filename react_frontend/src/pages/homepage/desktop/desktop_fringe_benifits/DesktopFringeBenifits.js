import './DesktopFringeBenifits.css'
import { MdOutlineSchool } from "react-icons/md";
import { BsFillArrowRightCircleFill } from "react-icons/bs"

const DesktopFringeBenifits = (props) => {
    const DESKTOP_FRINGE_BENIFITS_CONTENT_ROW_1 = [
        "Create Unlimited Video Course",
        "Create Unlimited Tests, Quizzes",
        "Manage Admin Access & Roles",
        "Most Secured Video Hosting",
        "Current Affairs, E-library, Notes",
        "Referral Programs",
        "Secure & Safe Live Streaming",
        "Upload Unlimited Content",
        "Promotional Discount Coupons"
    ]
    const DESKTOP_FRINGE_BENIFITS_CONTENT_ROW_2 = [
        "Real-Time Conversion Tracking",
        "Custom Domain",
        "Real-Time Sales Reporting ",
        "Multiple Customization",
        "Integrated Payment Gateway",
        "SEO Friendly Website & App"
    ]

    return (
        <div className="desktop_fringe_benifits_Container row" style={{padding:props.fringe_benifits_Container_padding}}>
            <div className="col-12">
                <div className="desktop_fringe_benifits_heading"><span style={{ color: "#F0512C" }}>Gibbon’s</span> <span style={{ color: "#000000" }}>Fringe Benefits</span></div>
                <div className="row frindge_content_row_1">
                    {DESKTOP_FRINGE_BENIFITS_CONTENT_ROW_1.map((fringe_items, index) =>
                        <div className="col-4 desktop_fringe_benifits_points" key={index}>
                            <span className='desktop_fringe_benifits_icon'><MdOutlineSchool /></span>
                            {fringe_items}
                        </div>
                    )}
                </div>
                <div className="row frindge_content_row_2">
                    {DESKTOP_FRINGE_BENIFITS_CONTENT_ROW_2.map((fringe_items, index) =>
                        <div className="col-6 desktop_fringe_benifits_points" key={index}>
                            <span className='desktop_fringe_benifits_icon'><MdOutlineSchool /></span>
                            {fringe_items}
                        </div>
                    )}
                </div>
                <div className="desktop_get_started_v2_container">
                    <div className="desktop_get_started_v2_heading">Want to see how Gibbon can help you become  <br /> Online-Ready?</div>
                    <a href="#get_started" className="desktop_get_started_v2_button_conatiner">
                        <span className="desktop_get_started_v2_text">Get Started</span>
                        <span><BsFillArrowRightCircleFill className="desktop_get_started_v2_arrow_icon" /></span>
                    </a>
                </div>
            </div>
        </div>
    )
}

DesktopFringeBenifits.defaultProps = {
    fringe_benifits_Container_padding: "2% 11% 2% 11%"
}

export default DesktopFringeBenifits