import './ScrollerTestimonial.css';
import { FaVideo } from "react-icons/fa";

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));
const ScrollerTestimonial = (props) => {
    const scroller_testimonial_flags = [
        {
            image: images[props.image_1].default,
            heading: props.heading_1,
            content: props.content_1,
            gradient_color: 'linear-gradient(#2B5AA9, #1F72FF)',
            video_icon: '#FD4116'
        },
        {
            image: images[props.image_2].default,
            heading: props.heading_2,
            content: props.content_2,
            gradient_color: 'linear-gradient(#F0512C , #FE4014)',
            video_icon: '#1F72FF'
        },
        {
            image: images[props.image_3].default,
            heading: props.heading_3,
            content: props.content_3,
            gradient_color: 'linear-gradient(#2B5AA9, #1F72FF)',
            video_icon: '#FD4116'
        },
        {
            image: images[props.image_4].default,
            heading: props.heading_4,
            content: props.content_4,
            gradient_color: 'linear-gradient(#F0512C , #FE4014)',
            video_icon: '#1F72FF'
        },
        {
            image: images[props.image_5].default,
            heading: props.heading_5,
            content: props.content_5,
            gradient_color: 'linear-gradient(#2B5AA9, #1F72FF)',
            video_icon: '#FD4116'
        }
    ]

    return (
        <div className="row">
            <div className="col-12">
                <p className="testimonial_heading" style={{ textAlign: "center" }}>
                    <span style={{ color: "#000000" }}>What Our</span>
                    <span style={{ color: "#F0512C" }}> Customers Say</span>
                </p>
                <div className="scroller_app" style={{ marginTop: "-1.5%" }}>
                    <ul className="hs full no-scrollbar">
                        {scroller_testimonial_flags.map((Scroller_testimonial) => {
                            return (
                                <li className="item" style={{ backgroundImage: Scroller_testimonial.gradient_color, marginRight: "10%", borderRadius: "12px" }} >
                                    <div className="testimonial_img_container">
                                        <img src={Scroller_testimonial.image} alt='client_logo' className="scroller_testimonial_img" />
                                    </div>
                                    <p className="testimonial_cards_heading">{Scroller_testimonial.heading}</p>
                                    {/* id="customers" is used here so that user can be directly directed to this section when #customers appended to the url. */}
                                    <p className="Scroller_testimonial_text"  id="customers">{Scroller_testimonial.content}</p>
                                    {/* display:"none" because video yet to be released */}
                                    <div className="video_icon_container" style={{ display: "none" }}>
                                        <span className="video_icon_text">Watch video <FaVideo style={{ color: Scroller_testimonial.video_icon, fontSize: '100%' }} /></span>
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

ScrollerTestimonial.defaultProps = {
    image_1: "client_logo1.png",
    heading_1: "Koshika Academy",
    content_1: "EduGorilla’s White Label Service is supreme in terms of content, technology, and of course support 24*7. They are helping our business to grow online along with providing technical assistance, quality content and marketing tips from proficient experts.",
    image_2: "client_logo2.png",
    heading_2: "Pariksha Adda",
    content_2: "We have been benefitted by using EduGorilla's White Label Service and getting our business promoted online.They have the best test series for extensive exam preparation that helps aspirants to develop their conceptual understanding.",
    image_3: "client_logo3.png",
    heading_3: "Shreshth IAS",
    content_3: "We have now been transformed into a digital platform from offline teaching via using EduGorilla’s White Label Service. Thanks to EduGorilla Community for helping us to earn a huge amount of revenue through digital education platform.They are the best service provider of White Label Solutions in India.",
    image_4: "client_logo4.png",
    heading_4: "Path Finder Defence Academy",
    content_4: "We are generating a handsome return by enrolling our business with EduGorilla’s White Label Service. They are providing quality content for better exam preparation and helping our coaching institute to grow at a tremendous rate via online platforms",
    image_5: "client_logo5.png",
    heading_5: "Sarvottam Coaching Didwana",
    content_5: "Along with providing quality content and technical support, EduGorilla through its White Label Service is also helping us to enrich the accessibility of our portal to millions of students to get themselves enrolled for getting quality education online.",
}

export default ScrollerTestimonial
