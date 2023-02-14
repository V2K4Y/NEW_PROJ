import DesktopLine from '../DesktopLine';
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
            heading: <>{"Tech + Content +"}<br />{"Support 24x7"}</>,
            content: "Get Ready-made content from Kindergarten to higher education & beyond with robust technology & dedicated support.",
        },
        {
            image: images['scroller_v2_2.png'].default,
            heading: <>{"Conduct Online"}<br />{"Tests & Classes"}</>,
            content:<>{"Gibbon’s user-friendly interface makes it "}<br />{"simple for you to conduct Online Tests, LIVE Classes & much more."}</>,
        },
        {
            image: images['scroller_v2_3.png'].default,
            heading: "LIVE Proctoring Examination ",
            content: "Conduct tests like Scholarships, All-India Tests, and others through our LIVE Proctoring feature which ensures transparency.",
        },
        {
            image: images['scroller_v2_4.png'].default,
            heading: <>{"Record LIVE"}<br />{"Classes"}</>,
            content: "Give your students a ‘watch - later’ feature & record LIVE Classes for multiple viewings."
        },
        {
            image: images['scroller_v2_5.png'].default,
            heading: <>{"Create & Sell"}<br />{"Video Course"}</>,
            content: "Upload your content in advance or Go LIVE and sell it at your own marked price."
        },
        {
            image: images["scroller_v2_6.png"].default,
            heading: <>{"Create / Upload"}<br />{"Own Content"}</>,
            content: "Gibbon enables you to create or upload your own Tests, Courses, E-library.",
        },
        {
            image: images['scroller_v2_7.png'].default,
            heading: <>{"Complete "}<br />{"Marketing Setup"}</>,
            content: "Optimize your landing page content, brand image & grow your online presence.",
        },
        {
            image: images['scroller_v2_8.png'].default,
            heading: <>{"Go LIVE in Just 30"}<br />{" Minutes!"}</>,
            content: "Be ready with your marketing collateral as going LIVE with Gibbon only takes 30 minutes."
        },
        {
            image: images['scroller_v2_9.png'].default,
            heading: <>{"Clear All Your"}<br />{"Doubts"}<br /></>,
            content: "Clear up any confusions with our dedicated engagement team & grow your business.",
        },
    ]

    return (
        <div id="desktop_solution" className='row desktop_solutions_container'>
            <div className="col-12">
                <div className="desktop_solution_cards_heading_v2">Gibbon’s <br /> <span style={{ color: "#020202" }}>Plug {'&'} Play Solution</span>
                    <div style={{ marginTop: "1.5%", marginBottom: '4%' }}>
                        <DesktopLine />
                    </div>
                </div>
                <div className="row" style={{ marginLeft: '6%' }}>
                    {desktop_solution_cards_content_v2.map((desktop_solution_cards, index) => {
                        return (
                            <div className="col-4 desktop_solution_card_container_v2" key={index}>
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
