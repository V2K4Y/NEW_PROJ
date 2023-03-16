import Card from 'react-bootstrap/Card'
import GibbonLine from '../GibbonLine';
import './ExplainedCardShowV2.css'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('./assets', false, /\.(png|jpe?g|svg)$/));
const ExplainedCardShowV2 = (props) => {
    const CARD_SHOW_CONTENT = [
        {
            card_show_image: images['card_show_v2_1.png'].default,
            card_show_heading1: "Higher",
            card_show_heading2: "Revenue",
            card_show_content: props.content_1,
            card_show_heading1_color: "#000000",
            card_show_heading2_color: "#F0512C",
            background_color: '#ffffff'
        },
        {
            card_show_image: images['card_show_v2_2.png'].default,
            card_show_heading1: "Automated",
            card_show_heading2: " Tests & Reports",
            card_show_content: props.content_2,
            card_show_heading1_color: "#000000",
            card_show_heading2_color: "#F0512C",
            background_color: '#F7F7F7'
        },
        {
            card_show_image: images['card_show_v2_3.png'].default,
            card_show_heading1: "Your Own",
            card_show_heading2: props.heading3_2,
            card_show_content: props.content_3,
            card_show_heading1_color: "#F0512C",
            card_show_heading2_color: "#000000",
            background_color: '#ffffff'
        },
        {
            card_show_image: images[props.image_4].default,
            card_show_heading1: props.heading4_1,
            card_show_heading2: props.heading4_2,
            card_show_content: props.content_4,
            card_show_heading1_color: "#F0512C",
            card_show_heading2_color: "#000000",
            background_color: '#F7F7F7'
        },
        {
            card_show_image: images['card_show_v2_5.png'].default,
            card_show_heading1: "R&D Team for",
            card_show_heading2: "Content Creation",
            card_show_content: props.content_6,
            card_show_heading1_color: "#F0512C",
            card_show_heading2_color: "#000000",
            background_color: '#ffffff'
        },
        {
            card_show_image: images['card_show_v2_6.png'].default,
            card_show_heading1: "Optimized for",
            card_show_heading2: "Video Classes",
            card_show_content: "Get Safe & Secure Video Hosting and Streaming. Create and Host Unlimited Video Courses and LIVE Classes.",
            card_show_heading1_color: "#F0512C",
            card_show_heading2_color: "#000000",
            background_color: '#F7F7F7'
        },
        {
            card_show_image: images['card_show_v2_7.png'].default,
            card_show_heading1: "LMS for",
            card_show_heading2: "Strategic Planning",
            card_show_content: "Deeper visibility into the academic processes to observe & control the overall education delivery.",
            card_show_heading1_color: "#F0512C",
            card_show_heading2_color: "#000000",
            background_color: '#ffffff'
        }
    ]

    return (
        // id="why" is used here so that user can be directly directed to this section when #why appended to the url.
        //id = "why" is explicitly demanded by DM team for SEO purposes.
        <div className="row" style={{ paddingTop: '12%', paddingBottom: '4%' }}>
            <div className="col-12">
                <div className="row">
                    <div className="col-12 explained_cardsv2_heading">Learn What <span style={{ color: "#F0512C" }}>Gibbon</span><br></br>Can Do for You
                        <GibbonLine />
                    </div>
                </div>
                <div className='row'>
                    {/* ".gx-*" classes can be used to control the horizontal gutter widths.The .container or .container-fluid parent may need to be adjusted if larger gutters are used too to avoid unwanted overflow.*/}
                    <div className='col-12 gx-0'>
                        {CARD_SHOW_CONTENT.map((card_show, index) => {
                            return (
                                <Card className="card_container_v2" style={{ background: card_show.background_color }} key={index}>
                                    <p className="card_heading1_v2" >
                                        <span style={{ color: card_show.card_show_heading2_color }}>{card_show.card_show_heading1} </span>
                                        <span style={{ color: card_show.card_show_heading1_color }}>{card_show.card_show_heading2}</span></p>
                                    <p className="card_sub_heading2_v2">{card_show.card_show_content}</p>
                                    <Card.Img src={card_show.card_show_image} loading="lazy" alt='card_show' className="card_img_v2" id="why" />
                                </Card>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    )
}

ExplainedCardShowV2.defaultProps = {
    content_1: "Increase your Revenue by 25X from your Educational Platform using Digital Classrooms & Online Tests and much more.",
    heading3_2: "Online Brand",
    heading4_1: "India’s Largest",
    heading4_2: "Question Bank",
    content_2: "The AI & ML system helps you to create tests on the go & automatic report cards for a quick evaluation of student performance.",
    content_3: "Get a customizable App (Android & iOS) & Website for your brand with Gibbon by EduGorilla, one of India’s most trusted education brands.",
    content_4: "You can easily access high-quality content for the exams prepared by IIT/IIM faculty with an overall experience of 150+ years.",
    content_6: "Our R&D team excels in steadfast research, to create Content for Curriculum as well as for additional Upskilling Courses",
    image_4: "card_show_v2_4.png"
}

export default ExplainedCardShowV2