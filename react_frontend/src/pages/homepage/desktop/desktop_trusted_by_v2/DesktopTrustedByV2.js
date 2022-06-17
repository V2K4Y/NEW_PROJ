import './DesktopTrustedByV2.css'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../../assets', false, /\.(png|jpe?g|svg)$/));
const DesktopTrustedByV2 = (props) => {
    const DESKTOP_TRUSTED_BY_V2_IMAGES = [
        {
            image: images['trusted_by_v2_1.png'].default,
            txt_1: "3,000+",
            txt_2: props.text_1,
            border_radius: "6px 0 0 6px",
            border_color: "#ECECEC"
        },
        {
            image: images['trusted_by_v2_2.png'].default,
            txt_1: props.text_3,
            txt_2: props.text_2,
            border_radius: "0",
            border_color: "#ECECEC #ECECEC #ECECEC #FFFFFF"
        },
        {
            image: images['trusted_by_v2_3.png'].default,
            txt_1: "20,000+",
            txt_2: "Teachers",
            border_radius: "0",
            border_color: "#ECECEC #ECECEC #ECECEC #FFFFFF"
        },
        {
            image: images['trusted_by_v2_4.png'].default,
            txt_1: "4 Cr+",
            txt_2: "Students",
            border_radius: "0 6px 6px 0",
            border_color: "#ECECEC #ECECEC #ECECEC #FFFFFF"
        },
    ]
    return (
        <div className="row">
            <div className="col-12">
                <div className="desktop_trusted_by_v2_heading">Trusted By</div>
                <div className="desktop_trusted_by_v2_underline">.</div>
                <div className='row desktop_trusted_by_v2_content_container'>
                    {/* below design can not have more than four columns in a row */}
                    {DESKTOP_TRUSTED_BY_V2_IMAGES.map((trusted_by_v2, i) => {
                        return (
                            <div className="col-3 desktop_trusted_by_v2_col" style={{ borderRadius: trusted_by_v2.border_radius, borderColor: trusted_by_v2.border_color }} key={i}>
                                <div className="row">
                                    <div className='col-4 text-center'>
                                        <img src={trusted_by_v2.image} className="desktop_trusted_by_v2_img" alt='trusted_by_v2' />
                                    </div>
                                    <div className='col-8'>
                                        <div className="desktop_trusted_by_v2_txt_1" >{trusted_by_v2.txt_1}</div>
                                        <div className="desktop_trusted_by_v2_txt_2" >{trusted_by_v2.txt_2}</div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    )
}

DesktopTrustedByV2.defaultProps = {
    text_1: "Brands",
    text_2: "Institutes",
    text_3: "10,000+"
}

export default DesktopTrustedByV2
