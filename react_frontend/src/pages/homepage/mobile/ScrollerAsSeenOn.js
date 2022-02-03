import React from 'react'
import './ScrollerAsSeenOn.css'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}
const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));
const ScrollerAsSeenOn = () => {
    const FLAGS = [
        { image: images['featured_in1.png'].default },
        { image: images['featured_in2.png'].default },
        { image: images['featured_in3.png'].default },
        { image: images['featured_in4.png'].default },
        { image: images['featured_in5.png'].default }
    ]
    return (
        <div>
            <div style={{ backgroundColor: "#F7F7F7" }}>
                <p className="as_seen_heading">As Seen on</p>
                <div className="scroller_app" style={{ backgroundColor: "#F7F7F7" }}>
                    <ul className="hs full no-scrollbar" style={{ gridAutoColumns: "calc(60% - var(--gutter) * 7)", gridTemplateRows: "minmax(0px, 1fr)" }} >
                        {FLAGS.map((as_seen_on) => {
                            return (
                                <li className="item" style={{ backgroundColor: "#F7F7F7" }}>
                                    <img src={as_seen_on.image} alt='as_seen_on' />
                                </li>
                            );
                        })}
                    </ul>
                </div>
            </div>
        </div>
    )
}
export default ScrollerAsSeenOn
