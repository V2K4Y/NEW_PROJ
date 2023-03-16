import './DesktopExplainedCardShowV2.css'
import Card from 'react-bootstrap/Card'
import DesktopLine from '../DesktopLine'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../homepage/mobile/why_gibbon_v2/assets', false, /\.(png|jpe?g|svg)$/));

const DesktopExplainedCardShow = (props) => {
    const desktop_explained_card_show = [
        {
            image_1: images['card_show_v2_1.png'].default,
            image_2: images['card_show_v2_2.png'].default,
            heading1_1: "Higher",
            heading1_2: "Automated",
            heading2_1: "Revenue",
            heading2_2: " Tests & Reports",
            content1: props.content_1,
            content2: props.content_2,
            heading1_1_color: "#F0512C",
            heading1_2_color: "#F0512C",
            heading2_1_color: "#000000",
            heading2_2_color: "#000000",
            text_align1: "left",
            text_align2: "right"
        },
        {
            image_1: images['card_show_v2_3.png'].default,
            image_2: images[props.image_4].default,
            heading1_1: "Your Own",
            heading1_2: props.heading4_1,
            heading2_1: props.heading3_2,
            heading2_2: props.heading4_2,
            content1: props.content_3,
            content2: props.content_4,
            heading1_1_color: "#000000",
            heading1_2_color: "#000000",
            heading2_1_color: "#F0512C",
            heading2_2_color: "#F0512C",
            text_align1: "left",
            text_align2: "right"
        },
        {
            image_1: images['card_show_v2_5.png'].default,
            image_2: images['card_show_v2_6.png'].default,
            heading1_2: "Optimized for",
            heading1_1: "R&D Team for",
            heading2_2: "Video Classes",
            heading2_1: "Content Creation",
            content2: "Get Safe & Secure Video Hosting and Streaming. Create and Host Unlimited Video Courses and LIVE Classes.",
            content1: props.content_6,
            heading2_1_color: "#000000",
            heading2_2_color: "#000000",
            heading1_1_color: "#F0512C",
            heading1_2_color: "#F0512C",
            text_align1: "left",
            text_align2: "right"
        },
        {
            image_1: images['card_show_v2_7.png'].default,
            heading1_1: "LMS for",
            heading2_1: "Strategic Planning",
            content1: "Deeper visibility into the academic processes to observe & control the overall education delivery.",
            text_align1: "left",
            heading1_1_color: "#000000",
        }
    ]

    return (
        <div className='row'>
            <div className='col-12 desktop_why_gibbon_v2_banner'>
                <div className="desktop_video_card_container_v2">
                    <div className="desktop_gibbon_explained_heading_v2" style={{ color: "#020202" }}>Learn What <span style={{ color: "#F0512C" }}>Gibbon Can Do for You</span>
                        <div style={{ paddingTop: '1%' }}>
                            <DesktopLine />
                        </div>

                    </div>
                </div>
                {desktop_explained_card_show.map((card_show, index) => {
                    return (
                        <div key={index}>
                            {/* id="why" is used here so that user can be directly directed to this section when #why appended to the url. */}
                            <div className="desktop_main_container_v2 row" id="why">
                                <div className="col-6  desktop_card_heading_container_v2">
                                    <p className="desktop_card_heading1_v2" style={{ textAlign: card_show.text_align1 }} >
                                        <span style={{ color: card_show.heading1_1_color }}>{card_show.heading1_1} </span>
                                        <span style={{ color: card_show.heading2_1_color }}>{card_show.heading2_1}</span>
                                    </p>
                                    <p className="desktop_card_heading2_v2_left" style={{ textAlign: card_show.text_align1 }}>{card_show.content1}</p>
                                    <div style={{ width: "40%" }}>
                                        <a href="#get_started" style={{ textDecoration: "none" }} className="desktop_cards_get_started_container_v2">
                                            <div className="desktop_cards_get_started_text_v2">Get Started</div>
                                        </a>
                                    </div>
                                </div>
                                <div className="col-6 mt-5 mb-5">
                                    <div className="desktop_cards_image_container_v2">
                                        <Card.Img className="w-100 desktop_card_img_v2" src={card_show.image_1} loading="lazy" alt='why_gibbon' />
                                    </div>
                                </div>
                            </div>
                            {
                                index !== 3 ?
                                    <div className="desktop_main_container_v2 row">
                                        <div className="col-6 mt-5 mb-5">
                                            <div className="desktop_cards_image_container_v2">
                                                <Card.Img className="w-100 desktop_card_img_v2" src={card_show.image_2} loading="lazy" alt='why_gibbon' />
                                            </div>
                                        </div>
                                        <div className="col-6 desktop_card_heading_container_v2">
                                            <p className="desktop_card_heading1" style={{ textAlign: card_show.text_align2 }} >
                                                <span style={{ color: card_show.heading1_2_color }}>{card_show.heading1_2} </span>
                                                <span style={{ color: card_show.heading2_2_color }}>{card_show.heading2_2}</span>
                                            </p>
                                            <p className="desktop_card_heading2_v2_right" style={{ textAlign: card_show.text_align2 }}>{card_show.content2}</p>
                                            <div style={{ marginLeft: "60%", width: "40%" }}>
                                                <a href="#get_started" style={{ textDecoration: "none" }} className="desktop_cards_get_started_container_v2">
                                                    <div className="desktop_cards_get_started_text_v2">Get Started</div>
                                                </a>
                                            </div>
                                        </div>
                                    </div>
                                    : null
                            }
                        </div>
                    );
                })}
            </div>
        </div>
    )
}

DesktopExplainedCardShow.defaultProps = {
    content_1: "Increase your Revenue by 25X from your Educational Platform using Digital Classrooms & Online Tests and much more.",
    heading3_2: "Online Brand",
    heading4_1: "India’s Largest",
    heading4_2: "Question Bank",
    content_2: "The AI & ML system helps you to create tests on the go & automatic report cards for a quick evaluation of student performance.",
    content_3: "Get a customizable App (Android & iOS) & Website for your brand with Gibbon by EduGorilla, one of India’s most trusted education brands.",
    content_4: "You can easily access high-quality content for the exams prepared by IIT/IIM faculty with an overall experience of 150+ years.",
    content_6: "Our R&D team excels in steadfast research, to create Content for Curriculum as well as for additional Upskilling Courses.",
    image_4: "card_show_v2_4.png"
}

export default DesktopExplainedCardShow