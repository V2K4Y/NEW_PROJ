import React from 'react'
import './DesktopAsSeenOn.css'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}
const images = importAll(require.context('../assets', false, /\.(png|jpe?g|svg)$/));
const DesktopAsSeenOn = () => {
    const AS_SEEN_ON_IMAGES = [
        { image: images['as_seen_on1.png'].default },
        { image: images['as_seen_on2.png'].default },
        { image: images['as_seen_on3.png'].default },
        { image: images['as_seen_on4.png'].default },
        { image: images['as_seen_on5.png'].default }
    ]
    return (
        <div>
            <div className="desktop_main_container as_seen_on_container row" style={{ backgroundColor: '#F7F7F7' }}>
                <p className="desktop_as_seen_heading"style={{ }}>As Seen on</p>
                <div className="col-sm-1"></div>
                {AS_SEEN_ON_IMAGES.map((as_seen_on) => {
                    return (
                        <div className="col-sm-2">
                            <img src={as_seen_on.image} />
                        </div>
                    );
                })}
                <div className="col-sm-1"></div>
            </div>
        </div>
    )
}
export default DesktopAsSeenOn