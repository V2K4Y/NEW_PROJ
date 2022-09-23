import './ScrollerSolution.css'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));
const ScrollerSolution = (props) => {
    const SCROLLER_SOLUTION_FLAGS = [
        { image: images['scroller1.png'].default, heading: "Tech + Content + Support 24x7", content: props.content_1 },
        { image: images['scroller2.png'].default, heading: "Conduct Online Tests & LIVE Classes", content: "Gibbon’s user-friendly interface makes it simple for you to conduct Online Tests, LIVE Classes & much more." },
        { image: images['scroller3.png'].default, heading: "LIVE Proctoring Examination ", content: props.content_3, },
        { image: images['scroller4.png'].default, heading: "Record LIVE Classes", content: "Give your students a ‘watch - later’ feature & record LIVE Classes for multiple viewings." },
        { image: images[props.image_5].default, heading: props.heading_5, content: props.content_5 },
        { image: images['scroller7.png'].default, heading: "Create / Upload Own Content", content:"Gibbon enables you to create or upload your own Tests, Courses, E-library." },
        { image: images['scroller8.png'].default, heading: "Complete Marketing Setup", content: "Optimize your landing page content, brand image & grow your online presence." },
        { image: images[props.image_6].default, heading: props.heading_6, content: props.content_6 },
        { image: images['scroller9.png'].default, heading: "Clear All Your Doubts", content: "Clear up any confusions with our dedicated engagement team & grow your business." },
    ]
    return (
        <div id="solution" className="row">
            <div className="col-12">
            <p className="heading1"><span style={{ color: "#F0512C" }}>Gibbon’s</span> <span style={{ color: "#000000" }}>Plug {'&'} Play Solution</span></p>
                <div className="scroller_app">
                    <ul className="hs full no-scrollbar">
                        {SCROLLER_SOLUTION_FLAGS.map((scroller_solution) => {
                            return (
                                <li className="item">
                                    <div className='image_container'>
                                        <img src={scroller_solution.image} alt='scroller' className="scroller_img" />
                                    </div>
                                    <div className="scroller_gradient">.</div>
                                    <p className="scroller_heading">{scroller_solution.heading}</p>
                                    <p className="scroller_text">{scroller_solution.content}</p>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            </div>
        </div>
    )
}

ScrollerSolution.defaultProps = {
    heading_6: "Go LIVE in Just 30 Minutes!",
    content_6: "Be ready with your marketing collateral as going LIVE with Gibbon only takes 30 minutes.",
    content_1: "Get Ready-made content for 1400+ exams with robust technology & dedicated support.",
    content_3: "Conduct tests like Scholarships, All-India Tests, and others using our LIVE Proctoring feature.",
    content_5: "Upload your content in advance or Go LIVE and sell it at your own marked price.",
    image_6: "scroller6_1.png",
    image_5: "scroller5.png",
    image_5_1: "scroller_blue5.png",
    heading_5: "Create & Sell Video Courses"
}

export default ScrollerSolution
