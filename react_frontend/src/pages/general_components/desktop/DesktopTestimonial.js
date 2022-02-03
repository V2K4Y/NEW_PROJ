import React from 'react'
import './DesktopTestimonial.css'
import { FaVideo } from "react-icons/fa";
import { BsFillArrowLeftCircleFill } from "react-icons/bs";
import { BsFillArrowRightCircleFill } from "react-icons/bs";
import $ from 'jquery';

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));
const DesktopTestimonial = () => {
    const DESKTOP_TESTIMONIAL_CONTENT = [
        {
            image: images['client_logo1.png'].default,
            heading: "Koshika Academy",
            content: "EduGorilla’s White Label Service is supreme in terms of content, technology, and of course support 24*7. They are helping our business to grow online along with providing technical assistance, quality content and marketing tips from proficient experts.",
            gradient_color: 'linear-gradient(#2B5AA9, #1F72FF)',
            video_icon: '#FD4116'
        },
        {
            image: images['client_logo2.png'].default,
            heading: "Pariksha Adda",
            content: "We have been benefitted by using EduGorilla's White Label Service and getting our business promoted online.They have the best test series for extensive exam preparation that helps aspirants to develop their conceptual understanding.",
            gradient_color: 'linear-gradient(#F0512C , #FE4014)',
            video_icon: '#1F72FF'
        },
        {
            image: images['client_logo3.png'].default,
            heading: "Shreshth IAS",
            content: "We have now been transformed into a digital platform from offline teaching via using EduGorilla’s White Label Service. Thanks to EduGorilla Community for helping us to earn a huge amount of revenue through digital education platform.They are the best service provider of White Label Solutions in India.",
            gradient_color: 'linear-gradient(#2B5AA9, #1F72FF)',
            video_icon: '#FD4116'
        },
        {
            image: images['client_logo4.png'].default,
            heading: "Path Finder Defence Academy",
            content: "We are generating a handsome return by enrolling our business with EduGorilla’s White Label Service. They are providing quality content for better exam preparation and helping our coaching institute to grow at a tremendous rate via online platforms",
            gradient_color: 'linear-gradient(#F0512C , #FE4014)',
            video_icon: '#1F72FF'
        },
        {
            image: images['client_logo5.png'].default,
            heading: "Sarvottam Coaching Didwana",
            content: "Along with providing quality content and technical support, EduGorilla through its White Label Service is also helping us to enrich the accessibility of our portal to millions of students to get themselves enrolled for getting quality education online",
            gradient_color: 'linear-gradient(#2B5AA9, #1F72FF)',
            video_icon: '#FD4116'
        }
    ]

    function preSlideAction() {
        let step = 200;
        $(".desktop_testimonial_scroller").animate({
            scrollLeft: "-=" + step + "px"
        });
    }

    function nextSlideAction() {
        let step = 200;
        $(".desktop_testimonial_scroller").animate({
            scrollLeft: "+=" + step + "px"
        });
    }

    function changeLeftArrowColor() {
        $('#left_arrow').css('color', '#F54B24');
    }

    return (
        <div className="desktop_main_container">
            <div style={{ display: "flex", marginTop: "3em" }}>
                <p className="desktop_testimonial_heading" >
                    <span style={{ color: "#000000" }}>What Our</span><span style={{ color: "#F0512C" }}> Customers Say</span>
                </p>
                <div style={{ float: "right", marginLeft: "53%" }}>
                    <button onClick={preSlideAction} className="testimonial_slider-arrow" >
                        <BsFillArrowLeftCircleFill style={{ color: "#C4C4C4" }} id="left_arrow" />
                    </button>
                    <button onClick={nextSlideAction} className="testimonial_slider-arrow" >
                        <BsFillArrowRightCircleFill style={{ color: "#F54B24" }} onClick={changeLeftArrowColor} />
                    </button>
                </div>
            </div>
            <div className="desktop_testimonial_scroller">
                <ul className="desktop_scrollbar full no-scrollbar">
                    {DESKTOP_TESTIMONIAL_CONTENT.map((desktop_testimonial) => {
                        return (
                            <li className="item" style={{ backgroundImage: desktop_testimonial.gradient_color, marginRight: "5%", borderRadius: "12px" }} >
                                <div className=" desktop_testimonial_img_container">
                                    <img src={desktop_testimonial.image} id='scrollButton' alt='client_logo' className="desktop_testimonial_img" />
                                </div>
                                <p className="desktop_testimonial_client_heading">{desktop_testimonial.heading}</p>
                                <p className="desktop_testimonial_text">{desktop_testimonial.content}</p>
                                <div className="desktop_testimonial_video_icon_container" style={{ display: "none" }}>
                                    <span className="desktop_testimonial_video_icon_text">Watch video <FaVideo style={{ color: desktop_testimonial.video_icon, fontSize: '100%' }} /></span>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </div>
    )
}

export default DesktopTestimonial


