import React from 'react'
import './DesktopSolutionCards.css'
import { Card } from 'react-bootstrap';
import $ from 'jquery'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}
const images = importAll(require.context('../assets', false, /\.(png|jpe?g|svg)$/));
const DesktopSolutionCards = () => {
    const DESKTOP_SOLUTION_CARDS_FLAGS = [
        {
            image: images['scroller1.png'].default,
            image_hover: images['scroller_blue1.png'].default,
            is_hovered: false,
            is_not_hovered: true,
            heading: "Tech + Content + Support, Available 24x7",
            content: "Get Ready-made content of 1500+ exams with robust technology &  dedicated support.",
        },
        {
            image: images['scroller2.png'].default,
            image_hover: images['scroller_blue2.png'].default,
            is_hovered: false,
            is_not_hovered: true,
            heading: " Conduct Online Test & Classes",
            content: "The smooth interface of Gibbon portal helps you to Conduct live classes and Online Test easily.",
        },
        {
            image: images['scroller3.png'].default,
            image_hover: images['scroller_blue3.png'].default,
            is_hovered: false,
            is_not_hovered: true,
            heading: "Live Proctoring Examination",
            content: "Conduct tests like scholarships, All india Tests and others; through our  LIVE Proctoring Feature Which ensures transparency",
        },
        {
            image: images['scroller4.png'].default,
            image_hover: images['scroller_blue4.png'].default,
            is_hovered: false,
            is_not_hovered: true,
            heading: "Record Live Classes for Students",
            content: "Record Live Classes for multiple viewings and give your students a watch later feature as well."
        },
        {
            image: images['scroller5.png'].default,
            image_hover: images['scroller_blue5.png'].default,
            is_hovered: false,
            is_not_hovered: true,
            heading: "Reach More Students Online",
            content: "Scale up your Online Education Academy exponentially by reaching out to the mass audience even while you sleep!"
        },
        {
            image: images['scroller6.png'].default,
            image_hover: images['scroller_blue6.png'].default,
            is_hovered: false,
            is_not_hovered: true,
            heading: "Go Live in 30 Minutes",
            content: "Be ready with your marketing collateral as it takes only 30 mins to go live with Gibbon.",
        },
        {
            image: images['scroller7.png'].default,
            image_hover: images['scroller_blue7.png'].default,
            is_hovered: false,
            is_not_hovered: true,
            heading: "Create/Upload Own Content",
            content: "Gibbon enables you to create or upload  your own tests or courses. ",
        },
        {
            image: images['scroller8.png'].default,
            image_hover: images['scroller_blue8.png'].default,
            is_hovered: false,
            is_not_hovered: true,
            heading: "Complete Marketing Setup",
            content: "Optimize your landing page content & grow your online presence."
        },
        {
            image: images['scroller9.png'].default,
            image_hover: images['scroller_blue9.png'].default,
            is_hovered: false,
            is_not_hovered: true,
            heading: "Clear Doubts",
            content: "Clear all your doubts with our dedicated Engagement Team & Scale up your Business.",
        },
    ]
    function hoverImageChangeFunction(card_index, is_hovered) { 
        if (is_hovered) {
            $(`#solution_card_img_${card_index}`).attr("src", DESKTOP_SOLUTION_CARDS_FLAGS[card_index].image_hover)
        } else {
            $(`#solution_card_img_${card_index}`).attr("src", DESKTOP_SOLUTION_CARDS_FLAGS[card_index].image)
        }
    }
    return (
        <div className='desktop_main_container'>
            <p id="arrow_trigger" className="desktop_solution_cards_heading">Gibbon’s Plug {'&'} Play Solution</p>
            <div className="desktop_scroller row" >
                {DESKTOP_SOLUTION_CARDS_FLAGS.map((desktop_solution_cards, index) => {
                    return (
                        <>
                            <Card className="col-sm-4" style={{ border: "none" }}>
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
                        </>
                    );
                })}
            </div>
        </div>
    )
}
export default DesktopSolutionCards
