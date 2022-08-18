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
        { image: images['scroller_v2_2.png'].default, heading: " Conduct Online Test & Classes", content: "The smooth interface of Gibbon portal helps you to Conduct Live Classes and Online Test." },
        { image: images['scroller_v2_3.png'].default, heading: "Live Proctoring Examination", content: props.content_3, },
        { image: images['scroller_v2_4.png'].default, heading: "Record Live Classes for Students", content: "Record Live Classes for multiple viewings and give your students a watch later feature as well." },
        { image: images['scroller_v2_5.png'].default, heading: "Reach More Students Online", content: props.content_5 },
        { image: images[props.image_6].default, heading: props.heading_6, content: props.content_6 },
        { image: images['scroller_v2_7.png'].default, heading: "Create/Upload Own Content", content: "Gibbon enables you to create or upload your own tests, courses, E-book or PDF. " },
        { image: images['scroller_v2_8.png'].default, heading: "Complete Marketing Setup", content: "Optimize your landing page content & grow your online presence." },
        { image: images['scroller_v2_9.png'].default, heading: "Clear Doubts", content: "Clear all your doubts with our dedicated Engagement Team & Scale up your Business." },
    ]
    return (
        <div id="solution" className="row mobile_banner_2">
            <div className="col-12">
                <p className="heading1_v2"><span style={{ color: "#F0512C" }}>Gibbon’s</span> <span style={{ color: "#000000" }}>Plug {'&'} Play Solution</span></p>
                <div className="scroller_v2_app">
                    <ul className="hs_v2 full no-scrollbar_v2">
                        {SCROLLER_SOLUTION_FLAGS.map((scroller_solution,i) => {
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
    heading_6: "Go Live in 30 Minutes",
    content_6: "Be ready with your marketing collateral as it takes only 30 mins to go live with Gibbon.",
    content_1: "Get Ready-made content of 1400+ exams with robust technology & dedicated support.",
    content_3: "Conduct tests like scholarships, All India Tests and others; through our LIVE Proctoring Feature.",
    content_5: "Scale up your Online Educational Academy exponentially by reaching out to the mass audience even while you sleep!",
    image_6: "scroller_v2_6.png",
}

export default ScrollerSolutionV2