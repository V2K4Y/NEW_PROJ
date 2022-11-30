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
const DesktopTestimonial = (props) => {
    let desktop_testimonial_content = [
        {
            image: images[props.image_1].default,
            heading: props.heading_1,
            sub_heading: props.sub_heading_1,
            content: props.content_1,
            gradient_color: 'linear-gradient(#2B5AA9, #1F72FF)',
            video_icon: '#FD4116'
        },
        {
            image: images[props.image_2].default,
            heading: props.heading_2,
            sub_heading: props.sub_heading_2,
            content: props.content_2,
            gradient_color: 'linear-gradient(#F0512C , #FE4014)',
            video_icon: '#1F72FF'
        },
        {
            image: images[props.image_3].default,
            heading: props.heading_3,
            sub_heading: props.sub_heading_3,
            content: props.content_3,
            gradient_color: 'linear-gradient(#2B5AA9, #1F72FF)',
            video_icon: '#FD4116'
        },
        {
            image: images[props.image_4].default,
            heading: props.heading_4,
            sub_heading: props.sub_heading_4,
            content: props.content_4,
            gradient_color: 'linear-gradient(#F0512C , #FE4014)',
            video_icon: '#1F72FF'
        },
        {
            image: images[props.image_5].default,
            heading: props.heading_5,
            sub_heading: props.sub_heading_5,
            content: props.content_5,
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
        // id="customers" is used here so that user can be directly directed to this section when #customers appended to the url.
        <div id="customers" className="row desktop_main_container">
            <div className="col-12">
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
                        {desktop_testimonial_content.map((desktop_testimonial) => {
                            return (
                                <li className="item" style={{ backgroundImage: desktop_testimonial.gradient_color, marginRight: "5%", borderRadius: "12px" }} >
                                    <div className="desktop_testimonial_img_container">
                                        <img src={desktop_testimonial.image} alt='client_logo' className="desktop_testimonial_img" />
                                    </div>
                                    <p className="desktop_testimonial_client_heading">{desktop_testimonial.heading}</p>
                                    <p className="desktop_testimonial_client_sub_heading">{desktop_testimonial.sub_heading}</p>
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
        </div>
    )
}

DesktopTestimonial.defaultProps = {
    image_1: "testimonials_v2_1.jpg",
    heading_1: "Mr. Puneet Goyal",
    content_1: "We’ve now transitioned from offline to digital teaching by using Gibbon a White Label solution from EduGorilla. Gibbon offers multiple features like seamless live classes & video recording which helped us scale up our education system.",
    image_2: "testimonials_v2_2.jpg",
    heading_2: "Mr. Davinder Singh",
    content_2: "I've transformed my offline teaching fully into digital mode using Gibbon’s Plug & Plug Solution. For me, it’s an amazing platform that caters all needs from top notch content to technical support. It has increased my earnings tremendously. ",
    image_3: "testimonials_v2_3.jpg",
    heading_3: "Mr. Sandeep Bansal",
    content_3: "Gibbon’s Plug & Play solution is best in the market in terms of content, technology, and of course 24/7 support. EduGorilla is helping our business to grow online at a faster rate via their state of art features like AI & ML.",
    image_4: "testimonials_v2_4.jpg",
    heading_4: "Mr. Lokesh Babu Modem",
    content_4: "Gibbon’s PLUG & PLAY solution with its multiple features like white label books, live classes,and live proctoring exams helps our business be promoted well in the online space. Our business’ profit increased by 4X.",
    image_5: "testimonials_v2_5.jpg",
    heading_5: "Er. Ankit Mishra",
    content_5: "Gibbon is fantastic which has all qualities essential for Online Educational Platforms covering more than 4 million high grade questions of  all government examinations. Regular current affairs updates, interactive live class feature and elibrary is a plus point of this.",
}

export default DesktopTestimonial


