import GibbonLine from './GibbonLine';
import './ScrollerSolutionV2.css'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));
const ScrollerSolutionV2 = (props) => {
    const SCROLLER_SOLUTION_FLAGS = [
        { image: images['scroller_v2_1.png'].default, heading: "Tech + Content + Support 24x7", content: props.content_1 },
        { image: images['scroller_v2_2.png'].default, heading: "Conduct Online Tests & Classes", content: "Gibbon’s user-friendly interface makes it simple for you to conduct Online Tests, LIVE Classes & much more." },
        { image: images['scroller_v2_3.png'].default, heading: "LIVE Proctoring Examination ", content: props.content_3, },
        { image: images['scroller_v2_4.png'].default, heading: "Record LIVE Classes", content: "Give your students a ‘watch - later’ feature & record LIVE Classes for multiple viewings." },
        { image: images['scroller_v2_5.png'].default, heading: "Create & Sell Video Courses", content: props.content_5 },
        { image: images['scroller_v2_6.png'].default, heading: "Create / Upload Own Content", content: "Gibbon enables you to create or upload your own Tests, Courses, E-library. " },
        { image: images['scroller_v2_7.png'].default, heading: "Complete Marketing Setup", content: "Optimize your landing page content, brand image & grow your online presence." },
        { image: images[props.image_6].default, heading: props.heading_6, content: props.content_6 },
        { image: images['scroller_v2_9.png'].default, heading: <>{"Clear All"}<br />{"Your Doubts"}<br /></>, content: "Clear up any confusions with our dedicated engagement team & grow your business." },
    ]
    return (
        <div id="solution" className="row mobile_banner_2">
            <div className="col-12">
                <div className='row  pos-relative'>
                    {/* We add circle div for adding the background color effect to this component*/}
                    <div className='col-12 circle'></div>
                </div>
                <div className='row'>
                    <div className="col-12 heading1_v2">
                        <div style={{ color: "#F0512C" }}>Gibbon’s <span style={{ color: "#000000", marginBottom: '20px' }}>Plug {'&'} Play Solution</span>
                            <div style={{ marginTop: '2%' }}>
                                <GibbonLine />
                            </div>
                        </div>
                    </div>
                </div>
                <div className="row scroller_v2_app">
                    <ul className="col-12 gx-0 hs_v2 full no-scrollbar_v2">
                        {SCROLLER_SOLUTION_FLAGS.map((scroller_solution, i) => {
                            return (
                                <li className="item_v2" key={i}>
                                    <div className='image_container_v2'>
                                        <img src={scroller_solution.image} alt='scroller' loading="lazy" className="scroller_img_v2 " />
                                    </div>
                                    <p className="scroller_v2_heading">{scroller_solution.heading}</p>
                                    <p className="scroller_v2_text">{scroller_solution.content}</p>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            </div>
        </div>
    )
}

ScrollerSolutionV2.defaultProps = {
    heading_6: "Go LIVE in Just 30 Minutes!",
    content_6: "Be ready with your marketing collateral as going LIVE with Gibbon only takes 30 minutes.",
    content_1: "Get Ready-made content from Kindergarten to higher education & beyond with robust technology & dedicated support.",
    content_3: "Conduct tests like Scholarships, All-India Tests, and others; through our LIVE Proctoring feature which ensures transparency.",
    content_5: "Upload your content in advance or Go LIVE and sell it at your own marked price.",
    image_6: "scroller_v2_8.png",
}

export default ScrollerSolutionV2