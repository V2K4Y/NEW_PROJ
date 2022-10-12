import './TestimonialV2.css';
import Card from 'react-bootstrap/Card';

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('./assets', false, /\.(png|jpe?g|svg)$/));
const TestimonialV2 = (props) => {
    const SCROLLER_TESTIMONIAL_V2 = [
        {
            image: images[props.image_1].default,
            heading: props.heading_1,
            content: props.content_1,
            subheading: props.subheading_1,
        },
        {
            image: images[props.image_2].default,
            heading: props.heading_2,
            content: props.content_2,
            subheading: props.subheading_2,
        },
        {
            image: images[props.image_3].default,
            heading: props.heading_3,
            content: props.content_3,
            subheading: props.subheading_3,
        },
        {
            image: images[props.image_4].default,
            heading: props.heading_4,
            content: props.content_4,
            subheading: props.subheading_4,
        },
        {
            image: images[props.image_5].default,
            heading: props.heading_5,
            content: props.content_5,
            subheading: props.subheading_5,
        }
    ]
    const TESTIMONIAL_V2_DESCRIPTION = [
        {
            img: images['tst_v2_desc_1.png'].default,
            text_1: "3 Lakhs+ / Month",
            text_2: "Earning",
        },
        {
            img: images['tst_v2_desc_2.png'].default,
            text_1: "20K+ Students",
            text_2: "Monthly Enrollment",
        },
        {
            img: images['tst_v2_desc_3.png'].default,
            text_1: "24X7",
            text_2: "Support Available",
        },
        {
            img: images['tst_v2_desc_4.png'].default,
            text_1: "30+ Minutes",
            text_2: "To be Online-Ready",
        }
    ]

    return (
        // id="customers" is used here so that user can be directly directed to this section when #customers appended to the url.
        //id ="customers" explicitly demanded by DM team for SEO purposes.
        <div id="customers" className="row">
            <div className="col-12">
                <p className="testimonial_v2_heading">
                    <span style={{ color: "#000000" }}>What</span>
                    <span style={{ color: "#F0512C" }}>  Our Customers Say</span>
                </p>
                <div className="row">
                    {TESTIMONIAL_V2_DESCRIPTION.map((testimonial_v2_desc,i) => {
                        return (
                            <div className="col-6" key={i} >
                                <Card className="tst_v2_card">
                                    <div className="tst_v2_card_img_container"><img className="tst_v2_card_img" loading="lazy" alt="testimonial_v2" src={testimonial_v2_desc.img}></img></div>
                                    <div className="tst_v2_card_content_text_1">{testimonial_v2_desc.text_1}</div>
                                    <div className="tst_v2_card_content_text_2">{testimonial_v2_desc.text_2}</div>
                                </Card>
                            </div>
                        );
                    })}
                </div>
                    <ul className="testimonial_v2_hs full">
                        {SCROLLER_TESTIMONIAL_V2.map((scroller_testimonial_v2,i) => {
                            return (
                                <li className="scroller_testimonial_v2_item" key={i}>
                                    <div className="testimonial_v2_img_container">
                                        <img src={scroller_testimonial_v2.image} alt='client_logo' className="scroller_testimonial_v2_img" />
                                    </div>
                                    <div className="scroller_testimonial_v2_text">{scroller_testimonial_v2.content}</div>
                                    <div className="testimonial_v2_cards_heading">{scroller_testimonial_v2.heading}</div>
                                    <div className="scroller_testimonial_v2_text">{scroller_testimonial_v2.subheading}</div>
                                </li>
                            );
                        })}
                    </ul>
            </div>
        </div>
    )
}

TestimonialV2.defaultProps = {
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

export default TestimonialV2
