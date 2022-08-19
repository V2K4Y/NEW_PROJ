import './DesktopSolutionV2.css'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../../assets', false, /\.(png|jpe?g|svg)$/));
const DesktopSolutionV2 = () => {
    const desktop_solution_cards_content_v2 = [
        {
            image: images['scroller_v2_1.png'].default,
            heading: "Tech + Content + Support, 24x7",
            content: "Get Ready-made content of 1400+ exams with robust technology & dedicated support.",
        },
        {
            image: images['scroller_v2_2.png'].default,
            heading: <>{"Conduct Online"}<br />{"Tests & Classes"}</>,
            content: "The smooth interface of the Gibbon portal helps you to conduct Live Classes and Online Tests easily.",
        },
        {
            image: images['scroller_v2_3.png'].default,
            heading: "Live Proctoring Examination",
            content: "Conduct tests like scholarships, All-India Tests, and others; through our LIVE Proctoring Feature which ensures transparency",
        },
        {
            image: images['scroller_v2_4.png'].default,
            heading: <>{"Record Live"}<br />{"Classes"}</>,
            content: "Record Live Classes for multiple viewings and give your students a watch later feature as well."
        },
        {
            image: images['scroller_v2_5.png'].default,
            heading: <>{"Create & Sell"}<br />{"Video Course"}</>,
            content: "Upload your content in advance or Go Live and sell it at your own marked price."
        },
        {
            image: images["scroller_v2_6.png"].default,
            heading:  <>{"Create/Upload"}<br />{"Own Content"}</>,
            content: "Gibbon enables you to create or upload your own tests, courses, E-book or PDF.",
        },
        {
            image: images['scroller_v2_7.png'].default,
            heading: "Complete Marketing Setup",
            content: "Optimize your landing page content & grow your online presence.",
        },
        {
            image: images['scroller_v2_8.png'].default,
            heading:  <>{"Go Live in 30"}<br />{"Minutes"}</>,
            content: "Be ready with your marketing collateral as it takes only 30 mins to go live with Gibbon."
        },
        {
            image: images['scroller_v2_9.png'].default,
            heading:  <>{"Clear"}<br />{"Doubts"}</>,
            content: "Clear all your doubts with our dedicated Engagement Team & scale up your Business",
        },
    ]

    return (
        <div id="solution" className='row desktop_main_container'>
            <div className="col-12">
                <div className="desktop_solution_cards_heading_v2">Gibbon’s <br /> <span style={{ color: "#020202" }}>Plug {'&'} Play Solution</span> <div className="desktop_solution_card_v2_underline">.</div></div>
                <div className="row desktop_soloution_banner_v2">
                    {desktop_solution_cards_content_v2.map((desktop_solution_cards, index) => {
                        return (
                            <div className="col-4 desktop_solution_card_container_v2">
                                <div className='desktop_solution_image_container_v2'>
                                    <img className="desktop_solution_card_img_v2" id={`solution_card_img_${index}`} src={desktop_solution_cards.image} alt='scroller' />
                                </div>
                                <p className="desktop_solution_card_heading_v2">{desktop_solution_cards.heading}</p>
                                <p className="desktop_solution_card_content_v2">{desktop_solution_cards.content}</p>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    )
}

export default DesktopSolutionV2
