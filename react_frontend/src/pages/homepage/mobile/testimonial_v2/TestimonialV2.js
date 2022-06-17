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
            text_1: "3 Lakh+ / Month",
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
                    <span style={{ color: "#000000" }}>Here's What</span>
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
                                        <img src={scroller_testimonial_v2.image} alt='client_logo' loading="lazy" className="scroller_testimonial_v2_img" />
                                    </div>
                                    <div className="scroller_testimonial_v2_text">{scroller_testimonial_v2.content}</div>
                                    <div className="testimonial_v2_cards_heading">{scroller_testimonial_v2.heading}</div>
                                    <div className="scroller_testimonial_v2_text" id="get_started">{scroller_testimonial_v2.subheading}</div>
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
    heading_1: "Koshika Academy",
    subheading_1: "CEO Founder",
    content_1: "EduGorilla’s White Label Service is supreme in terms of content, technology, and of course support 24*7. They are helping our business to grow online along with providing technical assistance, quality content and marketing tips from proficient experts.",
    image_2: "testimonials_v2_2.jpg",
    heading_2: "Pariksha Adda",
    subheading_2: "CEO Founder",
    content_2: "We have been benefitted by using EduGorilla's White Label Service and getting our business promoted online.They have the best test series for extensive exam preparation that helps aspirants to develop their conceptual understanding.",
    image_3: "testimonials_v2_3.jpg",
    heading_3: "Shreshth IAS",
    subheading_3: "CEO Founder",
    content_3: "We have now been transformed into a digital platform from offline teaching via using EduGorilla’s White Label Service. Thanks to EduGorilla Community for helping us to earn a huge amount of revenue through digital education platform.They are the best service provider of White Label Solutions in India.",
    image_4: "testimonials_v2_4.jpg",
    heading_4: "Path Finder Defence Academy",
    subheading_4: "CEO Founder",
    content_4: "We are generating a handsome return by enrolling our business with EduGorilla’s White Label Service. They are providing quality content for better exam preparation and helping our coaching institute to grow at a tremendous rate via online platforms",
    image_5: "testimonials_v2_5.jpg",
    heading_5: "Sarvottam Coaching Didwana",
    subheading_5: "CEO Founder",
    content_5: "Along with providing quality content and technical support, EduGorilla through its White Label Service is also helping us to enrich the accessibility of our portal to millions of students to get themselves enrolled for getting quality education online",
}

export default TestimonialV2
