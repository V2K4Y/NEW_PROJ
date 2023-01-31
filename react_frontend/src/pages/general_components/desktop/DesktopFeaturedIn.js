import './DesktopFeaturedIn.css'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(jpg|jpe?g|svg)$/));
const DesktopFeaturedIn = () => {
    let featured_in_images = [
        { image: images['featured_in1.jpg'].default },
        { image: images['featured_in2.jpg'].default },
        { image: images['featured_in3.jpg'].default },
        { image: images['featured_in4.jpg'].default },
        { image: images['featured_in5.jpg'].default }
    ]

    return (
        <div className="desktop_main_container desktop_featured_in_container row">
            <div className="col-2">
                <p className="desktop_featured_in_heading">Featured In</p>
            </div>
            {featured_in_images.map((featured_in, index) => {
                return (
                    <div className="col-2 desktop_featured_in_img" key={index}>
                        <img src={featured_in.image} width="100%" height="auto" alt='featured in' />
                    </div>
                );
            })}
        </div>
    )
}

export default DesktopFeaturedIn