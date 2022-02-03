import React from 'react'
import './ScrollerSolution.css'

function importAll(r) {
  let images = {};
  r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
  return images
}
const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));
const ScrollerSolution = () => {
  const SCROLLER_SOLUTION_FLAGS = [
    { image: images['scroller1.png'].default, heading: "Tech + Content + Support, Available 24x7", content: "Get Ready-made content of 1500+ exams with robust technology &  dedicated support." },
    { image: images['scroller2.png'].default, heading: " Conduct Online Test & Classes", content: "The smooth interface of Gibbon portal helps you to Conduct live classes and Online Test easily." },
    { image: images['scroller3.png'].default, heading: "Live Proctoring Examination", content: "Conduct tests like scholarships, All india Tests and others; through our  LIVE Proctoring Feature Which ensures transparency" },
    { image: images['scroller4.png'].default, heading: "Record Live Classes for Students", content: "Record Live Classes for multiple viewings and give your students a watch later feature as well." },
    { image: images['scroller5.png'].default, heading: "Reach More Students Online", content: "Scale up your Online Education Academy exponentially by reaching out to the mass audience even while you sleep!" },
    { image: images['scroller6.png'].default, heading: "Go Live in 30 Minutes", content: "Be ready with your marketing collateral as it takes only 30 mins to go live with Gibbon." },
    { image: images['scroller7.png'].default, heading: "Create/Upload Own Content", content: "Gibbon enables you to create or upload  your own tests or courses. " },
    { image: images['scroller8.png'].default, heading: "Complete Marketing Setup", content: "Optimize your landing page content & grow your online presence." },
    { image: images['scroller9.png'].default, heading: "Clear Doubts", content: "Clear all your doubts with our dedicated Engagement Team & Scale up your Business." },
  ]
  return (
    <div>
      <div className="scroller_top_heading_container">
        <p className="heading2">Start Your<br /> <span className="heading2_red">Online Educational Academy <br /></span>in just
          <span className="heading2_red" className="text_underline"> 30 Minutes</span>
        </p>
        <div className="container_arrow">
          <div className="arrow"></div>
        </div>
        <p className="heading1" style={{marginBottom: "-5%" }}>Gibbon’s Plug {'&'} Play Solution</p>
      </div>
      <div className="scroller_app">
        <ul className="hs full no-scrollbar">
          {SCROLLER_SOLUTION_FLAGS.map((scroller_solution) => {
            return (
              <li className="item">
                <div className='image_container'>
                  <img src={scroller_solution.image} alt='scroller' className="scroller_img" />
                </div>
                <div className="scroller_gradient">.</div>
                <p className="scroller_heading" style={{  }}>{scroller_solution.heading}</p>
                <p className="scroller_text">{scroller_solution.content}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  )
}
export default ScrollerSolution
