import React, { Component } from 'react'
import './DesktopGibbonExplainedCardShow.css'
import Card from 'react-bootstrap/Card'
import VideoImg from '../assets/video_img.png'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}
const images = importAll(require.context('../assets', false, /\.(png|jpe?g|svg)$/));
const WHY_GIBBON_SOLUTION_CHANGING_TEXT_ARRAY = [
    ['Academy'],
    ['Coaching'],
    ['School'],
    ['Institute'],
    ['Classroom']
]
const DESKTOP_GIBBON_EXPLAINED_CARD_SHOW_FLAGS = [
    {
        image_1: images['card_show1.png'].default,
        image_2: images['card_show2.png'].default,
        heading1_1: "Higher",
        heading1_2: "Automated",
        heading2_1: "Revenue",
        heading2_2: " Tests & Report Cards",
        content1: "Earn upto ₹3 Lakh+ per month from your Academy using Digital Classrooms & Online Tests",
        content2: "Each question from our 30 Lakh+ question bank is accompanied by detailed answer & automated report cards for swift assessment of student performance.",
        heading1_1_color: "#B4241F",
        heading1_2_color: "#B4241F",
        heading2_1_color: "#000000",
        heading2_2_color: "#000000",
        background_color_1: '#ffffff',
        background_color_2: '#F7F7F7',
        text_align1: "left",
        text_align2: "right"
    },
    {
        image_1: images['card_show3.png'].default,
        image_2: images['card_show4.png'].default,
        heading1_1: "Your Own",
        heading1_2: "India’s Largest",
        heading2_1: "Online Academy",
        heading2_2: "Question Bank",
        content1: "Become EduGorilla’s partner & get a completely customizable website & app for your academy.",
        content2: "We cover all the exams! From Sarkari to Entrance Exams. You can easily find good quality content for the exams that you target on our portal.",
        heading1_1_color: "#000000",
        heading1_2_color: "#000000",
        heading2_1_color: "#B4241F",
        heading2_2_color: "#B4241F",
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
        content2: "Our content team has created a question bank of 30 Lakh+ questions that you can use to create tests for any exam.",
        heading1_1_color: "#000000",
        heading1_2_color: "#000000",
        heading2_1_color: "#B4241F",
        heading2_2_color: "#B4241F",
        background_color_1: '#ffffff',
        background_color_2: '#F7F7F7',
        text_align1: "left",
        text_align2: "right"
    },
]
class DesktopGibbonExplainedCardShow extends Component {
    constructor(props) {
        super(props)
        this.state = {
            text_idx: 0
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
            <div>
                <div className="expert_button_container row">
                    <div className="col-sm-6" style={{ alignItem: "left" }}>
                        <a href="https://api.whatsapp.com/send/?phone=+91-7307069083" style={{ textDecoration: "none" }}>
                            <div className="desktop_talk_to_expert_container">
                                <div className="desktop_talk_to_expert_text">Talk To Expert</div>
                            </div>
                        </a>
                    </div>
                    <div className="col-sm-5" >
                        <a href="#getStarted"><p className="desktop_get_started_text">Get Started</p></a>
                    </div>
                </div>
                <Card className="desktop_video_card_container">
                    <p className="desktop_video_heading1" style={{ display: "none" }}>Gibbon Explained in a Few Minutes</p>
                    <Card.Img src={VideoImg} alt='video' className="desktop_video_main" />
                    <Card.Body>
                        <p className="desktop_video_heading1" >Why Gibbon’s Solution for your Digital
                            <span> {WHY_GIBBON_SOLUTION_CHANGING_TEXT_ARRAY[this.state.text_idx % WHY_GIBBON_SOLUTION_CHANGING_TEXT_ARRAY.length]}</span>?
                        </p>
                    </Card.Body>
                </Card>
                {DESKTOP_GIBBON_EXPLAINED_CARD_SHOW_FLAGS.map((card_show) => {
                    return (
                        <div style={{ marginTop: "5%" }}>
                            <div className="desktop_main_container row" style={{ backgroundColor: card_show.background_color_1 }}>
                                <div className="desktop_card_heading_container col-sm-6" style={{ paddingTop: "5em", paddingBottom: "5em" }}>
                                    <p className="desktop_card_heading1" style={{ textAlign: card_show.text_align1 }} ><span style={{ color: card_show.heading1_1_color }}>{card_show.heading1_1} </span>
                                        <span style={{ color: card_show.heading2_1_color }}>{card_show.heading2_1}</span></p>
                                    <p className="desktop_card_heading2" style={{ textAlign: card_show.text_align1 }}>{card_show.content1}</p>
                                    <div style={{ display: "flex" }}>
                                        <div >
                                            <a href="https://api.whatsapp.com/send/?phone=+91-7307069083" style={{ textDecoration: "none" }}>
                                                <div className="desktop_cards_talk_to_expert_container">
                                                    <div className="desktop_cards_talk_to_expert_text">Talk To Expert</div>
                                                </div>
                                            </a>
                                        </div>
                                        <div style={{ float: "right", marginTop: "1.3em" }}>
                                            <a href="#getStarted"><p className="desktop_card_get_started_text">Get Started</p></a>
                                        </div>
                                    </div>
                                </div>
                                <div className="col-sm-6">
                                    <div className="desktop_cards_image_container" style={{ marginLeft: "12em" ,marginTop:"-3em"}}>
                                        <Card.Img src={card_show.image_1} alt='video' />
                                    </div>
                                </div>
                            </div>
                            <div className="desktop_main_container row" style={{ backgroundColor: card_show.background_color_2 }}>
                                <div className="col-sm-6" >
                                    <div className="desktop_cards_image_container" style={{ marginRight: "12em", marginTop: "3em" }}>
                                        <Card.Img src={card_show.image_2} alt='video' />
                                    </div>
                                </div>
                                <div className="desktop_card_heading_container col-sm-6" style={{ paddingTop: "8em", paddingBottom: "4em" }} >
                                    <p className="desktop_card_heading1" style={{ textAlign: card_show.text_align2 }} >
                                        <span style={{ color: card_show.heading1_2_color }}>{card_show.heading1_2} </span>
                                        <span style={{ color: card_show.heading2_2_color }}>{card_show.heading2_2}</span>
                                    </p>
                                    <p className="desktop_card_heading2" style={{ textAlign: card_show.text_align2 }}>{card_show.content2}</p>
                                    <div style={{ display: "flex", marginLeft: "53%" }}>
                                        <div >
                                            <a href="https://api.whatsapp.com/send/?phone=+91-7307069083" style={{ textDecoration: "none" }}>
                                                <div className="desktop_cards_talk_to_expert_container">
                                                    <div className="desktop_cards_talk_to_expert_text">Talk To Expert</div>
                                                </div>
                                            </a>
                                        </div>
                                        <div style={{ float: "right", marginTop: "1.3em" }}>
                                            <a href="#getStarted"><p className="desktop_card_get_started_text">Get Started</p></a>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        )
    }
}
export default DesktopGibbonExplainedCardShow
