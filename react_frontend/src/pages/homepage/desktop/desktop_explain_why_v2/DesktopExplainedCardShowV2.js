import './DesktopExplainedCardShowV2.css'
import Card from 'react-bootstrap/Card'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../homepage/mobile/why_gibbon_v2/assets', false, /\.(png|jpe?g|svg)$/));

const DesktopExplainedCardShow = (props) => {
    const desktop_explained_card_show = [
        {
            image_1: images['card_show_v2_1.jpg'].default,
            image_2: images['card_show_v2_2.jpg'].default,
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
            image_1: images['card_show_v2_3.jpg'].default,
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
            image_1: images['card_show_v2_5.jpg'].default,
            image_2: images['card_show_v2_6.jpg'].default,
            heading1_1: "Powered by",
            heading1_2: "R&D Team for",
            heading2_1: "EduGorilla",
            heading2_2: "Content Creation",
            content1: "Your portal will be powered by EduGorilla, one of India’s most trusted Educational portals with 2 Crore+ students enrolled.",
            content2: props.content_6,
            heading1_1_color: "#000000",
            heading1_2_color: "#000000",
            heading2_1_color: "#F0512C",
            heading2_2_color: "#F0512C",
            text_align1: "left",
            text_align2: "right"
        },
    ]

    return (
        <div className='row'>
            <div className='col-12 desktop_why_gibbon_v2_banner'>
                <div className="desktop_video_card_container_v2">
                    <p className="desktop_gibbon_explained_heading_v2" style={{ color: "#020202" }}>Why be Online-Ready with
                        <span style={{ color: "#F0512C" }}> Gibbon</span>
                        <span style={{ color: "#020202" }}>?</span>
                    </p>
                </div>
                {desktop_explained_card_show.map((card_show) => {
                    return (
                        <>
                          {/* id="why" is used here so that user can be directly directed to this section when #why appended to the url. */}
                            <div className="desktop_main_container_v2 row" id="why">
                                <div className="col-6  desktop_card_heading_container_v2">
                                    <p className="desktop_card_heading1_v2" style={{ textAlign: card_show.text_align1 }} >
                                        <span style={{ color: card_show.heading1_1_color }}>{card_show.heading1_1} </span>
                                        <span style={{ color: card_show.heading2_1_color }}>{card_show.heading2_1}</span>
                                    </p>
                                    <p className="desktop_card_heading2_v2" style={{ textAlign: card_show.text_align1 }}>{card_show.content1}</p>
                                    <div style={{ width: "25%" }}>
                                        <a href="#get_started" style={{ textDecoration: "none" }} className="desktop_cards_get_started_container_v2">
                                            <div className="desktop_cards_get_started_text_v2">Get Started</div>
                                        </a>
                                    </div>
                                </div>
                                <div className="col-6 mt-5 mb-5">
                                    <div className="desktop_cards_image_container_v2" style={{ marginLeft: "12em" }}>
                                        <Card.Img src={card_show.image_1} loading="lazy" alt='why_gibbon' />
                                    </div>
                                </div>
                            </div>
                            <div className="desktop_main_container_v2 row">
                                <div className="col-6 mt-5 mb-5">
                                    <div className="desktop_cards_image_container_v2" style={{ marginRight: "12em" }}>
                                        <Card.Img src={card_show.image_2} loading="lazy" alt='why_gibbon' />
                                    </div>
                                </div>
                                <div className="col-6 desktop_card_heading_container_v2">
                                    <p className="desktop_card_heading1" style={{ textAlign: card_show.text_align2 }} >
                                        <span style={{ color: card_show.heading1_2_color }}>{card_show.heading1_2} </span>
                                        <span style={{ color: card_show.heading2_2_color }}>{card_show.heading2_2}</span>
                                    </p>
                                    <p className="desktop_card_heading2_v2" style={{ textAlign: card_show.text_align2 }}>{card_show.content2}</p>
                                    <div style={{ marginLeft: "74%", width: "25%" }}>
                                        <a href="#get_started" style={{ textDecoration: "none" }} className="desktop_cards_get_started_container_v2">
                                            <div className="desktop_cards_get_started_text_v2">Get Started</div>
                                        </a>
                                    </div>
                                </div>
                            </div>
                        </>
                    );
                })}
            </div>
        </div>
    )
}


DesktopExplainedCardShow.defaultProps = {
    content_1: "Earn upto ₹3 Lakh+ per month from your Academy using Digital Classrooms & Online Tests",
    heading3_2: "Online Academy",
    heading4_1: "India’s Largest",
    heading4_2: "Question Bank",
    content_2: "Each question from our 30 Lakh+ question bank is accompanied by detailed answer & automated report cards for swift assessment of student performance.",
    content_3: "Become EduGorilla’s partner & get a completely customizable website & app for your academy.",
    content_4: "We cover all the exams! From Sarkari to Entrance Exams. You can easily find good quality content for the exams that you target on our portal.",
    content_6: "Our content team has created a question bank of 30 Lakh+ questions that you can use to create tests for any exam.",
    image_4: "card_show_v2_4.jpg"
}


export default DesktopExplainedCardShow

