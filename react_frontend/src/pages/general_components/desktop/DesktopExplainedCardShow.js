import { Component } from 'react'
import './DesktopExplainedCardShow.css'
import Card from 'react-bootstrap/Card'
import DesktopCoachingFormPopupButton from '../../coaching/desktop/DesktopCoachingFormPopupButton'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}
                                           
const path_name = window.location.pathname
const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));
const WHY_GIBBON_SOLUTION_CHANGING_TEXT_ARRAY = ['Academy', 'Coaching', 'School', 'Institute', 'Classroom']
const WHY_GIBBON_SOLUTION_COACHING_CHANGING_TEXT_ARRAY = ['Center', 'Institute', 'Business', 'Classes']

class DesktopExplainedCardShow extends Component {
    constructor(props) {
        super(props)
        this.state = {
            text_idx: 0,
            desktop_explained_card_show: [
                {
                    image_1: images['card_show1.png'].default,
                    image_2: images['card_show2.png'].default,
                    heading1_1: "Higher",
                    heading1_2: "Automated",
                    heading2_1: "Revenue",
                    heading2_2: " Tests & Report Cards",
                    content1: this.props.content_1,
                    content2: this.props.content_2,
                    heading1_1_color: "#F0512C",
                    heading1_2_color: "#F0512C",
                    heading2_1_color: "#000000",
                    heading2_2_color: "#000000",
                    background_color_1: '#ffffff',
                    background_color_2: '#F7F7F7',
                    text_align1: "left",
                    text_align2: "right"
                },
                {
                    image_1: images['card_show3.png'].default,
                    image_2: images[this.props.image_4].default,
                    heading1_1: "Your Own",
                    heading1_2: this.props.heading4_1,
                    heading2_1: this.props.heading3_2,
                    heading2_2: this.props.heading4_2,
                    content1: this.props.content_3,
                    content2: this.props.content_4,
                    heading1_1_color: "#000000",
                    heading1_2_color: "#000000",
                    heading2_1_color: "#F0512C",
                    heading2_2_color: "#F0512C",
                    background_color_1: '#ffffff',
                    background_color_2: '#F7F7F7',
                    text_align1: "left",
                    text_align2: "right"
                },
                {
                    image_1: images['card_show5.png'].default,
                    image_2: images['card_show6.png'].default,
                    heading1_1: "Powered by",
                    heading1_2: "R&D Team for",
                    heading2_1: "EduGorilla",
                    heading2_2: "Content Creation",
                    content1: "Your portal will be powered by EduGorilla, one of India’s most trusted Educational portals with 2 Crore+ students enrolled.",
                    content2: this.props.content_6,
                    heading1_1_color: "#000000",
                    heading1_2_color: "#000000",
                    heading2_1_color: "#F0512C",
                    heading2_2_color: "#F0512C",
                    background_color_1: '#ffffff',
                    background_color_2: '#F7F7F7',
                    text_align1: "left",
                    text_align2: "right"
                },
            ]
        }
    }

    componentDidMount() {
        this.timeout = setInterval(() => {
            let currentIdx = this.state.text_idx;
            this.setState({ text_idx: currentIdx + 1 });
        }, 3000);
    }

    componentDidUnmount() {
        clearInterval(this.timeout);

    }

