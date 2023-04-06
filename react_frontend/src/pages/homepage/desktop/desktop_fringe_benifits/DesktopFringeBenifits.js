import { Component } from 'react';
import './DesktopFringeBenifits.css'
import { BsFillArrowRightCircleFill } from "react-icons/bs"
import { BsFillCaretRightFill } from "react-icons/bs"
import Carousel from 'react-bootstrap/Carousel'
import DesktopLine from '../DesktopLine';

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('./assets', false, /\.(png|jpe?g|svg)$/));

class DesktopFringeBenifits extends Component {
    constructor(props) {
        super(props)
        this.desktop_fringe_benifits_content = [
            {
                heading: "Complete ERP Solution",
                sub_heading: "Automate your School's end to end process within minutes.",
                icon_color: "#1000CB",
                content: [
                    "Learning Management System",
                    "Fee & Admission Management",
                    "Attendance Management"
                ],
                heading_bg_color: "#D5D7FF",
                heading_color: "#030546",
                img: images['fringe_1.png'].default
            },
            {
                heading: "Secured Classes and Courses",
                sub_heading: "Give your learners a great learning experience with safe & secure system.",
                icon_color: "#00CB51",
                content: [
                    "Create Unlimited Video Course",
                    "Most Secure Video Hosting",
                    "Secure & Safe Live Streaming"
                ],
                heading_bg_color: "#D5FFE9",
                heading_color: "#0A6537",
                img: images['fringe_2.png'].default
            },
            {
                heading: "Access to Tests, Notes & E-library",
                sub_heading: "Easy to Upload & Publish. Add videos, quizzes, PDFs, and much more.",
                icon_color: "#CB0C00",
                content: [
                    "Create Unlimited Tests, Quizzes",
                    "Current Affairs, E-library, Notes",
                    "Upload Unlimited Content"
                ],
                heading_bg_color: "#FFD5D5",
                heading_color: "#650A0A",
                img: images['fringe_3.png'].default
            },
            {
                heading: "Simplify your Payment & Roles",
                sub_heading: "Optimized for payment across the globe, packed with security & many features.",
                icon_color: "#EE8509",
                content: [
                    "Manage Admin Access & Roles",
                    "Integrated Payment Gateway",
                    "Promotional Discount Coupons"
                ],
                heading_bg_color: "#FFF8D5",
                heading_color: "#BB570F",
                img: images['fringe_4.png'].default
            },
            {
                heading: "Real-Time Data & Analytics",
                sub_heading: "Analyze your reports with complete transparency and take decisions on the go.",
                icon_color: "#CB0086",
                content: [
                    "Real-Time Conversion Tracking",
                    "Real-Time Sales Reporting",
                    "Referral Programs"
                ],
                heading_bg_color: "#EDD5FF",
                heading_color: "#4D0A65",
                img: images['fringe_5.png'].default
            },
            {
                heading: "Boost your Online Presence",
                sub_heading: "Launch a fully customizable Website & App under your own domain.",
                icon_color: "#00B3CB",
                content: [
                    "Custom Domain",
                    "Multiple Customization",
                    "SEO Friendly Website & App"
                ],
                heading_bg_color: "#D5F5FF",
                heading_color: "#065263",
                img: images['fringe_6.png'].default
            }
        ]
    }

    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <div className='row'>
                        <div className="col-12 desktop_fringe_benifits_heading"><span style={{ color: "#F0512C" }}>Gibbon’s</span> <span style={{ color: "#000000" }}>Fringe Benefits</span>
                            <div style={{ marginTop: '1%' }}>
                                <DesktopLine />
                            </div>
                        </div>
                    </div>
                    <div className='row'>
                        <div className='col-12' style={{ marginTop:'2%',marginBottom:'2%' }}>
                            <Carousel indicators={true} interval={3000} pause={false}>
                                {this.desktop_fringe_benifits_content.map((fringe_items, index) => {
                                    return (
                                        <Carousel.Item key={index}>
                                            <div className='row carousel-container'>
                                                <div className='col-6'>
                                                    <div className='row desktop_fringe_item_heading'>
                                                        <div className='col-12' style={{ backgroundColor: fringe_items.heading_bg_color, color: fringe_items.heading_color, borderRadius: '33px', paddingLeft: '6%', paddingTop: '.5%', paddingBottom: '.5%' }}>
                                                            {fringe_items.heading}
                                                        </div>
                                                    </div>
                                                    <div className='row desktop_fringe_sub_heading_items'>
                                                        <div className='col-12'>
                                                            {fringe_items.sub_heading}
                                                        </div>
                                                    </div>
                                                    {
                                                        fringe_items.content.map((content_txt, index2) =>
                                                            <div className='row' key={index2}>
                                                                <div className='col-12 desktop_fringe_benifits_points'>
                                                                    <span className='fringe_icon_desktop' style={{ color: fringe_items.icon_color }}><BsFillCaretRightFill /></span>
                                                                    <span className='desktop_fringe_benifits_text'>{content_txt}</span>
                                                                </div>
                                                            </div>
                                                        )
                                                    }
                                                </div>
                                                <div className='col-6'>
                                                    <div className='row'>
                                                        <div className='col-12 fringe_img_container'>
                                                            <img className='w-100' loading="lazy" src={fringe_items.img} alt="fringe_ben" />
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </Carousel.Item>
                                    )
                                }
                                )}
                            </Carousel>
                        </div>
                    </div>
                    <div className="desktop_get_started_v2_container">
                        <div className="desktop_get_started_v2_heading">Want to see how Gibbon can help you start your <br/> Educational Platform?</div>
                        <a href="#get_started" className="desktop_get_started_v2_button_conatiner">
                            <span className="desktop_get_started_v2_text">Get Started</span>
                            <span><BsFillArrowRightCircleFill className="desktop_get_started_v2_arrow_icon" /></span>
                        </a>
                    </div>
                </div>
            </div>
        )
    }
}

export default DesktopFringeBenifits