import './DesktopTestimonialV2.css'
import $ from 'jquery';
import RightArrow from './assets/right_arrow_testimonial_v2.png'
import LeftArrow from './assets/left_arrow_testimonial_v2.png'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../mobile/testimonial_v2/assets', false, /\.(png|jpe?g|svg)$/));
const DesktopTestimonialV2 = (props) => {

    let desktop_testimonial_content_1 = [
        {
            image: images['tst_v2_desc_1.png'].default,
            heading: "3 Lakhs+ / Month",
            content: "Earning",
        },
        {
            image: images['tst_v2_desc_2.png'].default,
            heading: "20K+ Students",
            content: "Monthly Enrollment",
        },
        {
            image: images['tst_v2_desc_3.png'].default,
            heading: "24X7",
            content: "Support Available",
        },
        {
            image: images['tst_v2_desc_4.png'].default,
            heading: "30 Minutes",
            content: "To be Online-Ready",
        }
    ]

    let desktop_testimonial_content_2 = [
        {
            image: images[props.image_1].default,
            heading: props.heading_1,
            sub_heading: props.sub_heading_1,
            content: props.content_1,
        },
        {
            image: images[props.image_2].default,
            heading: props.heading_2,
            sub_heading: props.sub_heading_2,
            content: props.content_2,
        },
        {
            image: images[props.image_3].default,
            heading: props.heading_3,
            sub_heading: props.sub_heading_3,
            content: props.content_3,
        },
        {
            image: images[props.image_4].default,
            heading: props.heading_4,
            sub_heading: props.sub_heading_4,
            content: props.content_4,
        },
        {
            image: images[props.image_5].default,
            heading: props.heading_5,
            sub_heading: props.sub_heading_5,
            content: props.content_5,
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

    return (
        // id="customers" is used here so that user can be directly directed to this section when #customers appended to the url.
        <div id="customers" className="row desktop_main_container">
            <div className="col-12">
                <div className="desktop_testimonial_heading_v2" >
                    <span style={{ color: "#000000" }}>What Our</span><span style={{ color: "#F0512C" }}> Customers Say</span>
                </div>
                <div className='row testimonial_v2_top_row text-center'>
                    {desktop_testimonial_content_1.map((desktop_testimonial_top, index) => {
                        return (
                            <div className="col-3" key={index}>
                                <div className="testimonial_top_v2_images_container">
                                    <img src={desktop_testimonial_top.image} loading="lazy" alt='description' />
                                </div>
                                <div className="desktop_testimonial_top_text_V2_1">{desktop_testimonial_top.heading}</div>
                                <div className="desktop_testimonial_top_text_V2_2">{desktop_testimonial_top.content}</div>
                            </div>
                        );
                    })}
                </div>
                <div className="row">
                    <div className="col-2">
                        <button onClick={preSlideAction} className="testimonial_left_slider_arrow_v2">
                            <img src={LeftArrow} loading="lazy" alt='left_arrow' />
                        </button>
                    </div>
                    <div className="col-8">
                        <div className="desktop_testimonial_scroller">
                            <ul className="desktop_scrollbar_v2 full no-scrollbar">
                                {desktop_testimonial_content_2.map((desktop_testimonial, index) => {
                                    return (
                                        <li className="item" key={index}>
                                            <div className="desktop_testimonial_img_container_v2">
                                                <img src={desktop_testimonial.image} alt='client_logo' className="desktop_testimonial_img_v2" />
                                            </div>
                                            <div className="desktop_testimonial_text_v2">{desktop_testimonial.content}</div>
                                            <div className="desktop_testimonial_client_heading_v2">{desktop_testimonial.heading}</div>
                                            <div className="desktop_testimonial_client_designation_v2">{desktop_testimonial.sub_heading}</div>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    </div>
                    <div className="col-2">
                        <button onClick={nextSlideAction} className="testimonial_right_slider_arrow_v2" style={{ float: "right" }} >
                            <img src={RightArrow} loading="lazy" alt='right_arrow' />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    )
}

DesktopTestimonialV2.defaultProps = {
    image_1: "testimonials_v2_1.jpg",
    heading_1: "Mr. Puneet Goyal",
    sub_heading_1: "Managing Director, iPrep",
    content_1: "We’ve now transitioned from offline to digital teaching by using Gibbon a White Label solution from EduGorilla. Gibbon offers multiple features like seamless live classes & video recording which helped us scale up our education system.",
    image_2: "testimonials_v2_2.jpg",
    heading_2: "Mr. Davinder Singh",
    sub_heading_2: "Director, Eduinfy Academy",
    content_2: "I've transformed my offline teaching fully into digital mode using Gibbon’s Plug & Plug Solution. For me, it’s an amazing platform that caters all needs from top notch content to technical support. It has increased my earnings tremendously. ",
    image_3: "testimonials_v2_3.jpg",
    heading_3: "Mr. Sandeep Bansal",
    sub_heading_3: "President",
    content_3: "Gibbon’s Plug & Play solution is best in the market in terms of content, technology, and of course 24/7 support. EduGorilla is helping our business to grow online at a faster rate via their state of art features like AI & ML.",
    image_4: "testimonials_v2_4.jpg",
    heading_4: "Mr. Lokesh Babu Modem",
    sub_heading_4: "CEO, E Vikasam",
    content_4: "Gibbon’s PLUG & PLAY solution with its multiple features like white label books, live classes,and live proctoring exams helps our business be promoted well in the online space. Our business’ profit increased by 4X.",
    image_5: "testimonials_v2_5.jpg",
    heading_5: "Er. Ankit Mishra",
    sub_heading_5: "Founder, UPSC KUROOKSHETRA",
    content_5: "Gibbon is fantastic which has all qualities essential for Online Educational Platforms covering more than 4 million high grade questions of  all government examinations. Regular current affairs updates, interactive live class feature and elibrary is a plus point of this.",
}

export default DesktopTestimonialV2