    render() {
        return (
            <div className='row'>
                <div className='col-12'>
                 {/* id="why" is used here so that user can be directly directed to this section when #why appended to the url. */}
                    <div id="why" className="desktop_video_card_container">
                        <p className="desktop_gibbon_explained_heading1" style={{ color: "#020202", display: path_name === '/' ? 'block' : 'none' }}>Why Gibbon for your Online
                            <span style={{ color: "#F0512C" }}> {WHY_GIBBON_SOLUTION_CHANGING_TEXT_ARRAY[this.state.text_idx % WHY_GIBBON_SOLUTION_CHANGING_TEXT_ARRAY.length]}</span>
                            <span style={{ color: "#020202" }}>?</span>
                        </p>
                        <p className="desktop_gibbon_explained_heading1" style={{ color: "#020202", display: path_name === '/coaching' ? 'block' : 'none' }}>Why Gibbon for your Online
                            <span style={{ color: "#F0512C" }}> Coaching {WHY_GIBBON_SOLUTION_COACHING_CHANGING_TEXT_ARRAY[this.state.text_idx % WHY_GIBBON_SOLUTION_COACHING_CHANGING_TEXT_ARRAY.length]}</span>
                            <span style={{ color: "#020202" }}>?</span>
                        </p>
                        <p className="desktop_gibbon_explained_heading1" style={{ color: "#020202", display: path_name === '/school' ? 'block' : 'none' }}>Why Gibbon for your
                            <span style={{ color: "#F0512C" }} > School </span>
                            <span style={{ color: "#020202" }}>?</span>
                        </p>
                    </div>
                    {this.state.desktop_explained_card_show.map((card_show) => {
                        return (
                            <>
                                <div className="desktop_main_container row" style={{ backgroundColor: card_show.background_color_1 }}>
                                    <div className="col-6  desktop_card_heading_container">
                                        <p className="desktop_card_heading1" style={{ textAlign: card_show.text_align1 }} >
                                            <span style={{ color: card_show.heading1_1_color }}>{card_show.heading1_1} </span>
                                            <span style={{ color: card_show.heading2_1_color }}>{card_show.heading2_1}</span>
                                        </p>
                                        <p className="desktop_card_heading2" style={{ textAlign: card_show.text_align1 }}>{card_show.content1}</p>
                                        <div style={{ display: path_name === '/' ? 'block' : 'none', width: "21%" }}>
                                            <a href="#getStarted" style={{ textDecoration: "none" }} className="desktop_cards_get_started_container">
                                                <div className="desktop_cards_get_started_text">Get Started</div>
                                            </a>
                                        </div>
                                        <div style={{ display: path_name === '/' ? 'none' : 'block', width: "21%" }} >
                                            <DesktopCoachingFormPopupButton />
                                        </div>
                                    </div>
                                    <div className="col-6 mt-5 mb-5">
                                        <div className="desktop_cards_image_container" style={{ marginLeft: "12em" }}>
                                            <Card.Img src={card_show.image_1} alt='why_gibbon' />
                                        </div>
                                    </div>
                                </div>
                                <div className="desktop_main_container row" style={{ backgroundColor: card_show.background_color_2 }}>
                                    <div className="col-6 mt-5 mb-5">
                                        <div className="desktop_cards_image_container" style={{ marginRight: "12em" }}>
                                            <Card.Img src={card_show.image_2} alt='why_gibbon' />
                                        </div>
                                    </div>
                                    <div className="col-6 desktop_card_heading_container">
                                        <p className="desktop_card_heading1" style={{ textAlign: card_show.text_align2 }} >
                                            <span style={{ color: card_show.heading1_2_color }}>{card_show.heading1_2} </span>
                                            <span style={{ color: card_show.heading2_2_color }}>{card_show.heading2_2}</span>
                                        </p>
                                        <p className="desktop_card_heading2" style={{ textAlign: card_show.text_align2 }}>{card_show.content2}</p>
                                        <div style={{ display: path_name === '/' ? 'block' : 'none', width: "21%", marginLeft: "78%" }}>
                                            <a href="#getStarted" style={{ textDecoration: "none" }} className="desktop_cards_get_started_container">
                                                <div className="desktop_cards_get_started_text">Get Started</div>
                                            </a>
                                        </div>
                                        <div style={{ display: path_name === '/' ? 'none' : 'block' }}>
                                            <div style={{ float: "right", marginTop: "1.3em", width: "21%" }}>
                                                <DesktopCoachingFormPopupButton />
                                            </div>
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
    image_4: "card_show4.png"
}


export default DesktopExplainedCardShow

