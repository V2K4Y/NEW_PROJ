import './FeaturedIn.css'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}
const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));
const FeaturedIn = () => {
    const FLAGS = [
        { image: images['featured_in1.png'].default },
        { image: images['featured_in2.png'].default },
        { image: images['featured_in3.png'].default },
        { image: images['featured_in4.png'].default },
        { image: images['featured_in5.png'].default }
    ]
    return (
        <div className="row">
            <div className="featured_in_container col-12">
                <div style={{ width: "50%" }}><p className="featured_in">Featured In</p></div>
                <div className="scroller_app" style={{ backgroundColor: "#F7F7F7", width: "99%" }}>
                    <ul className="hs full no-scrollbar" style={{ gridAutoColumns: "calc(70% - var(--gutter) * 7)", gridTemplateRows: "minmax(0px, 1fr)", padding: "0" }} >
                        {FLAGS.map((featured_in,i) => {
                            return (
                                <li className="item" key={i} style={{ backgroundColor: "#F7F7F7" }}>
                                    <img src={featured_in.image}  alt='featured_in' />
                                </li>
                            );
                        })}
                    </ul>
                </div>
            </div>
        </div>
    )
}
export default FeaturedIn
