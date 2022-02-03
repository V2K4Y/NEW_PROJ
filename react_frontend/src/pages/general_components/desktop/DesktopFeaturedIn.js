import React from 'react'
import './DesktopFeaturedIn.css'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));
const DesktopFeaturedIn = () => {
    const FEATURED_IN_IMAGES = [
        { image: images['featured_in1.png'].default },
        { image: images['featured_in2.png'].default },
        { image: images['featured_in3.png'].default },
        { image: images['featured_in4.png'].default },
        { image: images['featured_in5.png'].default }
    ]

    return (
        <div>
            <div className="desktop_main_container featured_in_container row">
                <div className="col-2">
                    <p className="desktop_featured_in_heading">Featured In</p>
                </div>
                {FEATURED_IN_IMAGES.map((featured_in) => {
                    return (
                        <div className="col-2 featured_in_img">
                            <img src={featured_in.image} alt='featured in'/>
                        </div>
                    );
                })}
            </div>
        </div>
    )
}

export default DesktopFeaturedIn