import './DesktopSolutionCards.css'
import { Card } from 'react-bootstrap';
import $ from 'jquery'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));
const DesktopSolutionCards = (props) => {
    const desktop_solution_cards_content = [
        {
            image: images['scroller1.png'].default,
            image_hover: images['scroller_blue1.png'].default,
            is_hovered: false,
            heading: "Tech + Content + Support 24x7",
            content: props.content_1,
        },
        {
            image: images['scroller2.png'].default,
            image_hover: images['scroller_blue2.png'].default,
            is_hovered: false,
            heading: " Conduct Online Tests & Classes",
            content: "Gibbon’s user-friendly interface makes it simple for you to conduct Online Tests, LIVE Classes & much more.",
        },
        {
            image: images['scroller3.png'].default,
            image_hover: images['scroller_blue3.png'].default,
            is_hovered: false,
            heading: "LIVE Proctoring Examination ",
            content: props.content_3,
        },
        {
            image: images['scroller4.png'].default,
            image_hover: images['scroller_blue4.png'].default,
            is_hovered: false,
            heading: "Record LIVE Classes",
            content: "Give your students a ‘watch - later’ feature & record LIVE Classes for multiple viewings."
        },
        {
            image: images[props.image_5].default,
            image_hover: images[props.image_5_1].default,
            is_hovered: false,
            heading: props.heading_5,
            content: props.content_5,
        },
        {
            image: images['scroller7.png'].default,
            image_hover: images['scroller_blue7.png'].default,
            is_hovered: false,
            heading: "Create / Upload Own Content",
            content: "Gibbon enables you to create or upload your own Tests, Courses, E-library. ",
        },
        {
            image: images['scroller8.png'].default,
            image_hover: images['scroller_blue8.png'].default,
            is_hovered: false,
            heading: "Complete Marketing Setup",
            content: "Optimize your landing page content, brand image & grow your online presence."
        },
        {
            image: images[props.image_6].default,
            image_hover: images[props.image_6_1].default,
            is_hovered: false,
            heading: props.heading_6,
            content: props.content_6,
        },
        {
            image: images['scroller9.png'].default,
            image_hover: images['scroller_blue9.png'].default,
            is_hovered: false,
            heading: "Clear All Your Doubts",
            content: "Clear up any confusions with our dedicated engagement team & grow your business.",
        },
    ]

    function hoverImageChangeFunction(card_index, is_hovered) {
        if (is_hovered) {
            $(`#solution_card_img_${card_index}`).attr("src", desktop_solution_cards_content[card_index].image_hover)
        } else {
            $(`#solution_card_img_${card_index}`).attr("src", desktop_solution_cards_content[card_index].image)
        }
    }

    return (
        <div id="solution" className='row desktop_main_container'>
            <div className="col-12">
                <p className="desktop_solution_cards_heading">Gibbon’s <span style={{ color: "#020202" }}>Plug {'&'} Play Solution</span></p>
                <div className="row">
                    {desktop_solution_cards_content.map((desktop_solution_cards, index) => {
                        return (
                            <Card className="col-4" style={{ border: "none" }}>
                                <div className="desktop_solution_image_container" onMouseOver={() => { hoverImageChangeFunction(index, true) }} onMouseOut={() => { hoverImageChangeFunction(index, false) }}>
                                    <Card.Img id={`solution_card_img_${index}`} className="desktop_solution_card_img" src={desktop_solution_cards.is_hovered ? desktop_solution_cards.image_hover : desktop_solution_cards.image} />
                                </div>
                                <div className="desktop_solution_gradient">.</div>
                                <Card.Body>
                                    <Card.Title className="desktop_solution_card_heading">{desktop_solution_cards.heading}</Card.Title>
                                    <Card.Text className="desktop_solution_card_content">
                                        {desktop_solution_cards.content}
                                    </Card.Text>
                                </Card.Body>
                            </Card>
                        );
                    })}
                </div>
            </div>
        </div>
    )
}

DesktopSolutionCards.defaultProps = {
    heading_6: "Go LIVE in Just 30 Minutes!",
    content_6: "Be ready with your marketing collateral as going LIVE with Gibbon only takes 30 minutes.",
    content_1: "Get Ready-made content for 1400+ exams with robust technology &  dedicated support.",
    content_3: "Conduct tests like Scholarships, All-India Tests, and others using our LIVE Proctoring feature.",
    content_5: "Upload your content in advance or Go LIVE and sell it at your own marked price.",
    image_6: "scroller6_1.png",
    image_6_1: "scroller_blue6_1.png",
    image_5: "scroller5.png",
    image_5_1: "scroller_blue5.png",
    heading_5: "Create & Sell Video Courses"
}

export default DesktopSolutionCards
