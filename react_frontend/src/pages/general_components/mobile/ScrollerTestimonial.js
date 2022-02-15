import React from 'react'
import './ScrollerTestimonial.css'
import { FaVideo } from "react-icons/fa";

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));
const ScrollerTestimonial = () => {
    const scroller_testimonial_flags = [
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

    return (
        <div id="customers">
            <p className="testimonial_heading" style={{ textAlign: "center" }}>
                <span style={{ color: "#000000" }}>What Our</span><span style={{ color: "#F0512C" }}> Customers Say</span>
            </p>
            <div className="scroller_app" style={{ marginTop: "-1.5%" }}>
                <ul className="hs full no-scrollbar">
                    {scroller_testimonial_flags.map((Scroller_testimonial) => {
                        return (
                            <li className="item" style={{ backgroundImage: Scroller_testimonial.gradient_color, marginRight: "10%", borderRadius: "12px" }} >
                                <div className="testimonial_img_container">
                                    <img src={Scroller_testimonial.image} alt='client_logo' className="scroller_testimonial_img" />
                                </div>
                                <p style={{ color: "#ffffff", fontSize: "4vw", textAlign: "center" }}>{Scroller_testimonial.heading}</p>
                                <p className="Scroller_testimonial_text">{Scroller_testimonial.content}</p>
                                <div className="video_icon_container" style={{ display: "none" }}>
                                    <span className="video_icon_text">Watch video <FaVideo style={{ color: Scroller_testimonial.video_icon, fontSize: '100%' }} /></span>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </div>
    )
}

export default ScrollerTestimonial
